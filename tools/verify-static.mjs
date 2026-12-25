import fs from 'node:fs'
const root = 'I:/dsh-mac-window/'
const src = fs.readFileSync(root + 'src/client.js', 'utf8').replace(/\r\n/g, '\n')
const built = fs.readFileSync(root + 'lib/client.js', 'utf8').replace(/\r\n/g, '\n')
const host = fs.readFileSync(root + 'lib/index.js', 'utf8')
const patch = fs.readFileSync(root + 'lib/bundle-patch.mjs', 'utf8')
const pkg = JSON.parse(fs.readFileSync(root + 'package.json', 'utf8'))
const checks = {
  version: pkg.version === '1.1.9' && src.includes("VERSION = '1.1.9'") && built.includes("VERSION = '1.1.9'"),
  reloadSafeListener: patch.includes('export const LISTENER_TO = \'windowsAppearance: "dsh-desktop:windows-appearancZ"\'') && patch.includes("label: 'appearance-listener'") && patch.includes("LISTENER_MARKER = 'windowsAppearance: \"'"),
  listenerSubscriptionNeutralized: patch.includes("export const SUBSCRIPTION_FROM = 'ipcMain.on(IPC.windowsAppearance,'") && patch.includes('export const SUBSCRIPTION_TO = "ipcMain.on(\'macw:appearance-off\',"') && patch.includes("label: 'appearance-subscription'") && patch.includes("SUBSCRIPTION_MARKER = 'setTitleBarOverlay({'"),
  greenMapsToZoom: src.includes("const command = action === 'maximize' ? 'zoom' : action") && src.includes("if (command === 'zoom')"),
  dockFinderClose: host.includes('const WM_SYSCOMMAND = 0x0112') && host.includes('const SC_CLOSE = 0xf060') && host.includes('table.post(handle, WM_SYSCOMMAND, SC_CLOSE, 0)'),
  dockFinderMinimize: host.includes('const SC_MINIMIZE = 0xf020') && host.includes('table.post(handle, WM_SYSCOMMAND, SC_MINIMIZE, 0)') && host.includes('if (!posted) table.show(handle, SW_MINIMIZE)'),
  hostHotReloadable: host.includes('routeDisposers.push(dispose)') && host.includes('server.register(options)') && host.includes('server.exact') && host.includes('hot-reloadable'),
  rightAligned: src.includes('.dsh-macw-chrome[data-side="right"] .dsh-macw-traffic{top:6px;left:auto;right:12px}'),
  logoVisible: !src.includes('> :not([data-sidebar-toggle]){display:none') && src.includes('button[class*="_brand"]{transform:translateY(36px)!important}') && src.includes('> [class*="_logoRow"]{overflow:visible!important}'),
  toggleSharesLogoRowLeft: /_logoRow"\] > \[data-sidebar-toggle\]\{[\s\S]*?top:48px!important;[\s\S]*?left:calc\(var\(--dsh-windows-sidebar-width,280px\) - 40px\)!important/.test(src),
  restartAlignedAboveToggleLeft: /_frame"\]:not\(\[data-sidebar-collapsed\]\) \[data-desktop-topbar-restart\]\{\s*left:calc\(var\(--dsh-windows-sidebar-width,280px\) - 40px\)!important/.test(src),
  noHasOrRO: !/new\s+ResizeObserver|typeof ResizeObserver|:has\(\[/.test(src),
  nativeDragBand: src.includes('[class*="_frame"]::before{\n  height:34px!important;\n  background:transparent!important;\n  -webkit-app-region:drag!important;') && !src.includes('--dsh-macw-drag-start') && !src.includes('[data-animating],[data-dragging])::after'),
  interactiveNoDrag: src.includes('[role="menuitem"],[role="tab"],[contenteditable="true"]') && src.includes(':is([data-desktop-topbar-restart],[data-windows-menu]){\n  -webkit-app-region:no-drag!important;'),
  expandedCornerSquare: src.includes('frame"]:not([data-sidebar-collapsed]) [class*="_centerCol"],') && src.includes('corner-shape:round!important;') && src.includes('[data-sidebar-collapsed][data-animating] [class*="_centerCol"]'),
  sidebarMotionFollowsDsh: src.includes('[class*="_frame"][data-animating] [class*="_sidebarCol"] [data-sidebar-toggle],') && src.includes('transition:left var(--ds-transition-duration-slow) var(--ds-ease-in-out),top var(--ds-transition-duration-slow) var(--ds-ease-in-out)!important;'),
  generated: built.includes('data:image/svg+xml;base64,') && built.length > 60000,
}
console.log(JSON.stringify(checks, null, 2))
if (Object.values(checks).some(v => !v)) process.exit(1)
