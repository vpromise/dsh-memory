import { describe, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { MemoryStore } from '../src/store.ts'
import { scoreMemory, searchMemories, selectMemories, tokenize } from '../src/retrieve.ts'

describe('tokenize', () => {
  it('normalizes and drops stopwords', () => {
    const tokens = tokenize('The Bug was FIXED in the parser!')
    expect(tokens.has('bug')).toBe(true)
    expect(tokens.has('fixed')).toBe(true)
    expect(tokens.has('parser')).toBe(true)
    expect(tokens.has('the')).toBe(false)
    expect(tokens.has('was')).toBe(false)
  })
})

describe('scoreMemory', () => {
  const query = tokenize('fix the parser bug')

  it('scores text and tag matches', () => {
    const textMatch = { id: 'a', text: 'The parser detail from the old module', tags: [], project: '', createdAt: 1, source: 'llm' as const }
    const tagMatch = { id: 'b', text: 'Rewrote the lexer module', tags: ['parser', 'bug'], project: '', createdAt: 1, source: 'llm' as const }
    const unrelated = { id: 'c', text: 'Ordered coffee for the meeting', tags: [], project: '', createdAt: 1, source: 'llm' as const }
    expect(scoreMemory(textMatch, query)).toBeGreaterThan(0)
    expect(scoreMemory(tagMatch, query)).toBeGreaterThan(scoreMemory(textMatch, query))
    expect(scoreMemory(unrelated, query)).toBe(0)
  })
})

async function seededStore(memories: Array<{ text: string; tags?: string[]; createdAt: number }>): Promise<MemoryStore> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-memory-retrieve-'))
  const store = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
  for (const memory of memories) {
    await store.append({
      text: memory.text,
      tags: memory.tags ?? [],
      project: '/work/p',
      createdAt: memory.createdAt,
      source: 'llm',
    })
  }
  return store
}

describe('selectMemories', () => {
  it('takes recent memories first, then relevant ones, within the byte budget', async () => {
    const store = await seededStore([
      { text: 'Old parser detail from last month', createdAt: 100 },
      { text: 'Newest memory about the deployment', createdAt: 300 },
      { text: 'Second newest about the UI theme', createdAt: 200 },
      { text: 'Another old entry about parser tokens', createdAt: 150 },
    ])
    try {
      const selected = selectMemories(store, 'please fix the parser bug', {
        maxRecent: 2,
        maxRelevant: 2,
        maxBytes: 1000,
      })
      expect(selected.map(memory => memory.createdAt)).toEqual([300, 200, 150, 100])
      expect(selected).toHaveLength(4)
    } finally {
      await store.close()
      await rm(store.filePath, { force: true })
    }
  })

  it('respects the byte budget', async () => {
    const store = await seededStore([
      { text: 'x'.repeat(300), createdAt: 100 },
      { text: 'y'.repeat(300), createdAt: 200 },
    ])
    try {
      const selected = selectMemories(store, 'query', {
        maxRecent: 10,
        maxRelevant: 10,
        maxBytes: 400,
      })
      expect(selected).toHaveLength(1)
      expect(selected[0]?.text.startsWith('y')).toBe(true)
    } finally {
      await store.close()
      await rm(store.filePath, { force: true })
    }
  })

  it('returns nothing for an empty store or zero budget', async () => {
    const store = await seededStore([{ text: 'only', createdAt: 1 }])
    try {
      expect(selectMemories(store, 'query', { maxRecent: 5, maxRelevant: 5, maxBytes: 0 })).toEqual([])
    } finally {
      await store.close()
      await rm(store.filePath, { force: true })
    }
    const dir = await mkdtemp(join(tmpdir(), 'dsh-memory-retrieve-'))
    const empty = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
    try {
      expect(selectMemories(empty, 'query', { maxRecent: 5, maxRelevant: 5, maxBytes: 100 })).toEqual([])
    } finally {
      await empty.close()
      await rm(empty.filePath, { force: true })
    }
  })
})

describe('searchMemories', () => {
  it('ranks matches best first and returns recent when the query has no tokens', async () => {
    const store = await seededStore([
      { text: 'The parser bug was fixed', createdAt: 100 },
      { text: 'Unrelated note', createdAt: 200 },
    ])
    try {
      const results = searchMemories(store, 'parser bug', 5)
      expect(results[0]?.text).toContain('parser')
      const noTokens = searchMemories(store, '!!!', 5)
      expect(noTokens).toHaveLength(2)
      expect(noTokens[0]?.text).toBe('Unrelated note')
    } finally {
      await store.close()
      await rm(store.filePath, { force: true })
    }
  })
})
