// Real-LLM compression pipeline check: boots the real LLM service and the
// real DeepSeek adapter, then runs the plugin's compressObservations.
//
// Set DSH_CHECKOUT to the deepseek-harness checkout root, then run from the
// repo root:
//
//   DSH_CHECKOUT=/path/to/deepseek-harness node e2e/compress-live.mjs
//
// Credentials: either export DEEPSEEK_API_KEY, or set DSH_CREDENTIALS to a
// `.credentials.yaml` file to load it through the local credential provider:
//
//   DSH_CREDENTIALS="$DSH_HOME/.credentials.yaml" node e2e/compress-live.mjs
import { homedir } from 'node:os'
import { join } from 'node:path'

const checkout = process.env.DSH_CHECKOUT
if (!checkout) {
  console.error('E2E ERROR: set DSH_CHECKOUT to the deepseek-harness checkout root')
  process.exit(1)
}

const { Context } = await import(`${checkout}/vendor/cordis/lib/index.js`)
const llmMod = await import(`${checkout}/packages/llm/llm/lib/index.js`)
const LlmRuntime = llmMod.default ?? llmMod.LlmRuntime ?? llmMod
const deepseekMod = await import(`${checkout}/packages/llm/llm-deepseek/lib/index.js`)
const LlmDeepseek = deepseekMod.apply ?? (deepseekMod.default ?? deepseekMod).apply
const { compressObservations, resolveConfig } = await import('../dist/index.js')

const ctx = new Context()
if (process.env.DSH_CREDENTIALS !== undefined && !process.env.DEEPSEEK_API_KEY) {
  const credMod = await import(`${checkout}/packages/credentials/credentials-local/lib/index.js`)
  const LocalCredentialProvider = credMod.default ?? credMod.LocalCredentialProvider
  await ctx.plugin(LocalCredentialProvider, {
    path: process.env.DSH_CREDENTIALS,
    dshHome: process.env.DSH_HOME ?? join(homedir(), '.dsh'),
  })
}
await ctx.plugin(LlmRuntime)
await ctx.plugin({ inject: ['llm'], apply: LlmDeepseek }, {
  // No thinking: compression needs a plain JSON array reply, and reasoning
  // blocks would otherwise consume the whole output-token budget.
  models: [{ id: 'deepseek-v4-flash', contextWindow: 128000 }],
})

const observations = [
  { kind: 'user', turn: 1, time: Date.now(), text: 'Rename the getCwd helper to currentWorkingDirectory across the repo and update all call sites.' },
  { kind: 'assistant', turn: 1, time: Date.now(), text: 'Renamed the function and updated 4 call sites. Tests pass.' },
  { kind: 'tool', turn: 1, time: Date.now(), text: '[tool bash(sed rename getCwd currentWorkingDirectory) succeeded]' },
]

const config = resolveConfig({ maxOutputTokens: 512, timeoutMs: 60000 })
const memories = await compressObservations({
  ctx,
  route: { provider: 'deepseek-official', model: 'deepseek-v4-flash' },
  observations,
  config,
  sessionId: 'e2e-compress-check',
  projectRoot: '/tmp/e2e-proj',
})
console.log('MEMORIES:', JSON.stringify(memories, null, 2))
process.exit(0)
