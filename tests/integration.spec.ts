import { afterEach, describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import {
  CallId,
  createToolResultMessage,
  createUserMessage,
  type StreamChunk,
  type UserMessage,
} from '@deepseek-ai/dsh-llm'
import type { Agent, PreStepDecision } from '@deepseek-ai/dsh-agent'
import type { Session, SessionEvent } from '@deepseek-ai/dsh-session'
import type { ToolRunContext } from '@deepseek-ai/dsh-tools'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import apply from '../src/index.ts'
import type { Config } from '../src/config.ts'
import { MemoryStore, memoryFilePath } from '../src/store.ts'

const cleanups: Array<() => Promise<void>> = []

afterEach(async () => {
  for (const cleanup of cleanups.splice(0)) await cleanup()
})

async function tempDir(): Promise<string> {
  return await mkdtemp(join(tmpdir(), 'dsh-memory-int-'))
}

async function projectDir(): Promise<string> {
  const dir = await tempDir()
  await mkdir(join(dir, '.git'), { recursive: true })
  return dir
}

interface MockLlm {
  calls: number
  response: string
  stream: (options: { signal?: AbortSignal }) => AsyncGenerator<StreamChunk>
}

function mockLlm(response: string): MockLlm {
  const mock: MockLlm = {
    calls: 0,
    response,
    async *stream(options) {
      mock.calls += 1
      options.signal?.throwIfAborted()
      yield { type: 'block-start', index: 0, blockType: 'text' }
      yield { type: 'text-delta', index: 0, text: mock.response }
      yield { type: 'block-end', index: 0, block: { type: 'text', text: mock.response } }
      yield { type: 'finish', reason: { kind: 'stop' } }
    },
  }
  return mock
}

interface FakeSessionParts {
  session: Session
  surface: { nodes: number[] }
  events: Record<number, SessionEvent | undefined>
}

function fakeSession(cwd: string): FakeSessionParts {
  const surface = { nodes: [] as number[] }
  const events: Record<number, SessionEvent | undefined> = {}
  const session = {
    header: { cwd },
    id: 'session-test-1',
    surface,
    events,
  } as unknown as Session
  return { session, surface, events }
}

function fakeAgent(session: Session): Agent {
  return { session } as unknown as Agent
}

type PreStepPayload = {
  agent: Agent
  messages: UserMessage[]
  turn: number
  step: number
  signal: AbortSignal
}

function terminalDecision(payload: PreStepPayload): () => Promise<PreStepDecision> {
  return async () => ({ kind: 'enter', messages: payload.messages })
}

async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 5000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (await check()) return
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  throw new Error('waitFor timed out')
}

async function registerCleanup(project: string, storageDir: string): Promise<void> {
  cleanups.push(async () => {
    await new Promise(resolve => setTimeout(resolve, 30))
    await rm(project, { recursive: true, force: true })
    await rm(storageDir, { recursive: true, force: true })
  })
}

function emitEvent(ctx: Context, session: Session, event: unknown): void {
  ctx.emit('session/event', session, event as SessionEvent)
}

