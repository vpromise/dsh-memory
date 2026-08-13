import { defineConfig } from 'tsdown'

/**
 * Build config: the bundle is self-contained except for cordis, which every
 * DeepSeek Harness host provides. Checkout sources are pulled in through
 * aliases so the bundle matches the running harness API, not the older
 * registry releases.
 */
const DSH = '/Users/vpromisex/Documents/Codex/2026-08-13/bh-w/work/deepseek-harness'

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  platform: 'node',
  target: 'es2024',
  outDir: 'dist',
  clean: true,
  dts: false,
  external: [/^@deepseek-ai\/cordis$/],
  noExternal: [/^@deepseek-ai\/schemastery$/],
  alias: {
    '@deepseek-ai/schemastery': DSH + '/vendor/schemastery/src/index.ts',
    '@deepseek-ai/cosmokit': DSH + '/vendor/cosmokit/src/index.ts',
    '@deepseek-ai/dsh-llm': DSH + '/packages/llm/llm/src/index.ts',
    '@deepseek-ai/dsh-timeout': DSH + '/packages/util/timeout/src/index.ts',
    '@deepseek-ai/dsh-home-paths': DSH + '/packages/util/home-paths/src/index.ts',
  },
})
