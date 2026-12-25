/**
 * dsh-mac-window — host half (Windows only).
 *
 * Responsibilities:
 *  1. Make sure the installed app.asar no longer asks Electron for the native
 *     Windows caption-button overlay. That option is read when the window is
 *     created, so the first launch after installation may still show native
 *     buttons; every launch after that is clean. See lib/bundle-patch.mjs.
 *  2. Expose same-origin POST endpoints consumed by the renderer half:
 *       /plugins/dsh-mac-window/window  {action} -> {supported, applied, ...}
 *     Window operations use Win32 through the Koffi binding already shipped
 *     inside the DSH installation (no extra runtime dependency).
 *  3. If the plugin is removed from the profile while DSH is running, undo the
 *     same-length archive edits after a short grace period.
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  findBundle,
  inspectBundle,
  needsElevation,
  patchBundle,
  patchReport,
  setPatchReport,
} from './bundle-patch.mjs'

export const name = 'dsh-mac-window'

const WINDOW_ROUTE = '/plugins/dsh-mac-window/window'
const MAX_BODY = 4096

// ShowWindow commands and the single message posted to the top-level window.
const SW_MAXIMIZE = 3
const SW_MINIMIZE = 6
const SW_RESTORE = 9
// Clicking a real caption button posts WM_SYSCOMMAND/SC_CLOSE or SC_MINIMIZE;
// DefWindowProc then performs the stock close/minimize. Calling WM_CLOSE or
// ShowWindow(SW_MINIMIZE) directly would skip third-party window managers
// (for example MyDockFinder) that hook the native system-command path.
const WM_SYSCOMMAND = 0x0112
const SC_CLOSE = 0xf060
const SC_MINIMIZE = 0xf020

const log = (message) => console.log(`[dsh-mac-window] ${message}`)

let binding
let bindingFailure = null

/** Load Koffi from the installed Electron app and bind the Win32 entry points. */
export function loadBinding() {
  if (binding !== undefined) return binding
  binding = null
  if (process.platform !== 'win32') {
    bindingFailure = 'not-windows'
    return binding
  }

  const exeDir = path.dirname(process.execPath)
  const runtimeDir = typeof process.argv[2] === 'string' && process.argv[2].length > 0 ? process.argv[2] : null
  const asar = findBundle()
  const unpacked = asar === null ? null : asar.replace(/\.asar$/i, '.asar.unpacked')
  const candidates = [
    runtimeDir === null ? null : path.join(runtimeDir, 'node_modules', 'koffi', 'package.json'),
    unpacked === null ? null : path.join(unpacked, 'node_modules', 'koffi', 'package.json'),
    path.join(exeDir, 'resources', 'app.asar.unpacked', 'node_modules', 'koffi', 'package.json'),
    path.join(exeDir, '..', 'resources', 'app.asar.unpacked', 'node_modules', 'koffi', 'package.json'),
    import.meta.url,
  ].filter((value) => value !== null)

  const failures = []
  for (const from of candidates) {
    if (from !== import.meta.url && !fs.existsSync(from)) continue
    try {
      const koffi = createRequire(from)('koffi')
      const user32 = koffi.load('user32.dll')
      binding = {
        foreground: user32.func('intptr_t __stdcall GetForegroundWindow()'),
        owner: user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hWnd, _Out_ uint32 *lpdwProcessId)'),
        show: user32.func('int __stdcall ShowWindow(intptr_t hWnd, int nCmdShow)'),
        zoomed: user32.func('int __stdcall IsZoomed(intptr_t hWnd)'),
        iconic: user32.func('int __stdcall IsIconic(intptr_t hWnd)'),
        post: user32.func('int __stdcall PostMessageW(intptr_t hWnd, uint32 Msg, intptr_t wParam, intptr_t lParam)'),
        findClass: user32.func(
          'intptr_t __stdcall FindWindowExW(intptr_t hWndParent, intptr_t hWndChildAfter, str16 lpszClass, str16 lpszWindow)',
        ),
        visible: user32.func('int __stdcall IsWindowVisible(intptr_t hWnd)'),
        rect: user32.func('int __stdcall GetWindowRect(intptr_t hWnd, _Out_ int32 *lpRect)'),
      }
      return binding
    } catch (error) {
      failures.push(error instanceof Error ? error.message : String(error))
    }
  }
  bindingFailure = failures.join(' | ') || 'koffi-not-found'
  return binding
}

