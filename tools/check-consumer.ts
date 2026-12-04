import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

function read(path: string): Record<string, string> {
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as {
    dependencies?: Record<string, string>
    devDependencies?: Record<string, string>
  }
  return { ...manifest.dependencies, ...manifest.devDependencies }
}
const commonRoot = fileURLToPath(new URL('../', import.meta.url))
const common = read(resolve(commonRoot, 'package.json'))
const consumer = read('package.json')
for (const [name, version] of Object.entries(common)) {
  const requested = consumer[name]
  if (requested !== undefined && requested !== version)
    throw new Error(`${name}: use the common toolchain version ${version}, found ${requested}`)
}
for (const name of [
  'vue',
  'vue-router',
  'pinia',
  'vite-plus',
  'less',
  'unplugin-icons',
  '@iconify-json/ri',
  'typescript',
  'vue-tsc',
]) {
  const version = (root: string) =>
    (
      JSON.parse(readFileSync(resolve(root, 'node_modules', name, 'package.json'), 'utf8')) as {
        version: string
      }
    ).version
  if (version('.') !== version(commonRoot))
    throw new Error(`${name}: consumer and common lockfiles must resolve the same version`)
}
