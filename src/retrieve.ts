/**
 * Memory retrieval: token-overlap relevance plus recency, bounded by bytes.
 *
 * The scorer is deliberately cheap and dependency-free so the pre-step
 * injection path stays synchronous and fast.
 *
 * @module dsh-memory/src/retrieve
 */

import type { Memory, MemoryStore } from './store.ts'

/** Words that never select a memory on their own. */
const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'can', 'could',
  'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have', 'he', 'her',
  'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'me',
  'my', 'not', 'of', 'on', 'or', 'our', 'out', 'please', 'she', 'should',
  'so', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they',
  'this', 'to', 'too', 'up', 'us', 'very', 'was', 'we', 'were', 'what',
  'when', 'where', 'which', 'who', 'why', 'will', 'with', 'would', 'you',
  'your', 'also', 'any', 'but', 'get', 'got', 'make', 'may', 'might',
  'more', 'most', 'must', 'need', 'now', 'only', 'other', 'over', 'own',
  'same', 'some', 'such', 'than', 'under', 'using', 'use', 'used',
])

/** Split text into normalized content tokens. */
export function tokenize(text: string): Set<string> {
  const tokens = new Set<string>()
  for (const match of text.toLowerCase().matchAll(/[a-z0-9_][a-z0-9_\-]*[a-z0-9_]|[a-z0-9_]/g)) {
    const token = match[0]
    if (token.length < 2 && !/^[a-z0-9]{2,}$/.test(token)) continue
    if (STOPWORDS.has(token)) continue
    tokens.add(token)
  }
  return tokens
}

/** Relevance score: weighted overlap between query tokens and memory text/tags. */
export function scoreMemory(memory: Memory, queryTokens: ReadonlySet<string>): number {
  let score = 0
  for (const token of queryTokens) {
    const inText = memory.text.toLowerCase().includes(token)
    const inTags = memory.tags.some(tag => tag.toLowerCase().includes(token)
      || token.includes(tag.toLowerCase()))
    if (inTags) score += 2
    else if (inText) score += 1
  }
  // Shorter memories that matched are slightly preferred; avoids a wall of
  // long entries crowding out the budget. The denominator never drops below
  // 1, so a positive match count can never invert into a negative score.
  return score / (1 + Math.log2(Math.max(memory.text.length, 64) / 64))
}

export interface SelectionOptions {
  /** Recent memories shown first, regardless of relevance. */
  maxRecent: number
  /** Additional relevance-ranked memories beyond the recent ones. */
  maxRelevant: number
  /** Total byte budget for the selected memories' text. */
  maxBytes: number
}

/**
 * Select memories for injection: the newest entries first, then the most
 * relevant ones, respecting the byte budget.
 */
export function selectMemories(
  store: MemoryStore,
  promptText: string,
  options: SelectionOptions,
): Memory[] {
  if (store.size === 0 || options.maxBytes <= 0) return []
  const queryTokens = tokenize(promptText)
  const ordered = store.list()
  const selected: Memory[] = []
  const seen = new Set<string>()
  let bytes = 0
  const take = (memory: Memory): boolean => {
    if (seen.has(memory.id)) return false
    const cost = Buffer.byteLength(memory.text, 'utf8')
    if (selected.length > 0 && bytes + cost > options.maxBytes) return false
    seen.add(memory.id)
    selected.push(memory)
    bytes += cost
    return true
  }
  for (const memory of ordered) {
    if (selected.length >= options.maxRecent) break
    take(memory)
  }
  if (options.maxRelevant > 0 && queryTokens.size > 0) {
    const ranked = ordered
      .filter(memory => !seen.has(memory.id))
      .map(memory => ({ memory, score: scoreMemory(memory, queryTokens) }))
      .filter(entry => entry.score > 0)
      .sort((left, right) => right.score - left.score)
    for (const entry of ranked) {
      if (selected.length >= options.maxRecent + options.maxRelevant) break
      take(entry.memory)
    }
  }
  return selected
}

/**
 * Rank memories for an explicit memory_search query, best first.
 */
export function searchMemories(
  store: MemoryStore,
  query: string,
  limit: number,
): Memory[] {
  const queryTokens = tokenize(query)
  if (queryTokens.size === 0) return store.list().slice(0, limit)
  return store.list()
    .map(memory => ({ memory, score: scoreMemory(memory, queryTokens) }))
    .sort((left, right) => right.score - left.score)
    .filter(entry => entry.score > 0)
    .slice(0, limit)
    .map(entry => entry.memory)
}
