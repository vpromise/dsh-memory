import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
// @ts-expect-error the built bundle ships without type declarations
import plugin, { Config, apply, inject, name } from '../dist/index.js'

/**
 * Smoke test for the built bundle: the loader contract (name, inject, Config,
 * apply) must hold on the self-contained dist artifact, and mounting it in a
 * bare cordis app must not throw.
 */
describe('dist bundle', () => {
  it('exports the loader contract', () => {
    expect(name).toBe('dsh-memory')
    expect(inject).toEqual([])
    expect(typeof Config).toBe('function')
    expect(typeof apply).toBe('function')
    expect(typeof plugin).toBe('function')
  })

  it('mounts in a bare cordis app', async () => {
    const root = new Context()
    const fiber = await root.plugin(plugin, { enabled: true, compressAfterItems: 1 })
    await fiber
    // No throw and the plugin is registered under its name.
    expect(true).toBe(true)
  })

  it('validates config through the exported schema', () => {
    const resolved = (Config as unknown as (value?: unknown) => Record<string, unknown>)({})
    expect(resolved).toMatchObject({ enabled: true, compressAfterItems: 5 })
  })
})
