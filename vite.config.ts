import vue from '@vitejs/plugin-vue'
import Icons from 'unplugin-icons/vite'
import { defineConfig } from 'vite-plus'

export default defineConfig({
  plugins: [vue(), Icons({ compiler: 'vue3', scale: 1 })],
  cacheDir: '.tmp/vite',
  test: {
    environment: 'jsdom',
    include: ['web/ui/__tests__/**/*.test.ts'],
    css: { include: [/theme\.less/u] },
  },
  lint: {
    plugins: ['typescript', 'vue'],
    ignorePatterns: ['node_modules/**', '.tmp/**'],
    rules: { 'no-var': 'error', 'prefer-const': 'error', 'no-eval': 'error' },
  },
  fmt: { semi: false, singleQuote: true, ignorePatterns: ['node_modules/**', '.tmp/**'] },
})
