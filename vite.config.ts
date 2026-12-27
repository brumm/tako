import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import zipPack from 'vite-plugin-zip-pack'
import { classicContentScript } from './classic-content-script'
import manifest from './src/manifest.json'
import { version } from './package.json'

export default defineConfig(({ mode }) => ({
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173,
    },
  },
  // preload urls would resolve against github.com in the content script
  build: { modulePreload: false },
  plugins: [
    react(),
    crx({ manifest: { ...manifest, version } }),
    classicContentScript(),
    mode === 'production' &&
      zipPack({
        inDir: 'dist',
        outDir: '.',
        outFileName: `tako-${version}.zip`,
      }),
  ].filter(Boolean),
}))
