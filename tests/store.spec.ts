import { describe, expect, it } from 'vitest'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  MemoryStore,
  findProjectRoot,
  memoryFilePath,
  projectKey,
} from '../src/store.ts'

async function tempDir(): Promise<string> {
  return await mkdtemp(join(tmpdir(), 'dsh-memory-test-'))
}

describe('projectKey', () => {
  it('mixes a readable basename with a short hash', () => {
    const key = projectKey('/work/my-project')
    expect(key.startsWith('my-project-')).toBe(true)
    expect(key).toHaveLength('my-project-'.length + 8)
  })

  it('uses the global key for an empty root', () => {
    expect(projectKey('')).toBe('global')
  })

  it('sanitizes hostile basenames', () => {
    expect(projectKey('/tmp/a b')).toMatch(/^a-b-[0-9a-f]{8}$/)
    expect(projectKey('/tmp/a/b/c!')).toMatch(/^c--[0-9a-f]{8}$/)
  })
})

describe('findProjectRoot', () => {
  it('finds a .git ancestor', async () => {
    const dir = await tempDir()
    try {
      const inner = join(dir, 'packages', 'app')
      const { mkdir, mkdtemp: mkdtemp2 } = await import('node:fs/promises')
      void mkdtemp2
      await mkdir(inner, { recursive: true })
      await mkdir(join(dir, '.git'), { recursive: true })
      expect(findProjectRoot(inner)).toBe(dir)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('returns empty when no marker exists', async () => {
    const dir = await tempDir()
    try {
      expect(findProjectRoot(dir)).toBe('')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})

describe('MemoryStore', () => {
  it('appends, lists newest first, and reopens', async () => {
    const dir = await tempDir()
    try {
      const store = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
      await store.append({ text: 'first memory', tags: [], project: '/work/p', createdAt: 1000, source: 'llm' })
      await store.append({ text: 'second memory', tags: ['beta'], project: '/work/p', createdAt: 2000, source: 'tool' })
      expect(store.size).toBe(2)
      expect(store.list().map(memory => memory.text)).toEqual(['second memory', 'first memory'])
      await store.close()

      const reopened = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
      expect(reopened.size).toBe(2)
      expect(reopened.list()[0]?.tags).toEqual(['beta'])
      await reopened.close()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('separates projects into distinct files', async () => {
    const dir = await tempDir()
    try {
      const alpha = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/alpha' })
      const beta = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/beta' })
      await alpha.append({ text: 'alpha memory', tags: [], project: '/work/alpha', createdAt: 1, source: 'llm' })
      expect(alpha.size).toBe(1)
      expect(beta.size).toBe(0)
      expect(memoryFilePath(dir, '/work/alpha')).not.toBe(memoryFilePath(dir, '/work/beta'))
      await alpha.close()
      await beta.close()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('skips corrupt lines on reopen', async () => {
    const dir = await tempDir()
    try {
      const store = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
      await store.append({ text: 'good memory', tags: [], project: '/work/p', createdAt: 1, source: 'llm' })
      await store.close()
      const { appendFile } = await import('node:fs/promises')
      await appendFile(memoryFilePath(dir, '/work/p'), '{this is not json}\n', 'utf8')
      const reopened = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
      expect(reopened.size).toBe(1)
      expect(reopened.list()[0]?.text).toBe('good memory')
      await reopened.close()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('deletes by rewriting the file', async () => {
    const dir = await tempDir()
    try {
      const store = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
      const first = await store.append({ text: 'keep me', tags: [], project: '/work/p', createdAt: 1, source: 'llm' })
      await store.append({ text: 'delete me', tags: [], project: '/work/p', createdAt: 2, source: 'llm' })
      expect(await store.delete(first.id)).toBe(true)
      expect(store.size).toBe(1)
      await store.close()
      const reopened = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p' })
      expect(reopened.size).toBe(1)
      expect(reopened.list()[0]?.text).toBe('delete me')
      await reopened.close()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('bounds stored text and tags', async () => {
    const dir = await tempDir()
    try {
      const store = await MemoryStore.open({ storageDir: dir, projectRoot: '/work/p', maxMemoryChars: 20 })
      await store.append({
        text: 'this text is far too long to keep in full',
        tags: ['', '  ', 'tag1'],
        project: '/work/p',
        createdAt: 1,
        source: 'llm',
      })
      const memory = store.list()[0]
      expect(memory?.text.length).toBeLessThanOrEqual(20)
      expect(memory?.tags).toEqual(['tag1'])
      await store.close()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
