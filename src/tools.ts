/**
 * Model-facing memory tools: search, save, and list memories explicitly.
 *
 * Automatic capture and injection cover the common case; these tools give
 * the agent on-demand access to the same store.
 *
 * Tool definitions are built by a small local helper against the plain
 * ToolDefinition shape (type-checked against @deepseek-ai/dsh-tools) so the
 * bundle stays free of the tools runtime.
 *
 * @module dsh-memory/src/tools
 */

import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ToolDefinition, ToolRunContext } from '@deepseek-ai/dsh-tools'
import type { MemoryStore } from './store.ts'
import { findProjectRoot } from './store.ts'
import { searchMemories } from './retrieve.ts'

function formatMemory(memory: { id: string; text: string; tags: readonly string[]; createdAt: number }): string {
  const tags = memory.tags.length > 0 ? ' [' + memory.tags.join(', ') + ']' : ''
  return '[' + memory.id + '] ' + memory.text + tags
}

export interface MemoryToolState {
  /** Resolves to the store of one project root, or undefined while opening. */
  storeFor: (projectRoot: string) => Promise<MemoryStore | undefined>
  /** Project root used when a call carries no agent (direct execution). */
  fallbackProjectRoot: string
}

/** Resolve the project root one tool call belongs to. */
export function projectRootForExec(exec: ToolRunContext, fallback: string): string {
  const agent: Agent | undefined = exec.agent
  const cwd = agent?.session?.header?.cwd
  if (typeof cwd === 'string' && cwd.length > 0) return findProjectRoot(cwd)
  return fallback
}

interface ParamSpec {
  type?: 'string' | 'number' | 'boolean'
  required?: boolean
  description?: string
}

/**
 * Build one string-returning tool definition with light argument validation.
 * Equivalent in shape to the first-party defineTool output for a plain
 * string tool, without pulling the tools runtime into the bundle.
 */
function defineStringTool(options: {
  name: string
  description: string
  parameters: Record<string, ParamSpec>
  execute: (args: Record<string, unknown>, exec: ToolRunContext) => Promise<string>
}): ToolDefinition {
  const properties: Record<string, unknown> = {}
  const required: string[] = []
  for (const [key, spec] of Object.entries(options.parameters)) {
    properties[key] = {
      type: spec.type ?? 'string',
      ...(spec.description !== undefined ? { description: spec.description } : {}),
    }
    if (spec.required === true) required.push(key)
  }
  const render = (_args: unknown, value: string): ContentBlock[] => [{ type: 'text', text: value }]
  return {
    name: options.name,
    description: options.description,
    parameters: {
      type: 'object',
      properties,
      required,
      additionalProperties: false,
    },
    output: {
      schema: { type: 'string' },
      render,
    },
    async execute(args, exec) {
      const record = args !== null && typeof args === 'object' ? args as Record<string, unknown> : {}
      return await options.execute(record, exec)
    },
  }
}

function stringOf(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value : undefined
}

function numberOf(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.max(min, Math.min(max, Math.floor(value)))
}

export function memorySearchTool(state: MemoryToolState): ToolDefinition {
  return defineStringTool({
    name: 'memory_search',
    description: 'Search memories recorded from previous sessions of this project. '
      + 'Returns the most relevant durable memories (facts, decisions, preferences) with their ids.',
    parameters: {
      query: { type: 'string', required: true, description: 'What to look for in past sessions.' },
      limit: { type: 'number', description: 'Maximum results; defaults to 5.' },
    },
    async execute(args, exec) {
      const query = stringOf(args.query)
      if (query === undefined) return 'memory_search requires a non-empty query.'
      const store = await state.storeFor(projectRootForExec(exec, state.fallbackProjectRoot))
      if (store === undefined || store.size === 0) return 'No memories recorded yet.'
      const limit = numberOf(args.limit, 5, 1, 20)
      const results = searchMemories(store, query, limit)
      if (results.length === 0) return 'No matching memories found.'
      return results.map(formatMemory).join('\n')
    },
  })
}

export function memorySaveTool(state: MemoryToolState): ToolDefinition {
  return defineStringTool({
    name: 'memory_save',
    description: 'Explicitly record a durable memory for this project. It will be '
      + 'injected into future sessions when relevant.',
    parameters: {
      text: { type: 'string', required: true, description: 'The fact, decision, or preference to remember.' },
      tags: { type: 'string', description: 'Comma-separated lowercase keywords.' },
    },
    async execute(args, exec) {
      const text = stringOf(args.text)
      if (text === undefined) return 'memory_save requires a non-empty text.'
      const projectRoot = projectRootForExec(exec, state.fallbackProjectRoot)
      const store = await state.storeFor(projectRoot)
      if (store === undefined) return 'Memory store is not ready yet; try again shortly.'
      const tags = typeof args.tags === 'string'
        ? args.tags.split(',').map(tag => tag.trim()).filter(tag => tag.length > 0)
        : []
      const memory = await store.append({
        text,
        tags,
        project: projectRoot,
        createdAt: Date.now(),
        source: 'tool',
      })
      return 'Saved memory ' + memory.id + '.'
    },
  })
}

export function memoryListTool(state: MemoryToolState): ToolDefinition {
  return defineStringTool({
    name: 'memory_list',
    description: 'List the most recently recorded memories for this project.',
    parameters: {
      limit: { type: 'number', description: 'Maximum results; defaults to 10.' },
    },
    async execute(args, exec) {
      const store = await state.storeFor(projectRootForExec(exec, state.fallbackProjectRoot))
      if (store === undefined || store.size === 0) return 'No memories recorded yet.'
      const limit = numberOf(args.limit, 10, 1, 50)
      return store.list().slice(0, limit).map(formatMemory).join('\n')
    },
  })
}

/** All tool definitions for one plugin instance. */
export function memoryTools(state: MemoryToolState): ToolDefinition[] {
  return [
    memorySearchTool(state),
    memorySaveTool(state),
    memoryListTool(state),
  ]
}
