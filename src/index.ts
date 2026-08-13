/**
 * dsh-memory — persistent context across sessions for every agent.
 *
 * Capture loop:   durable session events buffer per-session observations;
 *                 at each turn boundary they are compressed with the LLM
 *                 into durable memories under DSH_HOME/memory.
 * Injection loop: agent/pre-step folds a bounded, deduplicated memory
 *                 context message right after the claimed prompts.
 * Tool loop:      memory_search / memory_save / memory_list give the model
 *                 explicit access to the same store.
 *
 * The plugin declares no service dependencies: llm, tools, and the default
 * model selection are consumed optionally, so it also boots in minimal
 * compositions (capture and injection then degrade gracefully).
 *
 * @module dsh-memory
 */

import type { Context } from '@deepseek-ai/cordis'
import type { Agent, PreStepDecision } from '@deepseek-ai/dsh-agent'
import type { Session } from '@deepseek-ai/dsh-session'
import { name, Config, resolveConfig, type Config as MemoryConfig, type ResolvedConfig } from './config.ts'
import {
  MemoryStore,
  defaultStorageDir,
  findProjectRoot,
} from './store.ts'
import type { Observation } from './observations.ts'
import {
  assistantObservation,
  contentText,
  isHumanPrompt,
  toolObservation,
  userObservation,
} from './observations.ts'
import { compressObservations, resolveRoute } from './compress.ts'
import { selectMemories } from './retrieve.ts'
import { createMemoryMessage, messageText, sameMemoryContext } from './render.ts'
import { memoryTools } from './tools.ts'

export { name }
export { Config, resolveConfig }
export type { Config as MemoryConfig }
export { MemoryStore, findProjectRoot, defaultStorageDir, memoryFilePath, projectKey } from './store.ts'
export type { Memory, NewMemory } from './store.ts'
export { compressObservations, parseCompressedEntries, COMPRESS_SYSTEM_PROMPT } from './compress.ts'
export { selectMemories, searchMemories, tokenize, scoreMemory } from './retrieve.ts'
export { renderMemoryContext, createMemoryMessage } from './render.ts'
export type { Observation } from './observations.ts'

/** No hard service dependencies; optional services are read via ctx.get. */
export const inject: string[] = []

interface PendingCall {
  name: string
  argumentsJson: string
  turn: number
  time: number
}