/**
 * Find the harness top-level window: the foreground window when it belongs to
 * the Electron process that spawned this host, otherwise the largest visible
 * Chrome_WidgetWin_1 owned by that process.
 */
export function harnessWindow(table) {
  const foreground = table.foreground()
  if (foreground) {
    const pid = [0]
    table.owner(foreground, pid)
    if (pid[0] === process.ppid) return foreground
  }
  let best = null
  let bestArea = 0
  let handle = table.findClass(0, 0, 'Chrome_WidgetWin_1', null)
  while (handle) {
    const pid = [0]
    table.owner(handle, pid)
    if (pid[0] === process.ppid && table.visible(handle) !== 0) {
      const box = [0, 0, 0, 0]
      if (table.rect(handle, box) !== 0) {
        const area = (box[2] - box[0]) * (box[3] - box[1])
        if (area > bestArea) {
          bestArea = area
          best = handle
        }
      }
    }
    handle = table.findClass(0, handle, 'Chrome_WidgetWin_1', null)
  }
  return best
}

function send(response, status, payload) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  response.end(JSON.stringify(payload))
}

function readJson(request, response, onBody) {
  const chunks = []
  let size = 0
  let rejected = false
  request.on('data', (chunk) => {
    if (rejected) return
    size += chunk.length
    if (size > MAX_BODY) {
      rejected = true
      send(response, 413, { supported: false, reason: 'body-too-large' })
      request.destroy()
      return
    }
    chunks.push(chunk)
  })
  request.on('end', () => {
    if (rejected) return
    let parsed
    try {
      parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
    } catch {
      send(response, 400, { supported: false, reason: 'invalid-body' })
      return
    }
    onBody(parsed)
  })
  request.on('error', () => {
    response.destroy()
  })
}

/** Execute one state/close/minimize/zoom command on the harness window. */
export function runWindowAction(action) {
  let patch = patchReport()

  // If the elevated helper finished while DSH was still open, pick that up on
  // the next state query so the settings page can say "restart to apply".
  if (action === 'state' && (patch.blocked === true || patch.requested === true)) {
    const view = inspectBundle()
    if (view.hidden) {
      patch = {
        ...patch,
        blocked: false,
        requested: false,
        changed: true,
        hidden: true,
        partial: false,
        status: 'hidden-after-elevation',
        file: view.file,
      }
      setPatchReport(patch)
    }
  }

  const table = loadBinding()
  if (table === null) return { supported: false, reason: bindingFailure ?? 'unavailable', patch }

  const handle = harnessWindow(table)
  if (handle === null) return { supported: true, applied: false, reason: 'window-not-found', patch }

  const zoomed = () => table.zoomed(handle) !== 0
  if (action === 'state') {
    return {
      supported: true,
      applied: false,
      zoomed: zoomed(),
      minimized: table.iconic(handle) !== 0,
      patch,
    }
  }
  if (action === 'close') {
    return { supported: true, applied: table.post(handle, WM_SYSCOMMAND, SC_CLOSE, 0) !== 0 }
  }
  if (action === 'minimize') {
    // Post, don't send: the button behaves like a real caption click and the
    // shell/tool hook can finish its animation before DefWindowProc minimizes.
    const posted = table.post(handle, WM_SYSCOMMAND, SC_MINIMIZE, 0) !== 0
    if (!posted) table.show(handle, SW_MINIMIZE)
    log(`minimize: ${posted ? 'posted WM_SYSCOMMAND/SC_MINIMIZE' : 'posted failed, used ShowWindow(SW_MINIMIZE)'}`)
    return { supported: true, applied: posted || table.iconic(handle) !== 0, minimized: true }
  }
  if (action === 'zoom') {
    const wasZoomed = zoomed()
    table.show(handle, wasZoomed ? SW_RESTORE : SW_MAXIMIZE)
    return { supported: true, applied: zoomed() !== wasZoomed, zoomed: zoomed() }
  }
  return { supported: false, reason: 'unknown-action' }
}

