import { devPages, type DevPagesOptions } from './dev-pages.ts'
import vue from '@vitejs/plugin-vue'
import Icons from 'unplugin-icons/vite'
import { defineConfig, type PluginOption, type ProxyOptions } from 'vite-plus'
import { relative, resolve } from 'node:path'
import { architectureGuard } from './lint-architecture.ts'

type CenterConfigExtensions = {
  extraPlugins?: PluginOption[]
  base?: string
  outDir?: string
  proxy?: Record<string, string | ProxyOptions>
  testInclude?: string[]
  lintIgnore?: string[]
  commonDir?: string
}

export type CenterConfigOptions = CenterConfigExtensions &
  ((DevPagesOptions & { mode?: 'mpa' }) | { mode: 'spa' })

/** Configures a server-rendered MPA or an HTML-entry SPA with the shared Vue toolchain. */
export function centerConfig(options: CenterConfigOptions) {
  const mode = options.mode ?? 'mpa'
  const pages = options.mode === 'spa' ? undefined : options
  const common = resolve(options.commonDir ?? '.tmp/common')
  const proxy = { ...options.proxy }
  if (pages) proxy['^/(api|mcp|auth|oauth|language|login|logout|static)'] ??= pages.backend

  return defineConfig(({ command }) => ({
    plugins: [
      architectureGuard(mode),
      vue(),
      Icons({ compiler: 'vue3', scale: 1 }),
      pages && devPages(pages),
      ...(options.extraPlugins ?? []),
    ],
    appType: mode,
    base: options.base ?? (pages && command === 'build' ? '/static/app/' : '/'),
    cacheDir: '.tmp/vite',
    resolve: {
      alias: { '@oxeu/center-common': common },
      dedupe: ['vue', 'vue-router', 'pinia'],
      preserveSymlinks: true,
    },
    server: { proxy },
    build: {
      outDir: options.outDir ?? '.tmp/ui',
      emptyOutDir: true,
      manifest: true,
      sourcemap: false,
      rollupOptions: {
        input: pages ? 'web/ui/src/main.ts' : undefined,
        output: {
          entryFileNames: '[name]-[hash].js',
          chunkFileNames: '[name]-[hash].js',
          assetFileNames: '[name]-[hash][extname]',
        },
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: [resolve(common, 'tools/test-setup.ts')],
      include:
        options.testInclude ??
        (pages
          ? ['web/ui/__tests__/**/*.test.ts', 'tools/oxlint/**/*.test.ts']
          : ['**/*.{test,spec}.ts']),
      testTimeout: 15000,
    },
    lint: {
      plugins: ['typescript', 'unicorn', 'oxc', 'vue'],
      categories: {
        correctness: 'warn',
        suspicious: 'warn',
        perf: 'warn',
      },
      env: { browser: true, es2024: true },
      ignorePatterns: [
        'internal/server/static/**',
        'sdk/**',
        'node_modules/**',
        '.tmp/**',
        ...(options.lintIgnore ?? []),
      ],
      jsPlugins: [
        'vite-plus/oxlint-plugin',
        `./${relative(process.cwd(), resolve(common, 'tools/oxlint/plugin.ts'))}`,
      ],

      rules: {
        'center/no-page-dom-access': 'error',
        'center/no-inline-icons': 'error',
        'vite-plus/prefer-vite-plus-imports': 'error',
        'no-var': 'error',
        'prefer-const': 'error',
        eqeqeq: 'error',
        'no-eval': 'error',
        'no-implied-eval': 'error',
        'no-new-func': 'off',
        'no-console': ['error', { allow: ['warn', 'error'] }],
        'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      },
    },
    fmt: {
      ignorePatterns: ['internal/server/static/**', 'sdk/**'],
      semi: false,
      singleQuote: true,
    },
  }))
}
