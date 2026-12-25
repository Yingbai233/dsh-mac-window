#!/usr/bin/env node
// Inline the three SVG icon families into the browser bundle.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const actions = ['close', 'minimize', 'maximize']
const styles = ['macos15', 'macos26', 'macos27']
const icons = {}
let count = 0

function dataUrl(file) {
  const svg = fs.readFileSync(file)
  if (!svg.subarray(0, 200).toString('utf8').includes('<svg')) throw new Error(`Not an SVG: ${file}`)
  count += 1
  return `data:image/svg+xml;base64,${svg.toString('base64')}`
}

for (const style of styles) {
  icons[style] = {}
  if (style === 'macos27') {
    for (const action of actions) {
      icons[style][action] = {}
      for (const [key, suffix] of Object.entries({ normal: 'normal', hover: 'hover', active: 'active', unfocused: 'unfocused', unfocusedHover: 'unfocused-hover' })) {
        icons[style][action][key] = dataUrl(path.join(root, 'assets', style, `${action}-${suffix}.svg`))
      }
    }
  } else {
    const unfocused = dataUrl(path.join(root, 'assets', style, 'unfocused.svg'))
    for (const action of actions) {
      icons[style][action] = {
        normal: dataUrl(path.join(root, 'assets', style, action, 'default.svg')),
        hover: dataUrl(path.join(root, 'assets', style, action, 'hover.svg')),
        active: dataUrl(path.join(root, 'assets', style, action, 'active.svg')),
        unfocused,
        unfocusedHover: unfocused,
      }
    }
  }
}

const source = fs.readFileSync(path.join(root, 'src', 'client.js'), 'utf8')
if (!source.includes('window.__ModuleLoader__.load')) throw new Error('Unexpected client template')
const banner = [
  '/**',
  ' * dsh-mac-window — generated browser bundle. Do not edit lib/client.js directly;',
  ' * edit src/client.js or assets/ and run `node tools/build-client.mjs`.',
  ' *',
  ' * Icon artwork: macOS 15 / 26 from aw3r1se (MIT), macOS 27 sprite cells',
  ' * extracted from elblasy33/macOS-GoldenGate-KDE (GPL-3.0). See THIRD_PARTY_NOTICES.md.',
  ' */',
].join('\n')
const output = `${banner}\n(() => {\nconst __MAC_ICONS = ${JSON.stringify(icons)};\n${source}\n})();\n`
fs.mkdirSync(path.join(root, 'lib'), { recursive: true })
fs.writeFileSync(path.join(root, 'lib', 'client.js'), output, 'utf8')
console.log(`[build-client] embedded ${count} SVG files into lib/client.js (${Buffer.byteLength(output)} bytes)`)
