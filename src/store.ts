/**
 * Durable memory store: one JSONL file per project, one JSON object per line.
 *
 * The full index lives in memory; reads (used by the pre-step injection path)
 * are synchronous, while writes append to the file through a serialized tail.
 *
 * @module dsh-memory/src/store
 */

import { createHash } from 'node:crypto'
import { createReadStream, existsSync, statSync } from 'node:fs'
import { appendFile, mkdir, rename, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { resolveDshHome } from '@deepseek-ai/dsh-home-paths'

/** One durable memory entry. */
export interface Memory {
  /** Stable identity, e.g. mem-1739000000000-a1b2c3. */
  readonly id: string
  /** The compressed semantic content. */
  readonly text: string
  /** Optional keywords aiding retrieval and display. */
  readonly tags: readonly string[]
  /** Absolute project root the memory belongs to; empty for the global store. */
  readonly project: string
  /** Epoch milliseconds when the memory was recorded. */
  readonly createdAt: number
  /** Session id that produced the memory, when known. */
  readonly sessionId?: string
  /** Who created it: the LLM compressor or an explicit memory_save call. */
  readonly source: 'llm' | 'tool'
}

/** Memory sans identity; what callers produce before {@link MemoryStore.append}. */
export type NewMemory = Omit<Memory, 'id'>

/** Marker files that identify a project root while walking up from a cwd. */
const PROJECT_ROOT_MARKERS = ['.git', '.hg', '.svn', 'pnpm-workspace.yaml']

/** Memory file name for a session without a project root. */
const GLOBAL_KEY = 'global'

function sha1Short(text: string, length: number): string {
  return createHash('sha1').update(text).digest('hex').slice(0, length)
}

/** File-name-safe project key: readable basename plus a short content hash. */
export function projectKey(projectRoot: string): string {
  const name = basename(projectRoot).replace(/[^A-Za-z0-9._-]+/g, '-').slice(0, 48) || 'project'
  return projectRoot.length > 0 ? name + '-' + sha1Short(projectRoot, 8) : GLOBAL_KEY
}

/**
 * Walk up from a directory to the nearest directory holding a project marker.
 * @param from - starting directory (a file path is trimmed to its directory).
 * @returns the project root, or the empty string when no marker is found.
 */
export function findProjectRoot(from: string): string {
  let current = resolve(from)
  let stat = safeStat(current)
  if (stat !== undefined && stat.isFile()) current = dirname(current)
  for (;;) {
    for (const marker of PROJECT_ROOT_MARKERS) {
      const candidate = join(current, marker)
      const candidateStat = safeStat(candidate)
      if (candidateStat !== undefined && (
        marker === '.git' ? candidateStat.isDirectory() : candidateStat.isFile() || candidateStat.isDirectory()
      )) return current
    }
    const parent = dirname(current)
    if (parent === current) return ''
    current = parent
  }
}

function safeStat(path: string): ReturnType<typeof statSync> | undefined {
  try {
    return statSync(path)
  } catch {
    return undefined
  }
}

/** Default memory directory: DSH_HOME/memory. */
export function defaultStorageDir(): string {
  return join(resolveDshHome(), 'memory')
}

/** Path of the memory file for one project root under a storage directory. */
export function memoryFilePath(storageDir: string, projectRoot: string): string {
  return join(storageDir, projectKey(projectRoot) + '.jsonl')
}

/** Mints a fresh memory id from the current time and a random suffix. */
export function mintMemoryId(now: number = Date.now(), random: () => number = Math.random): string {
  return 'mem-' + now + '-' + random().toString(36).slice(2, 8)
}

function clampText(text: string, maxChars: number): string {
  const trimmed = text.trim()
  if (trimmed.length <= maxChars) return trimmed
  return trimmed.slice(0, maxChars - 1) + '…'
}

function sanitizeMemory(raw: unknown, maxMemoryChars: number, fallbackProject: string): Memory | undefined {
  if (raw === null || typeof raw !== 'object') return undefined
  const candidate = raw as Record<string, unknown>
  if (typeof candidate.id !== 'string' || typeof candidate.text !== 'string') return undefined
  const createdAt = typeof candidate.createdAt === 'number' && Number.isFinite(candidate.createdAt)
    ? candidate.createdAt
    : 0
  const tags = Array.isArray(candidate.tags)
    ? candidate.tags.filter((tag): tag is string => typeof tag === 'string').map(tag => tag.trim()).filter(tag => tag.length > 0)
    : []
  const project = typeof candidate.project === 'string' ? candidate.project : fallbackProject
  const source = candidate.source === 'tool' ? 'tool' : 'llm'
  const sessionId = typeof candidate.sessionId === 'string' ? candidate.sessionId : undefined
  return {
    id: candidate.id,
    text: clampText(candidate.text, maxMemoryChars),
    tags,
    project,
    createdAt,
    ...(sessionId !== undefined ? { sessionId } : {}),
    source,
  }
}

/**
 * JSONL-backed memory store with a synchronous in-memory index.
 *
 * Appends are serialized through an internal tail; reads never block. The
 * file is append-only: removal and replacement rewrite the whole file.
 */
export class MemoryStore {
  private readonly memories = new Map<string, Memory>()
  private tail: Promise<void> = Promise.resolve()
  private closed = false

  private constructor(
    readonly filePath: string,
    readonly projectRoot: string,
    private readonly maxMemoryChars: number,
  ) {}

  /** Open (or create) the store for one project root under a storage directory. */
  static async open(options: {
    storageDir: string
    projectRoot: string
    maxMemoryChars?: number
  }): Promise<MemoryStore> {
    const { storageDir, projectRoot } = options
    const maxMemoryChars = options.maxMemoryChars ?? 800
    const filePath = memoryFilePath(storageDir, projectRoot)
    await mkdir(dirname(filePath), { recursive: true })
    const store = new MemoryStore(filePath, projectRoot, maxMemoryChars)
    await store.load()
    return store
  }

  /** Load the JSONL file, skipping unparseable lines rather than failing. */
  private async load(): Promise<void> {
    if (!existsSync(this.filePath)) return
    const stream = createReadStream(this.filePath, { encoding: 'utf8' })
    const lines = createInterface({ input: stream, crlfDelay: Infinity })
    for await (const line of lines) {
      const trimmed = line.trim()
      if (trimmed.length === 0) continue
      try {
        const memory = sanitizeMemory(JSON.parse(trimmed), this.maxMemoryChars, this.projectRoot)
        if (memory !== undefined) this.memories.set(memory.id, memory)
      } catch {
        // A corrupt line is skipped; the rest of the store stays usable.
      }
    }
  }

  /** All memories of this store, newest first. */
  list(): Memory[] {
    return [...this.memories.values()].sort((left, right) => right.createdAt - left.createdAt)
  }

  /** Synchronous lookup by id. */
  get(id: string): Memory | undefined {
    return this.memories.get(id)
  }

  /** Current number of loaded memories. */
  get size(): number {
    return this.memories.size
  }

  /** Append one memory durably. The returned promise resolves after the write. */
  append(newMemory: NewMemory): Promise<Memory> {
    const memory: Memory = {
      ...newMemory,
      id: mintMemoryId(),
      text: clampText(newMemory.text, this.maxMemoryChars),
      tags: newMemory.tags.map(tag => tag.trim()).filter(tag => tag.length > 0),
    }
    return this.enqueue(async () => {
      await appendFile(this.filePath, JSON.stringify(memory) + '\n', 'utf8')
      this.memories.set(memory.id, memory)
      return memory
    })
  }

  /** Append several memories durably in one serialized batch. */
  appendMany(newMemories: readonly NewMemory[]): Promise<Memory[]> {
    const memories = newMemories.map(newMemory => ({
      ...newMemory,
      id: mintMemoryId(),
      text: clampText(newMemory.text, this.maxMemoryChars),
      tags: newMemory.tags.map(tag => tag.trim()).filter(tag => tag.length > 0),
    }))
    if (memories.length === 0) return Promise.resolve([])
    return this.enqueue(async () => {
      const lines = memories.map(memory => JSON.stringify(memory)).join('\n') + '\n'
      await appendFile(this.filePath, lines, 'utf8')
      for (const memory of memories) this.memories.set(memory.id, memory)
      return memories
    })
  }

  /** Delete one memory by rewriting the file. */
  delete(id: string): Promise<boolean> {
    return this.enqueue(async () => {
      if (!this.memories.delete(id)) return false
      await this.rewrite()
      return true
    })
  }

  /** Rewrite the file from the in-memory index (atomic via temp file + rename). */
  private async rewrite(): Promise<void> {
    const ordered = this.list()
    const tempPath = this.filePath + '.tmp-' + process.pid
    const lines = ordered.map(memory => JSON.stringify(memory)).join('\n')
    const payload = lines.length > 0 ? lines + '\n' : ''
    const { writeFile } = await import('node:fs/promises')
    await writeFile(tempPath, payload, 'utf8')
    await rename(tempPath, this.filePath)
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    if (this.closed) return Promise.reject(new Error('memory store is closed'))
    const result = this.tail.then(work, work)
    this.tail = result.then(() => undefined, () => undefined)
    return result
  }

  /** Close the store; queued writes still settle, later writes reject. */
  async close(): Promise<void> {
    this.closed = true
    await this.tail
  }
}

/** Remove a memory file from disk (used by tests and the memory_clear path). */
export async function removeMemoryFile(filePath: string): Promise<void> {
  try {
    await rm(filePath, { force: true })
  } catch {
    // Nothing to do: removal is best-effort.
  }
}

/** The operating-system temp directory, re-exported for test fixtures. */
export function tempDirectory(): string {
  return tmpdir()
}
