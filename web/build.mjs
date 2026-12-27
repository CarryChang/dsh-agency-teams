/** Compile the Web client for the DSH module loader, sharing the host React. */
import { copyFileSync } from 'node:fs'
import { build } from 'esbuild'
import pkg from '../package.json' with { type: 'json' }

await build({
  entryPoints: ['web/panel.jsx'], outfile: 'lib/client.js', bundle: true,
  target: 'es2022', format: 'cjs', minify: true, external: ['react'],
  loader: { '.css': 'text' },
  banner: { js: 'window.__ModuleLoader__.load({id:' + JSON.stringify(pkg.name) + ',factory(require){const module={exports:{}};' },
  footer: { js: 'return module.exports}})' },
})
copyFileSync('node_modules/lucide-react/LICENSE', 'lib/lucide-LICENSE')
