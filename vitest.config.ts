import { defineConfig } from 'vitest/config'

/** Test config: resolve every harness package to the checkout's live sources. */
const DSH = '/Users/vpromisex/Documents/Codex/2026-08-13/bh-w/work/deepseek-harness'

export default defineConfig({
  resolve: {
    alias: {
      '@deepseek-ai/cordis': DSH + '/vendor/cordis/src/index.ts',
      '@deepseek-ai/schemastery': DSH + '/vendor/schemastery/src/index.ts',
      '@deepseek-ai/cosmokit': DSH + '/vendor/cosmokit/src/index.ts',
      '@deepseek-ai/dsh-llm': DSH + '/packages/llm/llm/src/index.ts',
      '@deepseek-ai/dsh-tools': DSH + '/packages/core/tools/src/index.ts',
      '@deepseek-ai/dsh-agent': DSH + '/packages/core/agent/src/index.ts',
      '@deepseek-ai/dsh-session': DSH + '/packages/core/session/src/index.ts',
      '@deepseek-ai/dsh-home-paths': DSH + '/packages/util/home-paths/src/index.ts',
      '@deepseek-ai/dsh-timeout': DSH + '/packages/util/timeout/src/index.ts',
      '@deepseek-ai/dsh-agent-default-model': DSH + '/packages/core/agent-default-model/src/index.ts',
    },
  },
  test: {
    include: ['tests/**/*.spec.ts'],
    environment: 'node',
  },
})
