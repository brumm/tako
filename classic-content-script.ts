import { readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build, Plugin } from 'vite'

// crxjs loads content scripts through asynchronous module imports, by then
// GitHub has already painted its page. A classic script runs before that
export const classicContentScript = (): Plugin => ({
  name: 'classic-content-script',
  apply: 'build',
  enforce: 'post',
  writeBundle: {
    order: 'post',
    sequential: true,
    handler: async ({ dir }, bundle) => {
      const outDir = dir!
      const manifestPath = path.join(outDir, 'manifest.json')
      const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
      const entry = Object.values(bundle).find(
        (file) => file.type === 'chunk' && file.name === 'content.tsx',
      )!

      const result = await build({
        configFile: false,
        logLevel: 'warn',
        publicDir: false,
        build: {
          write: false,
          modulePreload: false,
          rollupOptions: {
            input: path.join(outDir, entry.fileName),
            output: { format: 'iife' },
          },
        },
      })
      const [{ output }] = [result].flat() as { output: { code: string }[] }[]

      for (const { js } of manifest.content_scripts) {
        await writeFile(path.join(outDir, js[0]), output[0].code)
      }
      await rm(path.join(outDir, entry.fileName))
      for (const accessible of manifest.web_accessible_resources) {
        accessible.resources = accessible.resources.filter(
          (resource: string) => resource !== entry.fileName,
        )
      }
      await writeFile(manifestPath, JSON.stringify(manifest, null, 2))
    },
  },
})
