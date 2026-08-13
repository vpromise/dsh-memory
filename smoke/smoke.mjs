// Loader smoke test: boots the real cordis + loader compiled libs from a
// DeepSeek Harness checkout and applies the built dist through them.
// Set DSH_CHECKOUT to the deepseek-harness checkout root, then run from
// this directory:  DSH_CHECKOUT=/path/to/deepseek-harness node smoke.mjs
import { pathToFileURL } from 'node:url'

const checkout = process.env.DSH_CHECKOUT
if (!checkout) {
  console.error('SMOKE ERROR: set DSH_CHECKOUT to the deepseek-harness checkout root')
  process.exit(1)
}

const { Context } = await import(`${checkout}/vendor/cordis/lib/index.js`)
const loaderMod = await import(`${checkout}/vendor/loader/lib/index.js`)
const Loader = loaderMod.default ?? loaderMod.Loader ?? loaderMod

const ctx = new Context()
ctx.baseUrl = pathToFileURL(process.cwd()).href + '/'
await ctx.plugin(Loader)
const include = await ctx.loader.create({
  name: `${checkout}/vendor/include/lib/index.js`,
  config: { path: './cordis.yml' },
})
await include
console.log('SMOKE OK: dsh-memory dist loaded and applied through the real loader')
process.exit(0)
