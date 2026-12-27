import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  plugins: [react()],
  define: { __VERSION__: JSON.stringify(pkg.version) },
  build: { target: ['chrome88','safari16.4'], cssTarget: ['chrome88','safari16.4'], assetsInlineLimit: 3072 },
  server: { host: '0.0.0.0', port: 3000, strictPort: true },
})
