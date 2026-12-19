import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import process from 'node:process'

const targets = [
  'client.js',
  'index.js',
  'host/session-manager.js',
  'host/translate-service.js',
  'host/wallpaper-service.js',
]

let failed = false
for (const file of targets) {
  if (!existsSync(file)) {
    console.error(`[FAIL] Missing file: ${file}`)
    failed = true
    continue
  }
  const res = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' })
  if (res.status !== 0) {
    console.error(`[FAIL] Syntax check failed: ${file}`)
    failed = true
  } else {
    console.log(`[OK] node --check ${file}`)
  }
}

const closure = spawnSync(process.execPath, ['scripts/check-plugin-closure.mjs', '.'], { stdio: 'inherit' })
if (closure.status !== 0) failed = true

process.exit(failed ? 1 : 0)
