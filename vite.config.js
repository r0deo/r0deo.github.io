import { defineConfig } from 'vite'

// One classic deferred script instead of a module: the built page then also opens
// straight from disk and inside sandboxed previews, where module requests are refused.
const classicScript = {
  name: 'classic-script',
  enforce: 'post',
  transformIndexHtml: (html) => html.replace('<script type="module" crossorigin', '<script defer').replace('<link rel="stylesheet" crossorigin', '<link rel="stylesheet"'),
}

export default defineConfig({
  base: './',
  plugins: [classicScript],
  build: { target: 'es2022', cssCodeSplit: false, assetsInlineLimit: 0, chunkSizeWarningLimit: 1200, rollupOptions: { output: { format: 'iife' } } },
  server: { host: true },
})
