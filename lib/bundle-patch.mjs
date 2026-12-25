/**
 * Same-length, reversible edits to the installed DeepSeek Harness archive.
 *
 * The renderer plugin can style and control the window, but only the Electron
 * main process can stop Windows from drawing the native caption buttons. The
 * installer applies four same-length edits to app.asar:
 *
 *   lib/main.js        titleBarOverlay -> titleBarOverlaX
 *                      dsh-desktop:windows-appearance
 *                      -> dsh-desktop:windows-appearancZ
 *                      ipcMain.on(IPC.windowsAppearance,
 *                      -> ipcMain.on('macw:appearance-off',
 *   lib/preload-app.cjs dsh-desktop:windows-appearance
 *                       -> dsh-desktop:windows-appearancX
 *
 * Moving the channel constant was not sufficient on rebuilt Electron
 * runtimes: the registered callback still fired. The fourth edit changes the
 * subscription expression at the ipcMain.on() call itself, so the callback is
 * registered on a private channel no renderer or preload sends on. A cached
 * preload or a renderer reload therefore cannot reach setTitleBarOverlay(),
 * which throws once the overlay is disabled. The preload edit is kept as
 * defence in depth and the earlier constant edit keeps upgrades reversible.
 * All replacements are the same
 * length as their replacements, so no archive offset, size or integrity field
 * has to move. Everything is reversible with
 * `node tools/bundle-patch.mjs restore`.
 *
 * The approach follows TheJuly7/dsh-macos (MIT), with an added install-dir
 * probe so portable DSH NEXT installations are found reliably.
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

export const OPTION_FROM = 'titleBarOverlay'
export const OPTION_TO = 'titleBarOverlaX'
// The primary window is the only titleBarOverlay block that references this
// symbol; auxiliary windows also have titleBarOverlay and must not be touched.
export const OPTION_MARKER = 'WINDOWS_CAPTION_FILL'
export const CHANNEL_FROM = 'dsh-desktop:windows-appearance'
export const CHANNEL_TO = 'dsh-desktop:windows-appearancX'
export const CHANNEL_MARKER = 'windowsMenu: "dsh-desktop:windows-menu"'
// Rename the main-process listener too. A renderer reload can reuse a preload
// that still sends the original channel; leaving the listener alive would
// call setTitleBarOverlay() on the now overlay-less window and raise an
// uncaught main-process exception. Moving the listener to an unused channel
// makes both old and patched preloads harmless.
export const LISTENER_FROM = 'windowsAppearance: "dsh-desktop:windows-appearance"'
export const LISTENER_TO = 'windowsAppearance: "dsh-desktop:windows-appearancZ"'
export const LISTENER_MARKER = 'windowsAppearance: "'
export const SUBSCRIPTION_FROM = 'ipcMain.on(IPC.windowsAppearance,'
export const SUBSCRIPTION_TO = "ipcMain.on('macw:appearance-off',"
export const SUBSCRIPTION_MARKER = 'setTitleBarOverlay({'

const PATCHES = [
  { file: '/lib/main.js', from: OPTION_FROM, to: OPTION_TO, marker: OPTION_MARKER, label: 'window-option' },
  { file: '/lib/preload-app.cjs', from: CHANNEL_FROM, to: CHANNEL_TO, marker: CHANNEL_MARKER, label: 'appearance-channel' },
  { file: '/lib/main.js', from: LISTENER_FROM, to: LISTENER_TO, marker: LISTENER_MARKER, label: 'appearance-listener' },
  { file: '/lib/main.js', from: SUBSCRIPTION_FROM, to: SUBSCRIPTION_TO, marker: SUBSCRIPTION_MARKER, label: 'appearance-subscription' },
]

/** Rename one same-length occurrence, optionally pinned by nearby marker text. */
export function renameOnce(image, from, to, marker = null) {
  if (from.length !== to.length) return { index: -1, status: 'length-mismatch' }
  const locate = (needle) => {
    let cursor = 0
    while (cursor < image.length) {
      const at = image.indexOf(needle, cursor)
      if (at < 0) return -1
      if (marker === null) return at
      const context = image.subarray(at, Math.min(image.length, at + needle.length + 400)).toString('latin1')
      if (context.includes(marker)) return at
      cursor = at + 1
    }
    return -1
  }
  const at = locate(from)
  if (at >= 0) {
    image.write(to, at, to.length, 'latin1')
    return { index: at, status: 'renamed' }
  }
  return { index: -1, status: locate(to) >= 0 ? 'already' : 'not-found' }
}

function candidatesFromArgv(argv) {
  const out = []
  for (const value of argv) {
    if (typeof value !== 'string' || value.length === 0 || value.startsWith('-')) continue
    const marker = value.indexOf('.asar')
    if (marker >= 0) {
      const candidate = value.slice(0, marker + '.asar'.length)
      if (path.basename(candidate) === 'app.asar') out.push(path.resolve(candidate))
    }
  }
  return out
}

