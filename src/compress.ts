/**
 * LLM compression: turn buffered observations into durable memory entries.
 *
 * One compression call receives a bounded, most-recent-first serialization of
 * a session's observations and returns a JSON array of semantic memory
 * entries. All failures are non-fatal: the plugin logs and drops the batch.
 *
 * @module dsh-memory/src/compress
 */

import type { Context } from '@deepseek-ai/cordis'
import type { FinishReason } from '@deepseek-ai/dsh-llm'
import { BlockAssembler, createUserMessage } from '@deepseek-ai/dsh-llm'
import type { Observation } from './observations.ts'
import type { NewMemory } from './store.ts'
import type { ResolvedConfig } from './config.ts'

/** One raw entry parsed from the compression response. */
export interface CompressedEntry {
  text: string
  tags?: string[]
}

/** System prompt for the compression request. */
export const COMPRESS_SYSTEM_PROMPT = [
  'You maintain long-term memory for an AI coding assistant.',
  'You receive a chronological transcript of one work session: user prompts, assistant replies, and tool calls with outcomes.',
  'Your job is to distill the transcript into a small set of durable semantic memory entries, written in the third person past tense.',
  'Capture only what remains useful in future sessions: decisions and their reasons, user preferences, facts about the codebase, problems solved and how, conventions, and unfinished work.',
  'Drop ephemeral noise: greetings, chit-chat, intermediate errors that were later fixed, and any single command with no lasting meaning.',
  'Consolidate related items into one entry instead of splitting them.',
  'Respond with ONLY a JSON array of objects, each with a string field "text" and an optional array field "tags" (short lowercase keywords).',
  'Example: [{"text":"The user prefers TypeScript with strict mode for all new packages.","tags":["typescript","preference"]}]',
].join('\n')

/** Translate terminal finish reasons into an auxiliary-call failure. */
export function finishError(finish: FinishReason): Error | undefined {
  switch (finish.kind) {
    case 'stop':
      return undefined
    case 'error':
    case 'aborted': {
      const error = new Error(finish.failure.message) as Error & { code?: string }
      error.code = finish.failure.code
      return error
    }
    case 'max-tokens':
      return new Error('dsh-memory: compression output reached maxOutputTokens')
    case 'tool-calls':
      return new Error('dsh-memory: compression model unexpectedly requested a tool')
  }
}

/**
 * Serialize observations into one bounded text block, keeping the most
 * recent items within the byte budget.
 */
export function serializeObservations(
  observations: readonly Observation[],
  maxBytes: number,
): string {
  const lines: string[] = []
  let total = 0
  for (const observation of [...observations].reverse()) {
    const line = observation.kind + ': ' + observation.text
    const bytes = Buffer.byteLength(line, 'utf8') + 1
    if (total + bytes > maxBytes && lines.length > 0) break
    lines.push(line)
    total += bytes
  }
  return lines.reverse().join('\n')
}

/**
 * Parse the compression response text into memory entries.
 * Tolerates markdown fences and whitespace; returns an empty list on garbage.
 */
export function parseCompressedEntries(text: string): CompressedEntry[] {
  const trimmed = text.trim()
  const first = trimmed.indexOf('[')
  const last = trimmed.lastIndexOf(']')
  if (first < 0 || last <= first) return []
  try {
    const parsed = JSON.parse(trimmed.slice(first, last + 1))
    if (!Array.isArray(parsed)) return []
    const entries: CompressedEntry[] = []
    for (const raw of parsed) {
      if (raw === null || typeof raw !== 'object') continue
      const candidate = raw as Record<string, unknown>
      if (typeof candidate.text !== 'string') continue
      const text = candidate.text.trim()
      if (text.length === 0) continue
      const tags = Array.isArray(candidate.tags)
        ? candidate.tags.filter((tag): tag is string => typeof tag === 'string')
        : undefined
      entries.push({ text, ...(tags !== undefined ? { tags } : {}) })
    }
    return entries
  } catch {
    return []
  }
}

/** One compression route: provider plus model. */
export interface CompressionRoute {
  provider: string
  model: string
}

/** Fallback route when neither config nor the agent default model resolves. */
export const FALLBACK_ROUTE: CompressionRoute = {
  provider: 'deepseek-official',
  model: 'deepseek-v4-flash',
}

/**
 * Resolve the compression route: explicit config wins, then the deployment's
 * agent default model, then a built-in fallback.
 */
export function resolveRoute(
  config: ResolvedConfig,
  defaultSelection: { provider?: string; model?: string } | undefined,
): CompressionRoute {
  if (config.provider.length > 0 && config.model.length > 0) {
    return { provider: config.provider, model: config.model }
  }
  if (defaultSelection !== undefined
    && defaultSelection.provider !== undefined && defaultSelection.provider.length > 0
    && defaultSelection.model !== undefined && defaultSelection.model.length > 0) {
    return { provider: defaultSelection.provider, model: defaultSelection.model }
  }
  return FALLBACK_ROUTE
}

/**
 * Run one compression request and return validated memory entries.
 * Never throws: failure resolves to an empty list.
 */
export async function compressObservations(options: {
  ctx: Context
  route: CompressionRoute
  observations: readonly Observation[]
  config: ResolvedConfig
  sessionId?: string
  projectRoot: string
}): Promise<NewMemory[]> {
  const { ctx, route, observations, config, sessionId, projectRoot } = options
  const llm = ctx.get('llm')
  if (llm === undefined || observations.length === 0) return []
  const input = serializeObservations(observations, config.maxCompressInputBytes)
  if (input.trim().length === 0) return []
  const prompt = 'Compress the following session transcript into memory entries:\n\n' + input
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('dsh-memory: compression timed out')), config.timeoutMs)
  try {
    const assembler = new BlockAssembler()
    for await (const chunk of llm.stream({
      provider: route.provider,
      model: route.model,
      messages: [createUserMessage({ content: [{ type: 'text', text: prompt }], source: { kind: 'user' } })],
      system: COMPRESS_SYSTEM_PROMPT,
      maxTokens: config.maxOutputTokens,
      signal: controller.signal,
    })) {
      controller.signal.throwIfAborted()
      assembler.push(chunk)
    }
    const terminalError = finishError(assembler.finish)
    if (terminalError !== undefined) throw terminalError
    const blocks = assembler.blocks()
    if (blocks.some(block => block.type === 'tool-call')) {
      throw new Error('dsh-memory: compression model requested a tool call')
    }
    const text = blocks
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('')
    const entries = parseCompressedEntries(text)
    if (entries.length === 0) return []
    const now = Date.now()
    return entries.map(entry => ({
      text: entry.text,
      tags: entry.tags ?? [],
      project: projectRoot,
      createdAt: now,
      ...(sessionId !== undefined ? { sessionId } : {}),
      source: 'llm' as const,
    }))
  } catch (error) {
    ctx.logger.warn('dsh-memory: compression failed: %o', error)
    return []
  } finally {
    clearTimeout(timer)
  }
}