export function apply(ctx: Context, config?: Partial<MemoryConfig>): void {
  const resolved: ResolvedConfig = resolveConfig(config)
  if (!resolved.enabled) return

  // ── per-project store registry ─────────────────────────────────────────
  const storageDir = resolved.storageDir.length > 0 ? resolved.storageDir : defaultStorageDir()
  const fallbackProjectRoot = findProjectRoot(process.cwd())
  const storePromises = new Map<string, Promise<MemoryStore>>()
  const storeFor = (projectRoot: string): Promise<MemoryStore | undefined> => {
    let promise = storePromises.get(projectRoot)
    if (promise === undefined) {
      promise = MemoryStore.open({
        storageDir,
        projectRoot,
        maxMemoryChars: resolved.maxMemoryChars,
      }).catch((error: unknown) => {
        storePromises.delete(projectRoot)
        ctx.logger.warn('dsh-memory: failed to open store for %s: %o', projectRoot || '<global>', error)
        throw error
      })
      storePromises.set(projectRoot, promise)
    }
    return promise.then(store => store, () => undefined)
  }

  // ── capture state ──────────────────────────────────────────────────────
  const liveSessions = new Set<Session>()
  const buffers = new WeakMap<Session, Observation[]>()
  const pendingCalls = new WeakMap<Session, Map<string, PendingCall>>()
  const currentTurns = new WeakMap<Session, number>()
  const compressionTails = new WeakMap<Session, Promise<void>>()
  const projectionLifecycle = new AbortController()
  ctx.effect(
    () => () => {
      projectionLifecycle.abort(new Error('dsh-memory disposed'))
    },
    'dsh-memory.lifecycle',
  )

  const bufferOf = (session: Session): Observation[] => {
    let buffer = buffers.get(session)
    if (buffer === undefined) {
      buffer = []
      buffers.set(session, buffer)
    }
    return buffer
  }
  const pendingOf = (session: Session): Map<string, PendingCall> => {
    let pending = pendingCalls.get(session)
    if (pending === undefined) {
      pending = new Map()
      pendingCalls.set(session, pending)
    }
    return pending
  }
  const push = (session: Session, observation: Observation): void => {
    if (!resolved.autoCapture) return
    const buffer = bufferOf(session)
    buffer.push(observation)
    // Without compression the buffer must stay bounded; keep the freshest
    // items so a later re-enable or an explicit save still has context.
    if (!resolved.autoCompress && buffer.length > Math.max(resolved.compressAfterItems * 4, 40)) {
      buffer.splice(0, buffer.length - Math.max(resolved.compressAfterItems * 4, 40))
    }
  }
  const projectRootOf = (session: Session): string => {
    const cwd = session.header.cwd
    return typeof cwd === 'string' && cwd.length > 0 ? findProjectRoot(cwd) : fallbackProjectRoot
  }

  // ── compression ────────────────────────────────────────────────────────
  const scheduleCompression = (session: Session): void => {
    if (!resolved.autoCompress || !resolved.autoCapture) return
    const buffer = buffers.get(session)
    if (buffer === undefined || buffer.length === 0) return
    const previous = compressionTails.get(session) ?? Promise.resolve()
    const next = previous.then(async () => {
      const batch = buffer.splice(0)
      if (batch.length === 0 || projectionLifecycle.signal.aborted) return
      const store = await storeFor(projectRootOf(session))
      if (store === undefined) return
      const route = resolveRoute(resolved, ctx.get('agentDefaultModel')?.currentSelection())
      const memories = await compressObservations({
        ctx,
        route,
        observations: batch,
        config: resolved,
        sessionId: session.id,
        projectRoot: store.projectRoot,
      })
      if (memories.length > 0) await store.appendMany(memories)
    }).catch((error: unknown) => {
      if (!projectionLifecycle.signal.aborted) {
        ctx.logger.warn('dsh-memory: compression failed: %o', error)
      }
    })
    compressionTails.set(session, next)
  }

  // ── capture: durable session events ────────────────────────────────────
  ctx.on('session/event', (session, event) => {
    registerTools()
    if (!resolved.autoCapture) return
    liveSessions.add(session)
    switch (event.type) {
      case 'turn/start': {
        currentTurns.set(session, event.data.turn)
        return
      }
      case 'user/message': {
        if (!isHumanPrompt(event.data)) return
        push(session, userObservation(
          event.data,
          currentTurns.get(session) ?? 0,
          event.time,
          resolved.maxObservationChars,
        ))
        return
      }
      case 'assistant/message': {
        push(session, assistantObservation(
          event.data.message,
          event.data.turn,
          event.time,
          resolved.maxObservationChars,
        ))
        return
      }
      case 'tool/call': {
        pendingOf(session).set(event.data.callId, {
          name: event.data.name,
          argumentsJson: event.data.arguments,
          turn: event.data.turn,
          time: event.time,
        })
        return
      }
      case 'tool/result': {
        const callId = String(event.data.message.source.callId)
        const pending = pendingOf(session).get(callId)
        if (pending !== undefined) {
          pendingOf(session).delete(callId)
          const innerBlocks = event.data.message.content[0]?.content ?? []
          const resultText = contentText(innerBlocks, resolved.maxObservationChars)
          const errored = event.data.error !== undefined || event.data.message.content[0]?.isError === true
          push(session, toolObservation(
            pending.name,
            pending.argumentsJson,
            resultText,
            errored,
            event.data.turn,
            event.time,
            resolved.maxObservationChars,
          ))
        }
        return
      }
      case 'turn/end': {
        for (const pending of pendingOf(session).values()) {
          push(session, toolObservation(
            pending.name,
            pending.argumentsJson,
            '',
            true,
            pending.turn,
            pending.time,
            resolved.maxObservationChars,
          ))
        }
        pendingOf(session).clear()
        const buffer = buffers.get(session)
        if (buffer !== undefined && buffer.length > 0) {
          // A naturally completed turn flushes even a small buffer; otherwise
          // compression waits for the item threshold.
          if (buffer.length >= resolved.compressAfterItems || event.data.reason.kind === 'completed') {
            scheduleCompression(session)
          }
        }
        return
      }
      default:
        return
    }
  })

  // ── injection: fold memory context into new and continuing steps ───────
  const injectedTurns = new WeakMap<Agent, number>()

  ctx.on('agent/pre-step', async (
    { agent, messages, turn, signal },
    next,
  ): Promise<PreStepDecision> => {
    const decision = await next()
    if (!resolved.autoInject || decision.kind === 'reject' || decision.messages.length === 0) {
      return decision
    }
    const lastInjected = injectedTurns.get(agent)
    if (turn !== 1 && lastInjected !== undefined && turn - lastInjected < resolved.refreshEveryTurns) {
      return decision
    }
    const store = await storeFor(projectRootOf(agent.session))
    signal.throwIfAborted()
    if (store === undefined || store.size === 0) return decision
    const promptText = messages.map(messageText).join('\n')
    const memories = selectMemories(store, promptText, {
      maxRecent: resolved.maxRecentMemories,
      maxRelevant: resolved.maxRelevantMemories,
      maxBytes: resolved.maxInjectedBytes,
    })
    if (memories.length === 0) return decision
    const desired = createMemoryMessage(memories)
    if (decision.messages.some(message => sameMemoryContext(message, desired))) return decision
    if (agent.session.surface.nodes.some((seq) => {
      const surfaceEvent = agent.session.events[seq]
      return surfaceEvent?.type === 'user/message' && sameMemoryContext(surfaceEvent.data, desired)
    })) return decision
    injectedTurns.set(agent, turn)
    // Fold right after the claimed batch so the direct prompt stays first.
    const lastClaimedIndex = decision.messages.findLastIndex(message => messages.includes(message))
    const entered = decision.messages.toSpliced(lastClaimedIndex + 1, 0, desired)
    return { kind: 'enter', messages: entered }
  })

  // ── tools: explicit memory access ──────────────────────────────────────
  // The tools service may not be mounted yet when this plugin applies (rows
  // load concurrently and inject is empty by design), so registration is
  // lazy: attempted at apply and retried at the first session events, by
  // which point every service in a real composition is live.
  let toolsRegistered = false
  const registerTools = (): void => {
    if (toolsRegistered) return
    const toolsService = ctx.get('tools')
    if (toolsService === undefined) return
    toolsRegistered = true
    for (const definition of memoryTools({
      storeFor,
      fallbackProjectRoot,
    })) {
      const unregister = toolsService.register(definition)
      ctx.effect(() => () => unregister(), 'dsh-memory.tool.' + definition.name)
    }
  }
  registerTools()

  // ── dispose: bounded flush and store close ─────────────────────────────
  // Cordis awaits async disposers during unloading, so a one-shot CLI gets a
  // last chance to land in-flight compression before process exit. The wait
  // is capped so teardown itself never stalls.
  ctx.effect(() => () => {
    const flushes: Promise<void>[] = []
    for (const session of liveSessions) {
      const buffer = buffers.get(session)
      if (buffer !== undefined && buffer.length > 0) scheduleCompression(session)
      const tail = compressionTails.get(session)
      if (tail !== undefined) flushes.push(tail)
    }
    const closes: Promise<void>[] = []
    for (const [key, promise] of storePromises) {
      storePromises.delete(key)
      closes.push(promise.then(store => store.close(), () => undefined))
    }
    const settled = Promise.all([...flushes, ...closes]).then(() => undefined, () => undefined)
    return Promise.race([
      settled,
      new Promise<void>(resolve => setTimeout(resolve, 4000)),
    ])
  }, 'dsh-memory.dispose')
}

export default apply
