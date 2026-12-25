#!/usr/bin/env node
// Run with DSH's Node-compatible runtime, or any Node 22+ when app.asar is not locked.
import process from 'node:process'
import { inspectBundle, patchBundle, findBundle, needsElevation } from '../lib/bundle-patch.mjs'

const command = process.argv[2] || 'status'
const override = process.argv[3] || null
const usage = 'Usage: node tools/bundle-patch.mjs <status|hide|restore> [path/to/app.asar]'

if (!['status', 'hide', 'restore'].includes(command)) {
  console.error(usage)
  process.exit(2)
}

if (command === 'status') {
  const result = inspectBundle(override)
  console.log(JSON.stringify(result, null, 2))
  process.exit(result.file === null ? 1 : 0)
}

const before = inspectBundle(override)
const alreadyDesired = command === 'hide' ? before.hidden : !before.hidden && !before.partial
if (alreadyDesired) {
  console.log(`[bundle-patch] ${command}: already in desired state; ${before.file}`)
  process.exit(0)
}
const result = patchBundle(command, override)
console.log(`[bundle-patch] ${command}: ${result}`)
if (result === 'bundle-not-found') {
  console.error('Could not find app.asar. Pass its absolute path as the second argument or set DSH_MAC_WINDOW_ASAR.')
  process.exit(1)
}
if (result.startsWith('failed:') || result === 'read-only' || /no-entry|not-found|length-mismatch/.test(result)) {
  if (needsElevation(result)) console.error('The archive is locked or needs administrator rights. Run this command from an elevated terminal.')
  process.exit(1)
}
const after = inspectBundle(override)
console.log(JSON.stringify(after, null, 2))
if ((command === 'hide' && !after.hidden) || (command === 'restore' && (after.hidden || after.partial))) process.exit(1)
