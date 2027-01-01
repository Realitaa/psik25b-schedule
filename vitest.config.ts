import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'

// Di Workers, Nitro yang menyediakan impor `.wasm?module`
const require = createRequire(import.meta.url)
const wasmModules = {
  name: 'wasm-modules',
  enforce: 'pre' as const,
  resolveId: (id: string) => id.endsWith('.wasm?module') ? `\0${id}` : undefined,
  load(id: string) {
    if (!id.startsWith('\0') || !id.endsWith('.wasm?module')) return
    const bytes = readFileSync(require.resolve(id.slice(1, -'?module'.length)), 'base64')
    return `export default new WebAssembly.Module(Buffer.from('${bytes}', 'base64'))`
  }
}

export default defineConfig({
  test: {
    projects: [
      {
        plugins: [wasmModules],
        test: {
          name: 'unit',
          include: [
            'test/unit/**/*.{test,spec}.ts',
            'test/server/**/*.{test,spec}.ts'
          ],
          environment: 'node'
        },
        resolve: {
          alias: {
            '#shared/types': fileURLToPath(new URL('./shared/types/index.ts', import.meta.url)),
            '#shared/utils/date': fileURLToPath(new URL('./shared/utils/date.ts', import.meta.url)),
            '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
            '~': fileURLToPath(new URL('./app', import.meta.url)),
            '@': fileURLToPath(new URL('./app', import.meta.url))
          }
        }
      },
      await defineVitestProject({
        test: {
          name: 'nuxt',
          include: ['test/nuxt/**/*.{test,spec}.ts'],
          environment: 'nuxt',
          environmentOptions: {
            nuxt: {
              domEnvironment: 'happy-dom'
            }
          }
        }
      })
    ]
  }
})
