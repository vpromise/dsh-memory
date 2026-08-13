/**
 * Observation capture: reduce durable session events to the bounded text
 * items that later feed LLM compression.
 *
 * Only direct human prompts are captured as user observations; synthetic
 * injected messages (workspace instructions, memory recall, notices) stay
 * out of the memory loop so the plugin never re-memorizes its own output.
 *
 * @module dsh-memory/src/observations
 */

import type { AssistantMessage, ContentBlock, UserMessage } from '@deepseek-ai/dsh-llm'

/** One buffered observation waiting for compression. */
export interface Observation {
  readonly kind: 'user' | 'assistant' | 'tool'
  readonly turn: number
  readonly time: number
  /** Rendered, bounded text of the observation. */
  readonly text: string
}

/** Join text blocks into one string, bounded to maxChars. */
export function contentText(blocks: readonly ContentBlock[], maxChars: number): string {
  const parts: string[] = []
  let total = 0
  for (const block of blocks) {
    if (block.type !== 'text') continue
    const text = block.text.replace(/\s+/g, ' ').trim()
    if (text.length === 0) continue
    parts.push(text)
    total += text.length
    if (total >= maxChars) break
  }
  const joined = parts.join(' ')
  return clampText(joined, maxChars)
}

export function clampText(text: string, maxChars: number): string {
  const trimmed = text.replace(/\s+/g, ' ').trim()
  if (trimmed.length <= maxChars) return trimmed
  return trimmed.slice(0, maxChars - 1) + '…'
}

/** True when a user message is a direct human prompt worth capturing. */
export function isHumanPrompt(message: UserMessage): boolean {
  return message.source.kind === 'user'
}

/** Build the observation for one direct human prompt. */
export function userObservation(
  message: UserMessage,
  turn: number,
  time: number,
  maxChars: number,
): Observation {
  return {
    kind: 'user',
    turn,
    time,
    text: clampText(contentText(message.content, maxChars), maxChars),
  }
}

/** Build the observation for one completed assistant reply. */
export function assistantObservation(
  message: AssistantMessage,
  turn: number,
  time: number,
  maxChars: number,
): Observation {
  return {
    kind: 'assistant',
    turn,
    time,
    text: clampText(contentText(message.content, maxChars), maxChars),
  }
}

/**
 * Render one completed tool call as an observation line.
 * @param name - tool name.
 * @param argumentsJson - raw arguments JSON as produced by the model.
 * @param resultText - bounded text of the tool result (empty on error).
 * @param errored - whether the call failed.
 */
export function renderToolObservation(
  name: string,
  argumentsJson: string,
  resultText: string,
  errored: boolean,
): string {
  let args = ''
  try {
    const parsed = JSON.parse(argumentsJson)
    args = JSON.stringify(parsed)
  } catch {
    args = argumentsJson.slice(0, 200)
  }
  const argsBounded = args.length > 400 ? args.slice(0, 399) + '…' : args
  const outcome = errored ? 'failed' : 'succeeded'
  const result = resultText.length > 0 ? ' -> ' + resultText : ''
  return '[tool ' + name + '(' + argsBounded + ') ' + outcome + ']' + result
}

/** Build the observation for one completed tool call. */
export function toolObservation(
  name: string,
  argumentsJson: string,
  resultText: string,
  errored: boolean,
  turn: number,
  time: number,
  maxChars: number,
): Observation {
  return {
    kind: 'tool',
    turn,
    time,
    text: clampText(renderToolObservation(name, argumentsJson, resultText, errored), maxChars),
  }
}
