import { resolve } from 'node:path'
import { configDefaults, defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// The renderer's aliases, so a component test imports like the app does.
// Component tests ask for a DOM with `// @vitest-environment happy-dom`; the rest stays in node.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: '@', replacement: resolve('src/renderer/src') },
      { find: /^cn$/, replacement: resolve('src/renderer/src/lib/cn.ts') },
    ],
  },
  // A stylesheet read as text keeps its text (`cn` reads the named sizes from the theme); Vitest empties CSS otherwise.
  // The repository's own scripts (`scripts/`) have no package of their own: their tests run here.
  test: { include: [...configDefaults.include, '../../scripts/**/*.test.mjs'], css: { include: [/\.css\?raw$/] } },
})