describe('dsh-memory integration', () => {
  it('captures session activity, compresses it, and persists memories', async () => {
    const project = await projectDir()
    const storageDir = await tempDir()
    await registerCleanup(project, storageDir)
    const mock = mockLlm('[{"text":"decided to use sqlite for the cache","tags":["sqlite"]}]')

    const root = new Context()
    root.provide('llm', { stream: mock.stream })
    await root.plugin(apply, { compressAfterItems: 1, storageDir } satisfies Partial<Config>)

    const { session } = fakeSession(project)
    emitEvent(root, session, { type: 'turn/start', seq: 1, time: 1, data: { turn: 1 } })
    emitEvent(root, session, {
      type: 'user/message', seq: 2, time: 2,
      data: createUserMessage({ content: [{ type: 'text', text: 'let us use sqlite for the cache' }], source: { kind: 'user' } }),
    })
    emitEvent(root, session, {
      type: 'tool/call', seq: 3, time: 3,
      data: { turn: 1, step: 1, callId: CallId('call-1'), name: 'bash', arguments: '{"command":"npm install"}' },
    })
    emitEvent(root, session, {
      type: 'tool/result', seq: 4, time: 4,
      data: {
        turn: 1, step: 1,
        message: createToolResultMessage({ callId: CallId('call-1'), content: [{ type: 'text', text: 'installed' }], isError: false }),
      },
    })
    emitEvent(root, session, { type: 'turn/end', seq: 5, time: 5, data: { turn: 1, reason: { kind: 'completed' } } })

    const filePath = memoryFilePath(storageDir, project)
    await waitFor(async () => {
      try {
        const { readFile } = await import('node:fs/promises')
        return (await readFile(filePath, 'utf8')).includes('sqlite')
      } catch {
        return false
      }
    })
    expect(mock.calls).toBe(1)

    const store = await MemoryStore.open({ storageDir, projectRoot: project })
    expect(store.size).toBe(1)
    expect(store.list()[0]?.text).toContain('sqlite')
    await store.close()
  })

  it('injects memory context into new steps and dedupes', async () => {
    const project = await projectDir()
    const storageDir = await tempDir()
    await registerCleanup(project, storageDir)
    const seed = await MemoryStore.open({ storageDir, projectRoot: project })
    await seed.append({
      text: 'The cache layer uses sqlite with WAL mode.',
      tags: ['sqlite', 'cache'],
      project,
      createdAt: Date.now(),
      source: 'llm',
    })
    await seed.close()

    const root = new Context()
    root.provide('llm', { stream: mockLlm('[]').stream })
    await root.plugin(apply, {
      storageDir,
      maxInjectedBytes: 4096,
      refreshEveryTurns: 10,
      maxRecentMemories: 5,
      maxRelevantMemories: 5,
    } satisfies Partial<Config>)

    const { session, surface, events } = fakeSession(project)
    const agent = fakeAgent(session)
    const human = createUserMessage({ content: [{ type: 'text', text: 'how does the cache work?' }], source: { kind: 'user' } })
    const payload: PreStepPayload = { agent, messages: [human], turn: 1, step: 1, signal: new AbortController().signal }

    const first = await root.waterfall('agent/pre-step', payload, terminalDecision(payload))
    if (first.kind !== 'enter') throw new Error('expected enter')
    expect(first.messages).toHaveLength(2)
    expect(first.messages[1]?.source.kind).toBe('memory')
    expect(first.messages[1]?.content).toMatchObject([{ type: 'text', text: expect.stringContaining('sqlite') }])
    const injected = first.messages[1]

    // Same turn band: no duplicate injection.
    const secondPayload = { ...payload, turn: 2 }
    const second = await root.waterfall('agent/pre-step', secondPayload, terminalDecision(secondPayload))
    if (second.kind !== 'enter') throw new Error('expected enter')
    expect(second.messages).toHaveLength(1)

    // Later band with the same visible payload on the surface: still deduped.
    surface.nodes = [1]
    events[1] = { type: 'user/message', data: injected } as SessionEvent
    const thirdPayload = { ...payload, turn: 11 }
    const third = await root.waterfall('agent/pre-step', thirdPayload, terminalDecision(thirdPayload))
    if (third.kind !== 'enter') throw new Error('expected enter')
    expect(third.messages).toHaveLength(1)
  })

  it('registers memory tools that read and write the store', async () => {
    const project = await projectDir()
    const storageDir = await tempDir()
    await registerCleanup(project, storageDir)
    const seed = await MemoryStore.open({ storageDir, projectRoot: project })
    await seed.append({
      text: 'The deploy script targets staging first.',
      tags: ['deploy'],
      project,
      createdAt: Date.now(),
      source: 'llm',
    })
    await seed.close()

    const root = new Context()
    const registered: Array<{
      name: string
      definition: { execute: (args: Record<string, unknown>, exec: ToolRunContext) => Promise<string> }
    }> = []
    root.provide('tools', {
      register(definition: { name: string }) {
        registered.push({ name: definition.name, definition: definition as never })
        return () => {}
      },
    })
    await root.plugin(apply, { storageDir } satisfies Partial<Config>)

    expect(registered.map(entry => entry.name).sort()).toEqual(['memory_list', 'memory_save', 'memory_search'])

    const { session } = fakeSession(project)
    const exec = {
      agent: fakeAgent(session),
      signal: new AbortController().signal,
    } as unknown as ToolRunContext

    const search = registered.find(entry => entry.name === 'memory_search')!.definition
    const searchResult = await search.execute({ query: 'deploy script' }, exec)
    expect(searchResult).toContain('staging')

    const save = registered.find(entry => entry.name === 'memory_save')!.definition
    const saveResult = await save.execute({ text: 'User drinks lapsang souchong.', tags: 'tea, preference' }, exec)
    expect(saveResult).toContain('Saved memory')

    const list = registered.find(entry => entry.name === 'memory_list')!.definition
    const listResult = await list.execute({}, exec)
    expect(listResult).toContain('lapsang')

    const reopened = await MemoryStore.open({ storageDir, projectRoot: project })
    expect(reopened.size).toBe(2)
    await reopened.close()
  })

  it('registers tools lazily when the tools service mounts late', async () => {
    const project = await projectDir()
    const storageDir = await tempDir()
    await registerCleanup(project, storageDir)
    const root = new Context()
    const registered: string[] = []
    await root.plugin(apply, { storageDir } satisfies Partial<Config>)

    const { session } = fakeSession(project)
    // First events arrive while no tools service exists yet.
    emitEvent(root, session, { type: 'turn/start', seq: 1, time: 1, data: { turn: 1 } })
    emitEvent(root, session, {
      type: 'user/message', seq: 2, time: 2,
      data: createUserMessage({ content: [{ type: 'text', text: 'hi' }], source: { kind: 'user' } }),
    })
    expect(registered).toEqual([])

    // The tools service mounts later (as in a real concurrent composition).
    root.provide('tools', {
      register(definition: { name: string }) {
        registered.push(definition.name)
        return () => {}
      },
    })
    emitEvent(root, session, { type: 'turn/end', seq: 3, time: 3, data: { turn: 1, reason: { kind: 'completed' } } })
    expect(registered.sort()).toEqual(['memory_list', 'memory_save', 'memory_search'])
  })

  it('tolerates the absence of llm and tools services', async () => {
    const project = await projectDir()
    const storageDir = await tempDir()
    await registerCleanup(project, storageDir)
    const root = new Context()
    await root.plugin(apply, { storageDir, compressAfterItems: 1 } satisfies Partial<Config>)

    const { session } = fakeSession(project)
    emitEvent(root, session, { type: 'turn/start', seq: 1, time: 1, data: { turn: 1 } })
    emitEvent(root, session, {
      type: 'user/message', seq: 2, time: 2,
      data: createUserMessage({ content: [{ type: 'text', text: 'hello' }], source: { kind: 'user' } }),
    })
    emitEvent(root, session, { type: 'turn/end', seq: 3, time: 3, data: { turn: 1, reason: { kind: 'completed' } } })
    await new Promise(resolve => setTimeout(resolve, 100))
    // No crash; no memories without an llm.
    const store = await MemoryStore.open({ storageDir, projectRoot: project })
    expect(store.size).toBe(0)
    await store.close()
  })
})