/** Profile manifest, for undoing the archive edit when the plugin is removed. */
export function profileManifestPath() {
  const explicitProfile = process.env.DSH_PROFILE_DIR
  if (typeof explicitProfile === 'string' && explicitProfile.length > 0) {
    const manifest = path.join(explicitProfile, 'package.json')
    if (fs.existsSync(manifest)) return manifest
  }
  const home = process.env.DSH_HOME ?? process.env.USERPROFILE ?? process.env.HOME
  if (home === undefined) return null
  const root = process.env.DSH_HOME === undefined ? path.join(home, '.dsh', 'profiles') : path.join(home, 'profiles')
  let names
  try {
    names = fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name)
  } catch {
    return null
  }
  const chosen = names.includes('desktop') ? 'desktop' : names.length === 1 ? names[0] : null
  return chosen === null ? null : path.join(root, chosen, 'package.json')
}

/** Anything unreadable counts as enabled, so a transient write never restores the archive. */
export function pluginEnabledIn(manifestText, patchText, id = name) {
  try {
    const manifest = JSON.parse(manifestText)
    const bundles = manifest?.dsh?.profile?.bundles
    const listed = Array.isArray(bundles) && bundles.includes(id)
    const disabled = typeof patchText === 'string' &&
      new RegExp(`-\\s*id:\\s*${id}\\s*\\n\\s+disabled:\\s*true`).test(patchText)
    return listed && !disabled
  } catch {
    return true
  }
}

export function apply(ctx) {
  // Keep the disposers returned by webServer.register(). Without releasing
  // them, a plugin off/on cycle leaves the first module instance's handler on
  // the route and every later code update silently keeps running old code.
  const routeDisposers = []
  ctx.effect(() => () => {
    for (const dispose of routeDisposers.splice(0)) {
      try {
        dispose()
      } catch {
        // The server may already be shutting down.
      }
    }
  }, 'dsh-mac-window: routes')

  const register = (server) => {
    if (server === undefined || typeof server.register !== 'function') {
      log('no web server; window controls cannot run')
      return
    }
    const registerRoute = (options) => {
      let dispose
      try {
        dispose = server.register(options)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (!/duplicate exact route/i.test(message)) throw error
        // Older releases did not retain the route disposer, so their handler
        // can survive a hot reload. Replace that stale entry with this module's
        // handler; WebServer keeps exact routes in a Map keyed by pathname.
        const table = options.kind === 'exact' ? server.exact : server.prefixes
        if (!(table instanceof Map) || !table.delete(options.path)) throw error
        dispose = server.register(options)
        log(`replaced stale route: ${options.path}`)
      }
      if (typeof dispose === 'function') {
        routeDisposers.push(dispose)
      } else {
        log(`route registered without a disposer: ${options.path}`)
      }
      log(`route ready (hot-reloadable): ${options.path}`)
    }
    registerRoute({
      kind: 'exact',
      path: WINDOW_ROUTE,
      handler: (request, response) => {
        if (request.method !== 'POST') {
          send(response, 405, { supported: false, reason: 'method-not-allowed' })
          return
        }
        readJson(request, response, (body) => {
          const action = body !== null && typeof body.action === 'string' ? body.action : 'state'
          try {
            send(response, 200, runWindowAction(action))
          } catch (error) {
            const message = error instanceof Error ? error.message : String(error)
            log(`action=${action} failed: ${message}`)
            send(response, 200, { supported: false, reason: message })
          }
        })
      },
    })
  }

  if (typeof ctx.inject === 'function') ctx.inject(['webServer'], (scope) => register(scope.webServer ?? scope.get('webServer')))
  else register(ctx.get('webServer'))

  // Archive opt-out switch, also documented in the README. With the opt-out set
  // the plugin never touches the installation.
  ctx.effect(() => {
    if (process.env.DSH_MAC_WINDOW_NO_BUNDLE_PATCH === '1') {
      setPatchReport({ changed: false, blocked: false, hidden: false, partial: false, requested: false, status: 'disabled-by-env' })
      log('archive patch disabled by DSH_MAC_WINDOW_NO_BUNDLE_PATCH=1')
      return
    }
    const result = patchBundle('hide')
    const view = inspectBundle()
    const blocked = needsElevation(result)
    setPatchReport({
      changed: result.includes('=renamed'),
      blocked,
      hidden: view.hidden,
      partial: view.partial,
      requested: false,
      status: result,
      file: view.file,
    })
    if (view.hidden) log('archive patch: Windows caption buttons are disabled')
    else log(`archive patch: ${result}${blocked ? ' (run tools/bundle-patch.mjs hide from an elevated terminal)' : ''}`)
  }, 'dsh-mac-window: archive patch')
}
