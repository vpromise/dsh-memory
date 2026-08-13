/**
 * Configuration for the dsh-memory plugin.
 *
 * Every field is optional with a sensible default, so a composition row can
 * mount the plugin with no config block at all:
 *
 *   - id: memory
 *     name: /path/to/dsh-memory/dist/index.js
 *
 * @module dsh-memory/src/config
 */

import z from '@deepseek-ai/schemastery'

export const name = 'dsh-memory'

/** Complete plugin configuration; all fields optional in loader input. */
export interface Config {
  /** Master switch. When false the plugin observes nothing and injects nothing. */
  enabled: boolean
  /** Capture user prompts, assistant replies, and tool usage from session events. */
  autoCapture: boolean
  /** Compress buffered observations into memories with the LLM. */
  autoCompress: boolean
  /** Inject relevant memories into new and continuing sessions. */
  autoInject: boolean
  /** Maximum rendered bytes of one injected memory context message. */
  maxInjectedBytes: number
  /** Recent memories shown first, before relevance-ranked ones. */
  maxRecentMemories: number
  /** Maximum relevance-ranked memories added beyond the recent ones. */
  maxRelevantMemories: number
  /** Re-inject memory context every N turns of a continuing session. */
  refreshEveryTurns: number
  /** Trigger LLM compression once a session buffers this many observations. */
  compressAfterItems: number
  /** Maximum UTF-8 bytes of observation text fed to one compression call. */
  maxCompressInputBytes: number
  /** Maximum characters kept for one buffered observation. */
  maxObservationChars: number
  /** Maximum characters kept for one stored memory entry. */
  maxMemoryChars: number
  /** Output token cap for the compression request. */
  maxOutputTokens: number
  /** End-to-end deadline for one compression request. */
  timeoutMs: number
  /** Explicit provider route for compression; empty falls back to the agent default model. */
  provider: string
  /** Explicit model id for compression; must pair with provider. */
  model: string
  /** Directory holding memory files; empty defaults to DSH_HOME/memory. */
  storageDir: string
}

/** Loader schema; every field defaulted so the row may omit config. */
export const Config: z<Config> = z.object({
  enabled: z.boolean().default(true),
  autoCapture: z.boolean().default(true),
  autoCompress: z.boolean().default(true),
  autoInject: z.boolean().default(true),
  maxInjectedBytes: z.natural().min(1).default(4096),
  maxRecentMemories: z.natural().default(6),
  maxRelevantMemories: z.natural().default(4),
  refreshEveryTurns: z.natural().min(1).default(6),
  compressAfterItems: z.natural().min(1).default(5),
  maxCompressInputBytes: z.natural().min(1).default(24000),
  maxObservationChars: z.natural().min(1).default(3000),
  maxMemoryChars: z.natural().min(1).default(800),
  maxOutputTokens: z.natural().min(1).default(1024),
  timeoutMs: z.natural().min(1).default(60000),
  provider: z.string().default(''),
  model: z.string().default(''),
  storageDir: z.string().default(''),
})

/** Resolved, normalized configuration with all fields present. */
export interface ResolvedConfig extends Config {}

/**
 * Normalize raw loader input into a complete configuration.
 * @param config - raw config (may be undefined when apply is called directly).
 * @returns the resolved configuration with defaults applied.
 */
export function resolveConfig(config: Partial<Config> | undefined): ResolvedConfig {
  const candidate: Partial<Config> = config ?? {}
  return {
    enabled: candidate.enabled ?? true,
    autoCapture: candidate.autoCapture ?? true,
    autoCompress: candidate.autoCompress ?? true,
    autoInject: candidate.autoInject ?? true,
    maxInjectedBytes: candidate.maxInjectedBytes ?? 4096,
    maxRecentMemories: candidate.maxRecentMemories ?? 6,
    maxRelevantMemories: candidate.maxRelevantMemories ?? 4,
    refreshEveryTurns: candidate.refreshEveryTurns ?? 6,
    compressAfterItems: candidate.compressAfterItems ?? 5,
    maxCompressInputBytes: candidate.maxCompressInputBytes ?? 24000,
    maxObservationChars: candidate.maxObservationChars ?? 3000,
    maxMemoryChars: candidate.maxMemoryChars ?? 800,
    maxOutputTokens: candidate.maxOutputTokens ?? 1024,
    timeoutMs: candidate.timeoutMs ?? 60000,
    provider: (candidate.provider ?? '').trim(),
    model: (candidate.model ?? '').trim(),
    storageDir: (candidate.storageDir ?? '').trim(),
  }
}

/** True when an explicit compression route is fully specified. */
export function hasExplicitRoute(config: ResolvedConfig): boolean {
  return config.provider.length > 0 && config.model.length > 0
}