/** Locate the installed app.asar. */
export function findBundle(override = null) {
  const exeDir = path.dirname(process.execPath)
  const resourcesPath = typeof process.resourcesPath === 'string' && process.resourcesPath.length > 0
    ? process.resourcesPath
    : null
  const candidates = [
    typeof override === 'string' && override.length > 0 ? path.resolve(override) : null,
    process.env.DSH_MAC_WINDOW_ASAR || null,
    ...candidatesFromArgv(process.argv.slice(1)),
    resourcesPath === null ? null : path.join(resourcesPath, 'app.asar'),
    process.env.DSH_INSTALL_DIR
      ? (path.basename(process.env.DSH_INSTALL_DIR) === 'app.asar'
          ? process.env.DSH_INSTALL_DIR
          : path.join(process.env.DSH_INSTALL_DIR, 'resources', 'app.asar'))
      : null,
    path.join(exeDir, 'resources', 'app.asar'),
    path.join(exeDir, '..', 'resources', 'app.asar'),
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (path.basename(candidate).toLowerCase() !== 'app.asar') continue
    try {
      if (fs.statSync(candidate).isFile()) return candidate
    } catch { /* try the next candidate */ }
  }
  return null
}

function entryRange(file, wanted) {
  const fd = fs.openSync(file, 'r')
  try {
    const size = Buffer.alloc(8)
    fs.readSync(fd, size, 0, 8, 0)
    const headerSize = size.readUInt32LE(4)
    const header = Buffer.alloc(headerSize)
    fs.readSync(fd, header, 0, headerSize, 8)
    const parsed = JSON.parse(header.subarray(header.indexOf(0x7b)).toString('utf8'))
    const base = 8 + headerSize
    let node = parsed
    for (const part of wanted.split('/').filter(Boolean)) {
      node = node.files?.[part]
      if (node === undefined) return null
    }
    if (node.offset === undefined || node.size === undefined) return null
    return { start: base + Number(node.offset), size: Number(node.size) }
  } catch {
    return null
  } finally {
    fs.closeSync(fd)
  }
}

/**
 * Electron's host process makes fs treat app.asar as a virtual directory.
 * Toggle process.noAsar while touching the raw archive so stat/open/patch work
 * there exactly as they do in the plain-Node CLI.
 */
function withRawArchive(operation) {
  const previous = process.noAsar
  process.noAsar = true
  try {
    return operation()
  } finally {
    if (previous === undefined) delete process.noAsar
    else process.noAsar = previous
  }
}

/** Apply or revert the archive edits. mode is 'hide' or 'restore'. */
export function patchBundle(mode, override = null) {
  if (process.env.DSH_MAC_WINDOW_NO_BUNDLE_PATCH === '1') return 'disabled-by-env'
  return withRawArchive(() => patchBundleRaw(mode, override))
}

function patchBundleRaw(mode, override) {
  const file = findBundle(override)
  if (file === null) return 'bundle-not-found'
  let fd
  try {
    fd = fs.openSync(file, 'r+')
  } catch {
    return 'read-only'
  }
  try {
    const report = []
    for (const patch of PATCHES) {
      const range = entryRange(file, patch.file)
      if (range === null) {
        report.push(`${patch.label}=no-entry`)
        continue
      }
      const image = Buffer.alloc(range.size)
      fs.readSync(fd, image, 0, range.size, range.start)
      const from = mode === 'restore' ? patch.to : patch.from
      const to = mode === 'restore' ? patch.from : patch.to
      const result = renameOnce(image, from, to, patch.marker)
      if (result.status === 'renamed') {
        fs.writeSync(fd, image, result.index, to.length, range.start + result.index)
      }
      report.push(`${patch.label}=${result.status}`)
    }
    return report.join(' ')
  } catch (error) {
    return 'failed:' + (error instanceof Error ? error.message : String(error))
  } finally {
    fs.closeSync(fd)
  }
}

/** Read patch status without writing. Returns { hidden, partiallyHidden, statuses, detail }. */
export function inspectBundle(override = null) {
  return withRawArchive(() => inspectBundleRaw(override))
}

function inspectBundleRaw(override) {
  const file = findBundle(override)
  if (file === null) return { hidden: false, partial: false, file: null, detail: 'bundle-not-found' }
  let fd
  try {
    fd = fs.openSync(file, 'r')
  } catch {
    return { hidden: false, partial: false, file, detail: 'unreadable' }
  }
  try {
    const statuses = []
    let hiddenCount = 0
    for (const patch of PATCHES) {
      const range = entryRange(file, patch.file)
      if (range === null) {
        statuses.push(`${patch.label}=no-entry`)
        continue
      }
      const image = Buffer.alloc(range.size)
      fs.readSync(fd, image, 0, range.size, range.start)
      const state = renameOnce(image, patch.from, patch.to, patch.marker).status === 'already' ? 'hidden' : 'visible'
      if (state === 'hidden') hiddenCount += 1
      statuses.push(`${patch.label}=${state}`)
    }
    return {
      hidden: hiddenCount === PATCHES.length,
      partial: hiddenCount > 0 && hiddenCount < PATCHES.length,
      file,
      detail: statuses.join(' '),
    }
  } catch (error) {
    return { hidden: false, partial: false, file, detail: 'failed:' + (error instanceof Error ? error.message : String(error)) }
  } finally {
    fs.closeSync(fd)
  }
}

export function needsElevation(result) {
  return result === 'read-only' || /failed:.*(EACCES|EPERM|EBUSY)/.test(result)
}

let lastPatch = { changed: false, blocked: false, status: 'not-run' }
export function setPatchReport(value) { lastPatch = { ...value } }
export function patchReport() { return { ...lastPatch } }
