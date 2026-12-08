import { execSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public')
const outFile = join(outDir, 'build-info.json')

let pushedAt = (process.env.BUILD_SOURCE_DATE || '').trim()
if (!pushedAt) {
  try {
    pushedAt = execSync('git log -1 --format=%cI', { cwd: root, encoding: 'utf8' }).trim()
  } catch {
  }
}
if (!pushedAt) {
  pushedAt = new Date().toISOString()
}

mkdirSync(outDir, { recursive: true })
writeFileSync(
  outFile,
  `${JSON.stringify({ pushedAt }, null, 2)}\n`,
  'utf8',
)