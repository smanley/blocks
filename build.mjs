import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'

const bundle = await build({
  entryPoints: ['src/main.js'],
  write: false,
  bundle: true,
  minify: true,
  target: 'es2020',
  format: 'iife',
  legalComments: 'inline',
  loader: { '.woff2': 'dataurl' },
  outdir: 'dist',
})
let html = await readFile('src/index.html', 'utf8')
for (const file of bundle.outputFiles) {
  const tag = file.path.endsWith('.css') ? 'style' : 'script'
  html = html.replace(`<!-- ${tag} -->`, () => `<${tag}>${file.text}</${tag}>`)
}
for (const dependency of [
  '@dimforge/rapier3d-compat',
  'three',
  '@fontsource/orbitron',
  '@fontsource/ibm-plex-mono',
]) {
  const license = await readFile(`node_modules/${dependency}/LICENSE`, 'utf8')
  html += `
<!-- ${dependency}
${license}
-->
`
}
await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', html)
if (process.argv.includes('--serve')) {
  createServer(async (_, res) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.end(await readFile('dist/index.html'))
  }).listen(4174, '127.0.0.1', () => console.log('http://127.0.0.1:4174'))
}
