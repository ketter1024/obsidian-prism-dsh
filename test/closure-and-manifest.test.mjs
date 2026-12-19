import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'

test('package.json declares valid DSH manifest and zero runtime dependencies', async () => {
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
  assert.equal(pkg.name, 'obsidian-prism-dsh')
  assert.equal(pkg.license, 'GPL-3.0-only')
  assert.equal(pkg.dsh?.manifestVersion, 1)
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.ok(Array.isArray(pkg.dsh?.client?.inject) && pkg.dsh.client.inject.length > 0)
  assert.ok(pkg.engines?.dsh)
  assert.equal(pkg.dependencies, undefined)
  assert.equal(pkg.exports?.['.'], './index.js')
  assert.equal(pkg.exports?.['./client'], './client.js')
})

test('cordis.patch.yml matches package name', async () => {
  const patch = await readFile(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  assert.match(patch, /id:\s*obsidian-prism-dsh/)
  assert.match(patch, /name:\s*'obsidian-prism-dsh'/)
})

test('client.js wraps bundle in window.__ModuleLoader__.load with correct id', async () => {
  const code = await readFile(new URL('../client.js', import.meta.url), 'utf8')
  assert.ok(code.includes('window.__ModuleLoader__.load({'))
  assert.ok(code.includes('id: "obsidian-prism-dsh"'))
  assert.ok(code.includes('return plugin'))
})

test('legal attribution files are present', async () => {
  for (const file of ['../LICENSE', '../NOTICE', '../THIRD_PARTY_NOTICES.md', '../icon.svg', '../docs/DETAIL.md']) {
    assert.ok(existsSync(new URL(file, import.meta.url)), `Missing ${file}`)
  }
  const notice = await readFile(new URL('../NOTICE', import.meta.url), 'utf8')
  assert.ok(notice.includes('RMvdesi'))
  assert.ok(notice.includes('GPL-3.0-only'))
})
