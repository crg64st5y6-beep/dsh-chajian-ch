/**
 * Build the study-desk client module.
 *
 * PDF.js and its worker are bundled into the single client module the profile
 * serves; React stays external and resolves from the browser module table.
 * The module id must equal this package's name, so it is read from
 * package.json instead of being repeated here.
 */
import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

const worker = await readFile(path.join(root, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'), 'utf8')
await writeFile(
  path.join(here, 'worker-source.js'),
  'export default ' + JSON.stringify(worker) + '\n',
)

const result = await build({
  entryPoints: [path.join(here, 'factory.jsx')],
  bundle: true,
  format: 'cjs',
  platform: 'browser',
  target: ['chrome120'],
  external: ['react'],
  write: false,
  minify: true,
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
})

const code = result.outputFiles[0].text
const wrapper = `window.__ModuleLoader__.load({
  id: ${JSON.stringify(manifest.name)},
  factory(require) {
    var module = { exports: {} };
    (function(module, exports, require) {
${code}
    })(module, module.exports, require);
    return module.exports;
  },
});
`
await writeFile(path.join(root, 'client.js'), wrapper)
console.log('client.js', (wrapper.length / 1024).toFixed(0) + ' KiB')
