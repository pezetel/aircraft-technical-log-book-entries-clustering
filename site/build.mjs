// Builds the home page into docs/, which GitHub Pages serves.
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const out = resolve(root, 'docs')
const font = resolve(root, 'node_modules/@fontsource/b612')

mkdirSync(resolve(out, 'fonts'), { recursive: true })
copyFileSync(resolve(here, 'index.html'), resolve(out, 'index.html'))
for (const w of [400, 700])
  copyFileSync(resolve(font, `files/b612-latin-${w}-normal.woff2`), resolve(out, `fonts/b612-${w}.woff2`))
copyFileSync(resolve(font, 'LICENSE'), resolve(out, 'fonts/LICENSE.txt'))
writeFileSync(resolve(out, '.nojekyll'), '')

await build({
  entryPoints: [resolve(here, 'demo.ts')],
  outfile: resolve(out, 'demo.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome100', 'edge100', 'firefox100', 'safari15'],
  alias: { '@': root },
  logLevel: 'info',
})
