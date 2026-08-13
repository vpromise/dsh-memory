import { describe, expect, it } from 'vitest'
import {
  COMPRESS_SYSTEM_PROMPT,
  finishError,
  parseCompressedEntries,
  resolveRoute,
  serializeObservations,
} from '../src/compress.ts'
import type { Observation } from '../src/observations.ts'
import { resolveConfig } from '../src/config.ts'

function observation(text: string): Observation {
  return { kind: 'user', turn: 1, time: 1, text }
}

describe('finishError', () => {
  it('accepts stop and rejects failures', () => {
    expect(finishError({ kind: 'stop' })).toBeUndefined()
    expect(finishError({ kind: 'max-tokens' })).toBeInstanceOf(Error)
    expect(finishError({ kind: 'tool-calls' })).toBeInstanceOf(Error)
    expect(finishError({ kind: 'error', failure: { message: 'boom', code: 'X' } })).toMatchObject({
      code: 'X',
    })
  })
})

describe('serializeObservations', () => {
  it('keeps the most recent items within the budget', () => {
    const items = [
      observation('early one'),
      observation('second'),
      observation('third and last'),
    ]
    const text = serializeObservations(items, 40)
    expect(text).toContain('second')
    expect(text).toContain('third and last')
    expect(text).not.toContain('early one')
  })

  it('returns everything when the budget is large', () => {
    const items = [observation('a'), observation('b')]
    const text = serializeObservations(items, 1000)
    expect(text).toContain('user: a')
    expect(text).toContain('user: b')
  })
})

describe('parseCompressedEntries', () => {
  it('parses a plain JSON array', () => {
    const entries = parseCompressedEntries('[{"text":"one","tags":["a"]},{"text":"two"}]')
    expect(entries).toHaveLength(2)
    expect(entries[0]).toEqual({ text: 'one', tags: ['a'] })
    expect(entries[1]).toEqual({ text: 'two' })
  })

  it('tolerates markdown fences', () => {
    const text = 'Here you go:\n```json\n[{"text":"fenced"}]\n```'
    const entries = parseCompressedEntries(text)
    expect(entries).toEqual([{ text: 'fenced' }])
  })

  it('returns empty for garbage and non-arrays', () => {
    expect(parseCompressedEntries('not json at all')).toEqual([])
    expect(parseCompressedEntries('{"text":"object"}')).toEqual([])
  })

  it('drops malformed entries but keeps valid ones', () => {
    const entries = parseCompressedEntries('[{"text":42},{"text":"ok"}]')
    expect(entries).toEqual([{ text: 'ok' }])
  })
})

describe('resolveRoute', () => {
  const config = resolveConfig(undefined)

  it('prefers the explicit config route', () => {
    const resolved = resolveConfig({ provider: 'p', model: 'm' })
    expect(resolveRoute(resolved, { provider: 'x', model: 'y' })).toEqual({ provider: 'p', model: 'm' })
  })

  it('falls back to the default selection', () => {
    expect(resolveRoute(config, { provider: 'def', model: 'model' })).toEqual({ provider: 'def', model: 'model' })
  })

  it('falls back to the built-in route', () => {
    expect(resolveRoute(config, undefined)).toEqual({ provider: 'deepseek-official', model: 'deepseek-v4-flash' })
  })
})

describe('COMPRESS_SYSTEM_PROMPT', () => {
  it('instructs JSON array output', () => {
    expect(COMPRESS_SYSTEM_PROMPT).toContain('JSON array')
    expect(COMPRESS_SYSTEM_PROMPT).toContain('"text"')
  })
})
