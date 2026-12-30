// Builds the offline single-file version of the Watchlist Analyzer.
//
//   node analyzer/build.mjs
//   → docs/watchlist-analyzer.html
//
// The output is ONE self-contained .html file: React, the lucide icons, SheetJS,
// the Tailwind CSS and the whole lib/ algorithm are inlined into it. It opens
// straight from the filesystem (double-click → file:///...) with no web server,
// no install and no network connection, so everything below is deliberate:
//
//   * format 'iife', not 'esm' — a <script type="module"> is blocked by CORS
//     when the page is loaded over file://.
//   * no code splitting, no external assets, no CDN link — one file, zero
//     requests. Nothing to be stripped by a corporate proxy.
//   * '</script' is escaped in the bundle so an inlined string can't close the
//     script tag early.

import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const outDir = resolve(root, 'docs')
const tmpDir = resolve(here, '.tmp')

mkdirSync(tmpDir, { recursive: true })

// ---------------------------------------------------------------- 1. the JS
const jsPath = resolve(tmpDir, 'bundle.js')

await build({
  entryPoints: [resolve(here, 'main.tsx')],
  outfile: jsPath,
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: ['chrome100', 'edge100', 'firefox100', 'safari15'],
  jsx: 'automatic',
  loader: { '.tsx': 'tsx', '.ts': 'ts' },
  define: { 'process.env.NODE_ENV': '"production"' },
  alias: { '@': root },
  legalComments: 'none',
  logLevel: 'info',
})

const js = readFileSync(jsPath, 'utf8')

// --------------------------------------------------------------- 2. the CSS
const cssPath = resolve(tmpDir, 'styles.css')

execFileSync(
  resolve(root, 'node_modules/.bin/tailwindcss'),
  [
    '--config', resolve(here, 'tailwind.config.js'),
    '--input', resolve(here, 'styles.css'),
    '--output', cssPath,
    '--minify',
  ],
  { cwd: root, stdio: ['ignore', 'ignore', 'inherit'] }
)

const css = readFileSync(cssPath, 'utf8')

// -------------------------------------------------------------- 3. the HTML
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Watchlist Analyzer</title>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`

const outFile = resolve(outDir, 'watchlist-analyzer.html')
writeFileSync(outFile, html)
rmSync(tmpDir, { recursive: true, force: true })

const kb = (n) => `${(n / 1024).toFixed(0)} KB`
console.log(`\n  ${outFile}`)
console.log(`  css ${kb(css.length)} + js ${kb(js.length)} = ${kb(html.length)} total\n`)
