#!/usr/bin/env node

import { access, readFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { createRequire } from 'node:module'
import { isAbsolute, join, resolve } from 'node:path'
import process from 'node:process'

const pluginRoot = resolve(process.argv[2] ?? '.')
const packagePath = join(pluginRoot, 'package.json')
const failures = []
const checks = []

async function exists(path) {
  try {
    await access(path, constants.R_OK)
    return true
  } catch {
    return false
  }
}

function record(name, ok, detail) {
  checks.push({ name, ok, detail })
  if (!ok) failures.push(`${name}: ${detail}`)
}

function targetOf(value) {
  if (typeof value === 'string') return value
  if (!value || typeof value !== 'object') return undefined
  return value.default ?? value.import ?? value.require
}

if (!(await exists(packagePath))) {
  console.error(JSON.stringify({ pluginRoot, ready: false, failures: ['package.json is missing'] }, null, 2))
  process.exit(1)
}

const pkg = JSON.parse(await readFile(packagePath, 'utf8'))
const hostTarget = targetOf(pkg.exports?.['.']) ?? pkg.main
record('host entry declared', Boolean(hostTarget), hostTarget ?? 'missing main or exports["."]')
if (hostTarget) {
  const hostPath = isAbsolute(hostTarget) ? hostTarget : join(pluginRoot, hostTarget)
  record('host entry built', await exists(hostPath), hostPath)
}

const clientConfig = pkg.dsh?.client
if (clientConfig) {
  const clientTarget = targetOf(pkg.exports?.['./client'])
  record('client export declared', Boolean(clientTarget), clientTarget ?? 'dsh.client exists but exports["./client"] is missing')
  if (clientTarget) {
    const clientPath = isAbsolute(clientTarget) ? clientTarget : join(pluginRoot, clientTarget)
    record('client entry built', await exists(clientPath), clientPath)
  }
  record(
    'client injections declared',
    Array.isArray(clientConfig.inject) && clientConfig.inject.length > 0,
    JSON.stringify(clientConfig.inject ?? []),
  )
}

const patchTarget = pkg.dsh?.bundle?.patch
if (patchTarget) {
  const patchPath = isAbsolute(patchTarget) ? patchTarget : join(pluginRoot, patchTarget)
  record('bundle patch exists', await exists(patchPath), patchPath)
}

const requireFromPlugin = createRequire(packagePath)
for (const dependency of Object.keys(pkg.peerDependencies ?? {})) {
  try {
    record(`peer ${dependency}`, true, requireFromPlugin.resolve(dependency))
  } catch (error) {
    record(`peer ${dependency}`, false, error instanceof Error ? error.message : String(error))
  }
}

const result = {
  pluginRoot,
  package: pkg.name ?? null,
  ready: failures.length === 0,
  checks,
  failures,
}

console.log(JSON.stringify(result, null, 2))
process.exitCode = result.ready ? 0 : 1
