/**
 * Memory context rendering and the injected message's typed source.
 *
 * @module dsh-memory/src/render
 */

import type { UserMessage } from '@deepseek-ai/dsh-llm'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import type { Memory } from './store.ts'

/** Typed source of every injected memory context message. */
export interface MemorySource {
  kind: 'memory'
  form: 'recall'
  /** Memory ids included in this context. */
  memoryIds: string[]
  /** Number of memories rendered. */
  count: number
}

declare module '@deepseek-ai/dsh-llm' {
  interface MessageSourceMap {
    memory: MemorySource
  }
}

function formatDate(epochMs: number): string {
  const date = new Date(epochMs)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return year + '-' + month + '-' + day
}

/** Neutralize a memory whose text contains the reminder's closing tag. */
function escapeFrameText(text: string): string {
  return text.replaceAll('</system-reminder>', '<\u002f system-reminder>')
}

/**
 * Render memories into the model-visible system-reminder frame.
 */
export function renderMemoryContext(memories: readonly Memory[]): string {
  const lines = [
    '<system-reminder>',
    'The following memories from previous sessions of this project may be relevant to your current work.',
    'They are compressed summaries, not authoritative history; treat them as helpful context.',
    'You can query more memories with the memory_search tool and record new ones with memory_save.',
    '',
  ]
  for (const memory of memories) {
    const tags = memory.tags.length > 0 ? ' [' + memory.tags.slice(0, 6).join(', ') + ']' : ''
    lines.push('[' + memory.id + '] ' + escapeFrameText(memory.text) + tags + ' (' + formatDate(memory.createdAt) + ')')
  }
  lines.push('</system-reminder>')
  return lines.join('\n')
}

/** Build the durable user-role memory context message. */
export function createMemoryMessage(memories: readonly Memory[]): UserMessage {
  const text = renderMemoryContext(memories)
  return createUserMessage({
    content: [{ type: 'text', text }],
    source: {
      kind: 'memory',
      form: 'recall',
      memoryIds: memories.map(memory => memory.id),
      count: memories.length,
    },
  })
}

/** True when a message is one of this plugin's injected memory contexts. */
export function isMemoryContext(message: UserMessage): message is UserMessage & { source: MemorySource } {
  return message.source.kind === 'memory'
}

/** Structural equality used to suppress duplicate injections. */
export function sameMemoryContext(left: UserMessage, right: UserMessage): boolean {
  if (!isMemoryContext(left) || !isMemoryContext(right)) return false
  if (left.source.memoryIds.length !== right.source.memoryIds.length) return false
  return left.source.memoryIds.every((id, index) => right.source.memoryIds[index] === id)
}

/** Extract the visible text of one user message (for relevance queries). */
export function messageText(message: UserMessage): string {
  const parts: string[] = []
  for (const block of message.content) {
    if (block.type === 'text') parts.push(block.text)
  }
  return parts.join('\n')
}
