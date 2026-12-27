import { defineConfig, type Plugin } from 'vite'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }
import { chapters } from './src/school/chapters.ts'
import { checkpoints } from './src/school/checkpoints.ts'
import { scenarios } from './src/school/scenarios.ts'
import { catalog } from './src/school/catalog.ts'

// The authoring modules validate diagrams and replay SAN with chess.js. Do that
// on the build machine, not on the first frame after opening School on a phone.
// Dev and unit tests still exercise the authoring modules directly.
function lessonData(): Plugin {
  const datasets = { chapters, checkpoints, scenarios, catalog }
  const sources = new Map(Object.entries(datasets).map(([name,value]) =>
    [resolve('src/school',name+'.ts').replaceAll('\\','/'),{name,value}]))
  return {
    name: 'rokada-lesson-data',
    apply: 'build',
    enforce: 'pre',
    load(id) {
      const row = sources.get(id)
      if(!row)return
      const json = JSON.stringify(row.value)
      return 'export const '+row.name+' = JSON.parse('+JSON.stringify(json)+')'
    },
  }
}

export default defineConfig({
  plugins: [lessonData(),react()],
  define: { __VERSION__: JSON.stringify(pkg.version) },
  build: { target: ['chrome88','safari16.4'], cssTarget: ['chrome88','safari16.4'], assetsInlineLimit: 3072 },
  server: { host: '0.0.0.0', port: 3000, strictPort: true },
})
