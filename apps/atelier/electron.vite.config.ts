import { resolve } from 'node:path'
import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // node-pty est un module natif : il doit rester hors du bundle du main.
  main: { plugins: [externalizeDepsPlugin({ exclude: [] })] },
  preload: { plugins: [externalizeDepsPlugin()] },
  renderer: {
    root: resolve('src/renderer'),
    resolve: {
      alias: [
        { find: '@', replacement: resolve('src/renderer/src') },
        // « cn » pointe vers notre version, qui connaît l'échelle typographique
        // (voir src/renderer/src/lib/cn.ts). Exact : « cn/config » reste au paquet.
        { find: /^cn$/, replacement: resolve('src/renderer/src/lib/cn.ts') },
      ],
    },
    build: { rollupOptions: { input: resolve('src/renderer/index.html') } },
    plugins: [react(), tailwindcss()],
  },
})
