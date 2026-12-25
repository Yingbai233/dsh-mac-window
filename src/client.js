/**
 * dsh-mac-window — browser half (generated into lib/client.js by tools/build-client.mjs).
 *
 * The icon artwork is inlined as data: URLs so the renderer needs no extra
 * file route and the controls paint on the first frame. __MAC_ICONS is injected
 * by the build script as { macos15|macos26|macos27 -> action -> state -> URL }.
 *
 * UI layout:
 *   - shell.overlay                       → traffic lights only (left or right)
 *   - plugins.bundle.config[dsh-mac-window] → position / icon style / archive status
 * The stock Windows caption buttons are removed by the host-side app.asar patch.
 */
window.__ModuleLoader__.load({
  id: 'dsh-mac-window',
  factory(require) {
    const React = require('react')
    const { useEffect, useState } = React
    const h = React.createElement

    const PACKAGE_NAME = 'dsh-mac-window'
    const VERSION = '1.1.9'
    const WINDOW_ROUTE = '/plugins/dsh-mac-window/window'
    const STORAGE_KEY = 'dsh-mac-window:settings:v1'
    const REQUEST_TIMEOUT = 1500
    const ACTIONS = ['close', 'minimize', 'maximize']
    const ACTION_LABELS = { close: '关闭', minimize: '最小化', maximize: '最大化' }
    const STYLE_META = [
      { id: 'macos15', label: 'macOS 15', subtitle: 'Sequoia', size: 15, preview: 15 },
      { id: 'macos26', label: 'macOS 26', subtitle: 'Tahoe', size: 14, preview: 14 },
      { id: 'macos27', label: 'macOS 27', subtitle: 'Aqua Glass', size: 17, preview: 17 },
    ]
    const DEFAULT_SETTINGS = { side: 'left', style: 'macos26' }

    function normalizeSettings(value) {
      return {
        side: value !== null && typeof value === 'object' && value.side === 'right' ? 'right' : 'left',
        style: value !== null && typeof value === 'object' && STYLE_META.some((item) => item.id === value.style) ? value.style : DEFAULT_SETTINGS.style,
      }
    }

    function loadSettings() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (raw) return normalizeSettings(JSON.parse(raw))
      } catch { /* storage can be unavailable; defaults still work */ }
      return { ...DEFAULT_SETTINGS }
    }

    function saveSettings(settings) {
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings)) } catch { /* in-memory settings still work */ }
    }

    // One settings store shared by the traffic lights and the plugin settings page.
    let settingsValue = null
    const settingsListeners = new Set()
    function getSettings() {
      if (settingsValue === null) settingsValue = loadSettings()
      return settingsValue
    }
    function subscribeSettings(listener) {
      settingsListeners.add(listener)
      return () => { settingsListeners.delete(listener) }
    }
    function updateSettings(patch) {
      settingsValue = normalizeSettings({ ...getSettings(), ...patch })
      saveSettings(settingsValue)
      for (const listener of Array.from(settingsListeners)) listener(settingsValue)
    }
    function useSettings() {
      const [value, setValue] = useState(getSettings)
      useEffect(() => subscribeSettings(setValue), [])
      return value
    }

    // Host capability / archive-patch state, shared by the overlay and settings page.
    let hostValue = { checked: false, supported: null, reason: null, patch: null, zoomed: false }
    const hostListeners = new Set()
    function publishHost(next) {
      hostValue = { ...hostValue, ...next }
      for (const listener of Array.from(hostListeners)) listener(hostValue)
    }
    function refreshHostState() {
      return windowCommand('state').then((result) => {
        if (result === null) {
          publishHost({ checked: true, supported: null, reason: 'host-unreachable' })
          return result
        }
        publishHost({
          checked: true,
          supported: result.supported === true,
          reason: typeof result.reason === 'string' ? result.reason : null,
          patch: result.patch !== undefined ? result.patch : null,
          zoomed: typeof result.zoomed === 'boolean' ? result.zoomed : hostValue.zoomed,
        })
        return result
      })
    }
    function useHost() {
      const [value, setValue] = useState(hostValue)
      useEffect(() => {
        hostListeners.add(setValue)
        return () => { hostListeners.delete(setValue) }
      }, [])
      return value
    }

    function windowCommand(action) {
      const timeout = new Promise((resolve) => setTimeout(() => resolve(null), REQUEST_TIMEOUT))
      const request = fetch(WINDOW_ROUTE, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action }),
      }).then((response) => (response.ok ? response.json() : null)).catch(() => null)
      return Promise.race([request, timeout])
    }

    function iconFor(style, action, visualState, focused) {
      const set = __MAC_ICONS[style] || __MAC_ICONS.macos26
      const actionSet = set[action]
      if (!focused) {
        if (style === 'macos27') return visualState === 'hover' || visualState === 'active' ? actionSet.unfocusedHover : actionSet.unfocused
        return actionSet.unfocused
      }
      return actionSet[visualState] || actionSet.normal
    }

    const CSS = `
/* Placement rules are geometry only. Never touch DSH's platform, theme
   variables, page backdrops or sidebar/chat paint: both placements keep the
   user's stock appearance in light, dark and custom themes. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar]{
  --dsh-windows-titlebar-height:0px!important;
  --dsh-macw-menu-top:10px;
  --dsh-macw-menu-left:100px;
}
/* Left placement removes DSH's 40px caption strip. Reuse that strip's stock
   ::before as one constant, full-width native drag surface (top 34px), behind
   the content. Its box never depends on the animated sidebar width, so
   Electron does not rebuild draggable regions during collapse/expand. Blank
   areas drag the system window; interactive descendants opt out below. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"]::before{
  height:34px!important;
  background:transparent!important;
  -webkit-app-region:drag!important;
}
/* Keep every button, tab and menu in that strip clickable. Drag regions are
   geometry, not stacking: the constant band above overlaps the header rows of
   both sidebars when they are open, so their controls must carve holes. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"] [class*="_frame"] :is(button,a,input,textarea,select,summary,[role="button"],[role="menuitem"],[role="tab"],[contenteditable="true"]){
  -webkit-app-region:no-drag!important;
}
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"] :is([data-desktop-topbar-restart],[data-windows-menu]){
  -webkit-app-region:no-drag!important;
}

/* 2. Sidebar header geometry on Windows. Keep the stock row heights and only
   move the brand below the custom control row, retaining DSH's own toggle
   inside the same row. With the 40px title band removed: 6px padding + 40px
   row puts the brand at y=14..38 in stock flow; translate it down 36px to
   y=50..74, then leave 14px before the new-session row at y=88. This keeps
   the DeepSeek whale/name visible without colliding with the controls. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"] [class*="_sidebarCol"] [class*="_root"]:not([class*="_collapsed"]) > [class*="_logoRow"]{overflow:visible!important}
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"] [class*="_sidebarCol"] [class*="_root"]:not([class*="_collapsed"]) > [class*="_logoRow"] > button[class*="_brand"]{transform:translateY(36px)!important}
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"] [class*="_sidebarCol"] [class*="_root"]:not([class*="_collapsed"]) > [class*="_newSessionRow"]{margin-top:42px!important}
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"] [class*="_sidebarCol"] [class*="_root"]:not([class*="_collapsed"]) > [class*="_logoRow"] > [data-sidebar-toggle]{
  /* With the sidebar open, the toggle belongs to the brand row (which is
     translated down to y=50..74), at the sidebar's right edge. */
  top:48px!important;
  left:calc(var(--dsh-windows-sidebar-width,280px) - 40px)!important;
  width:28px!important;
  height:28px!important;
  transform:none!important;
}
/* Left + open: the conversation surface meets the sidebar with a square
   top-left corner, matching the square corner against everything below it.
   Keep it square for the whole collapse slide; only the settled rail gets
   DSH's normal rounded corner back. Right placement is untouched. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"]:not([data-sidebar-collapsed]) [class*="_centerCol"],
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"][data-sidebar-collapsed][data-animating] [class*="_centerCol"]{
  border-top-left-radius:0!important;
  corner-shape:round!important;
}
/* Left + collapsed: DSH keeps exactly one toggle/new-chat pair for Windows.
   Both live in the zero-width sidebar as fixed controls, so leave the column
   visible and simply place that single pair after the menu and refresh icon. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"][data-sidebar-collapsed] [class*="_sidebarCol"] [data-sidebar-toggle]{
  top:10px!important;
  left:calc(var(--dsh-macw-menu-right,198px) + 44px)!important;
  width:28px!important;
  height:28px!important;
  transform:none!important;
}
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"][data-sidebar-collapsed] [class*="_sidebarCol"] button[class*="_newSession"]{
  top:10px!important;
  left:calc(var(--dsh-macw-menu-right,198px) + 80px)!important;
  width:28px!important;
  height:28px!important;
}
/* DSH's restart/reload icon is its own overlay control, not a stock menu item.
   In the left layout it stays in the top control row at y=10..38. With the
   sidebar open, put it directly above the sidebar toggle (both x=240..268 on
   a 280px sidebar), so the two icons line up on the same right-hand column. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [data-desktop-topbar-restart]{
  position:absolute!important;
  top:10px!important;
  right:auto!important;
  width:28px!important;
  height:28px!important;
  margin:0!important;
  order:0!important;
  z-index:1101!important;
}
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"]:not([data-sidebar-collapsed]) [data-desktop-topbar-restart]{
  left:calc(var(--dsh-windows-sidebar-width,280px) - 40px)!important;
}
/* Left + collapsed: the single sidebar/new-session pair follows the refresh
   icon horizontally, so the refresh icon stays immediately after the menu. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"][data-sidebar-collapsed] [data-desktop-topbar-restart]{
  left:calc(var(--dsh-macw-menu-right,198px) + 4px)!important;
}
/* DSH eases its column tracks on collapse/expand (frame[data-animating]). The
   two fixed controls we reposition by hand follow that same curve instead of
   teleporting between the open and rail rows; outside the transition, and
   while dragging the column edge, they stay instantly anchored. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"][data-animating] [class*="_sidebarCol"] [data-sidebar-toggle],
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"][data-windows-titlebar] [class*="_frame"][data-animating] [data-desktop-topbar-restart]{
  transition:left var(--ds-transition-duration-slow) var(--ds-ease-in-out),top var(--ds-transition-duration-slow) var(--ds-ease-in-out)!important;
}
/* Collapsed top row: the single built-in sidebar/new-session pair follows the
   restart slot (28px + 8px gap), and the conversation header clears the whole
   cluster. --dsh-macw-menu-right is measured from the real open shadow-root
   menu, so a wider or localized menu shifts the rest of the row with it. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"]:not([data-fullscreen]) [class*="_frame"][data-sidebar-collapsed]{
  --dsh-frame-leading-clearance:calc(var(--dsh-macw-menu-right,198px) + 116px);
}

/* 3. Left placement: the stock open-shadow-DOM menu stays visible, directly
   right of the traffic lights. Right placement uses DSH's stock menu position. */
html[data-dsh-mac-window="on"][data-dsh-mac-window-side="left"] [data-windows-menu]{
  top:var(--dsh-macw-menu-top,10px)!important;
  left:var(--dsh-macw-menu-left,100px)!important;
  height:28px!important;
  z-index:1100!important;
}

/* 4. Traffic lights — the only chrome drawn above the application. */
.dsh-macw-chrome{
  position:fixed;top:0;left:0;right:0;height:0;z-index:1200;pointer-events:none;
  -webkit-app-region:no-drag;
  font-family:var(--dsw-font-family,-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei UI",sans-serif);
  color:var(--dsw-alias-label-primary,#1f2328);
}
.dsh-macw-traffic{position:absolute;top:10px;left:12px;display:flex;align-items:center;gap:0;height:28px;pointer-events:auto;-webkit-app-region:no-drag}
/* Right placement sits in the stock 40px title band: DSH's own top-row
   controls are vertically centred at y=6..34, so match that instead of the
   left row's 10px offset. The stock right-sidebar column already starts below
   this band, so its open/close controls clear the lights at every width. */
.dsh-macw-chrome[data-side="right"] .dsh-macw-traffic{top:6px;left:auto;right:12px}
.dsh-macw-button{
  width:28px;height:28px;padding:0;margin:0;border:0;border-radius:50%;background:transparent;
  display:inline-flex;align-items:center;justify-content:center;flex:none;cursor:default;
  pointer-events:auto;-webkit-app-region:no-drag;outline:none;
}
.dsh-macw-button img{display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}
.dsh-macw-button[data-style="macos15"] img{width:15px;height:15px}
.dsh-macw-button[data-style="macos26"] img{width:14px;height:14px}
.dsh-macw-button[data-style="macos27"] img{width:17px;height:17px}
.dsh-macw-button:focus-visible{box-shadow:0 0 0 2px var(--dsw-alias-state-business-primary,#0a84ff)}
.dsh-macw-button:disabled{opacity:.45}

/* 5. Plugin settings page: Settings → 插件 → dsh-mac-window. */
.dsh-macw-settings{
  display:flex;flex-direction:column;gap:14px;box-sizing:border-box;width:100%;
  padding:16px 18px 18px;border-radius:12px;
  border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.24));
  background:var(--dsw-alias-bg-layer-1,var(--dsw-alias-bg-elevated,#f7f7f8));
  color:var(--dsw-alias-label-primary,#1f2328);
  font-family:var(--dsw-font-family,-apple-system,BlinkMacSystemFont,"Segoe UI","Microsoft YaHei UI",sans-serif);
  font-size:12px;line-height:1.5;user-select:none;
}
.dsh-macw-settings-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.dsh-macw-settings-title{font-size:14px;font-weight:650;line-height:20px}
.dsh-macw-settings-desc{margin-top:2px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary,#6b7280)}
.dsh-macw-version{flex:none;font-size:10px;font-weight:500;letter-spacing:.03em;color:var(--dsw-alias-label-secondary,#6b7280);border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.25));border-radius:999px;padding:1px 7px}
.dsh-macw-field{display:flex;flex-direction:column;gap:6px}
.dsh-macw-field-label{font-size:11px;font-weight:600;color:var(--dsw-alias-label-secondary,#6b7280)}
.dsh-macw-segment{display:flex;gap:3px;padding:3px;border-radius:9px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.dsh-macw-segment button{
  flex:1;height:32px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary,#6b7280);
  font:inherit;font-size:12px;font-weight:500;cursor:default;display:inline-flex;align-items:center;justify-content:center;gap:6px;
}
.dsh-macw-segment button:hover{color:var(--dsw-alias-label-primary,#1f2328)}
.dsh-macw-segment button[aria-pressed="true"]{background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1f2328);box-shadow:0 1px 3px rgba(0,0,0,.15);font-weight:600}
.dsh-macw-segment button:focus-visible,.dsh-macw-style:focus-visible,.dsh-macw-auth:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary,#0a84ff);outline-offset:-2px}
.dsh-macw-styles{display:flex;flex-direction:column;gap:5px}
.dsh-macw-style{
  display:grid;grid-template-columns:82px 1fr 16px;align-items:center;gap:8px;width:100%;box-sizing:border-box;
  padding:8px 9px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-primary,#1f2328);
  font:inherit;text-align:left;cursor:default;
}
.dsh-macw-style:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.dsh-macw-style[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));border-color:var(--dsw-alias-state-business-primary,#0a84ff)}
.dsh-macw-preview{display:flex;align-items:center;gap:5px;height:24px}
.dsh-macw-preview img{display:block;flex:none}
.dsh-macw-style-name{font-size:13px;font-weight:600;line-height:17px;white-space:nowrap}
.dsh-macw-style-sub{font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary,#6b7280);white-space:nowrap}
.dsh-macw-check{font-size:13px;font-weight:700;color:var(--dsw-alias-state-business-primary,#0a84ff);visibility:hidden;text-align:center}
.dsh-macw-style[aria-pressed="true"] .dsh-macw-check{visibility:visible}
.dsh-macw-note{margin-top:0;padding-top:11px;border-top:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary,#6b7280)}
.dsh-macw-note[data-tone="ok"]{color:var(--dsw-alias-state-success-primary,#15803d)}
.dsh-macw-note[data-tone="warn"]{color:var(--dsw-alias-state-warning-primary,#b45309)}
.dsh-macw-note[data-tone="error"]{color:var(--dsw-alias-state-danger-primary,#c24141)}
.dsh-macw-auth-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dsh-macw-auth{
  height:30px;padding:0 12px;border:0;border-radius:8px;cursor:default;
  background:var(--dsw-alias-state-business-primary,#0a84ff);color:#fff;font:inherit;font-size:12px;font-weight:600;
}
.dsh-macw-auth:hover{filter:brightness(1.06)}
.dsh-macw-auth:disabled{opacity:.5}
.dsh-macw-auth[data-variant="ghost"]{background:transparent;color:var(--dsw-alias-label-primary,#1f2328);border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3))}
.dsh-macw-auth-hint{font-size:11px;color:var(--dsw-alias-label-secondary,#6b7280)}
`

    function patchSummary(host) {
      const patch = host.patch
      const base = '拖动标题栏空白处可以移动窗口。设置会自动保存，并同时作用于左上角 / 右上角的三个按钮。'
      if (host.checked && host.supported === null) {
        return { tone: 'warn', text: '暂时无法连接宿主窗口服务；请完全重启 DSH 后再试。', canAuthorize: false, note: base }
      }
      if (host.checked && host.supported === false) {
        return { tone: 'error', text: `窗口操作暂不可用${host.reason ? `：${host.reason}` : ''}。关闭按钮仍可尝试使用应用自带通道。`, canAuthorize: false, note: base }
      }
      if (!patch) return { tone: 'normal', text: base, canAuthorize: false, note: base }
      if (patch.hidden === true) {
        return { tone: 'ok', text: 'Windows 原生标题栏按钮已隐藏；窗口由红黄绿三色按钮接管。', canAuthorize: false, note: base }
      }
      if (patch.status === 'disabled-by-env') {
        return { tone: 'warn', text: '已通过环境变量关闭应用归档补丁，Windows 原生标题栏按钮仍然存在。', canAuthorize: false, note: base }
      }
      if (patch.blocked === true) {
        return {
          tone: 'warn',
          text: '隐藏 Windows 原生标题栏按钮需要一次管理员授权：请用管理员 PowerShell 运行插件目录下的 tools/bundle-patch.mjs hide，然后完全退出并重新打开 DSH。',
          canAuthorize: false,
          note: base,
        }
      }
      if (patch.changed === true) {
        return {
          tone: 'warn',
          text: '已禁用 Windows 原生标题栏按钮，正在等待生效。请保存好当前工作，然后完全退出并重新打开 DSH。',
          canAuthorize: false,
          note: base,
        }
      }
      if (typeof patch.status === 'string' && (patch.status.includes('bundle-not-found') || patch.status.includes('no-entry') || patch.status.includes('not-found') || patch.status.startsWith('failed:'))) {
        return {
          tone: 'warn',
          text: '应用归档尚未成功处理，Windows 原生标题栏按钮可能仍然显示。可在管理员终端运行 tools/bundle-patch.mjs status 查看详情。',
          canAuthorize: false,
          note: base,
        }
      }
      return { tone: 'normal', text: base, canAuthorize: false, note: base }
    }

    function MacWindowChrome() {
      const settings = useSettings()
      const host = useHost()
      const [focused, setFocused] = useState(() => document.hasFocus())
      const [hovered, setHovered] = useState(null)
      const [pressed, setPressed] = useState(null)

      // Window focus state: unfocused controls use the grey icon variants.
      useEffect(() => {
        const onFocus = () => setFocused(true)
        const onBlur = () => {
          setFocused(false)
          setHovered(null)
          setPressed(null)
        }
        window.addEventListener('focus', onFocus)
        window.addEventListener('blur', onBlur)
        return () => {
          window.removeEventListener('focus', onFocus)
          window.removeEventListener('blur', onBlur)
        }
      }, [])

      // Initial host capability and archive-patch state.
      useEffect(() => { refreshHostState() }, [])

      const act = async (action) => {
        setPressed(action)
        // The UI calls the green light "maximize"; the host exposes the
        // toggle as "zoom" (maximized ↔ restored), matching Win32 IsZoomed.
        const command = action === 'maximize' ? 'zoom' : action
        const result = await windowCommand(command)
        setPressed(null)
        if (action === 'close') {
          if (result !== null && result.supported === true && result.applied !== false) return
          // The preload's own close path knows about the app's shutdown flow.
          try {
            const desktop = window.dshDesktop
            if (desktop !== undefined && desktop.keyboard !== undefined && typeof desktop.keyboard.closeWindow === 'function') {
              desktop.keyboard.closeWindow()
              return
            }
          } catch { /* bridge unavailable */ }
          try { window.close() } catch { /* nothing else to try */ }
          return
        }
        if (command === 'zoom') {
          if (result !== null && result.supported === true) {
            if (typeof result.zoomed === 'boolean') publishHost({ zoomed: result.zoomed })
            return
          }
          try {
            if (document.fullscreenElement) document.exitFullscreen()
            else document.documentElement.requestFullscreen()
          } catch { /* fullscreen refused */ }
        }
      }

      const actionKey = (action) => {
        if (pressed === action) return 'active'
        if (hovered === action) return 'hover'
        return 'normal'
      }

      const lights = ACTIONS.map((action) => {
        const label = action === 'maximize' ? (host.zoomed ? '还原' : '最大化') : ACTION_LABELS[action]
        const unavailable = host.supported === false && action !== 'close'
        const visual = actionKey(action)
        return h(
          'button',
          {
            key: action,
            type: 'button',
            className: 'dsh-macw-button',
            'data-action': action,
            'data-style': settings.style,
            'aria-label': label,
            title: unavailable ? `${label}（宿主窗口操作不可用）` : label,
            disabled: unavailable,
            onPointerEnter: () => setHovered(action),
            onPointerLeave: () => {
              setHovered((value) => value === action ? null : value)
              setPressed((value) => value === action ? null : value)
            },
            onPointerDown: (event) => { if (event.button === 0) setPressed(action) },
            onPointerUp: () => setPressed((value) => value === action ? null : value),
            onPointerCancel: () => setPressed((value) => value === action ? null : value),
            onClick: () => { if (!unavailable) act(action) },
          },
          h('img', {
            src: iconFor(settings.style, action, visual, focused),
            alt: `${settings.style} ${action} ${focused ? visual : 'unfocused'}`,
            width: STYLE_META.find((item) => item.id === settings.style).size,
            height: STYLE_META.find((item) => item.id === settings.style).size,
            draggable: false,
          }),
        )
      })

      return h(
        'div',
        { className: 'dsh-macw-chrome', 'data-side': settings.side },
        h('div', { className: 'dsh-macw-traffic', role: 'group', 'aria-label': '窗口控制' }, lights),
      )
    }

    /** Settings → 插件 → dsh-mac-window. Registered on the keyed bundle-config slot. */
    function BundleSettings(props) {
      const settings = useSettings()
      const host = useHost()
      const summary = patchSummary(host)

      useEffect(() => { refreshHostState() }, [])
      if (props && props.view === 'summary') return null

      const styleCards = STYLE_META.map((style) => h(
        'button',
        {
          key: style.id,
          type: 'button',
          className: 'dsh-macw-style',
          'data-style-option': style.id,
          'aria-pressed': settings.style === style.id,
          onClick: () => updateSettings({ style: style.id }),
        },
        h(
          'span',
          { className: 'dsh-macw-preview', 'aria-hidden': true },
          ACTIONS.map((action) => h('img', {
            key: action,
            src: iconFor(style.id, action, 'normal', true),
            alt: '',
            width: style.preview,
            height: style.preview,
            draggable: false,
          })),
        ),
        h(
          'span',
          null,
          h('span', { className: 'dsh-macw-style-name', style: { display: 'block' } }, style.label),
          h('span', { className: 'dsh-macw-style-sub', style: { display: 'block' } }, style.subtitle),
        ),
        h('span', { className: 'dsh-macw-check', 'aria-hidden': true }, '✓'),
      ))

      return h(
        'section',
        { className: 'dsh-macw-settings', 'aria-label': '窗口按钮设置', 'data-dsh-mac-window-settings': '' },
        h(
          'div',
          { className: 'dsh-macw-settings-head' },
          h(
            'div',
            null,
            h('div', { className: 'dsh-macw-settings-title' }, '窗口按钮'),
            h('div', { className: 'dsh-macw-settings-desc' }, '把红黄绿窗口按钮放到左上角或右上角，并选择图标风格。'),
          ),
          h('span', { className: 'dsh-macw-version' }, `v${VERSION}`),
        ),
        h(
          'div',
          { className: 'dsh-macw-field' },
          h('div', { className: 'dsh-macw-field-label' }, '按钮位置'),
          h(
            'div',
            { className: 'dsh-macw-segment', role: 'group', 'aria-label': '按钮位置' },
            h('button', { type: 'button', 'aria-pressed': settings.side === 'left', 'data-side-option': 'left', onClick: () => updateSettings({ side: 'left' }) }, '←  左上角'),
            h('button', { type: 'button', 'aria-pressed': settings.side === 'right', 'data-side-option': 'right', onClick: () => updateSettings({ side: 'right' }) }, '右上角  →'),
          ),
        ),
        h(
          'div',
          { className: 'dsh-macw-field' },
          h('div', { className: 'dsh-macw-field-label' }, '图标风格'),
          h('div', { className: 'dsh-macw-styles', role: 'group', 'aria-label': '图标风格' }, styleCards),
        ),
        h(
          'div',
          { className: 'dsh-macw-note', 'data-tone': summary.tone, role: 'status' },
          h('div', null, summary.text),
          summary.note !== summary.text ? h('div', { className: 'dsh-macw-auth-row' },
            h('span', { className: 'dsh-macw-auth-hint' }, summary.note),
          ) : null,
        ),
      )
    }

    const plugin = {
      inject: ['slots'],
      apply(ctx) {
        const desktop = typeof window.dshDesktop !== 'undefined' || document.documentElement.hasAttribute('data-windows-titlebar')
        if (!desktop) return
        try {
          const previous = window.__dshMacWindow
          if (previous !== undefined && typeof previous.dispose === 'function') previous.dispose()
        } catch { /* previous instance already gone */ }
        window.__dshMacWindow = { dispose: install(ctx) }
      },
    }

    function install(ctx) {
      const disposers = []
      const effect = (body, label) => {
        ctx.effect(() => {
          const returned = body()
          const cleanup = typeof returned === 'function' ? returned : () => {}
          const run = () => {
            try { cleanup() } catch { /* already disposed */ }
          }
          disposers.push(run)
          return run
        }, label)
      }

      // One lifecycle owns the plugin's own root attributes and the measured
      // menu edge. DSH's platform is never changed, so its stock layout,
      // theme tokens and light/dark paint stay intact in both placements.
      effect(() => {
        const style = document.createElement('style')
        style.setAttribute('data-dsh-mac-window', 'window')
        style.textContent = CSS
        document.head.appendChild(style)
        const root = document.documentElement
        const previous = {
          active: root.getAttribute('data-dsh-mac-window'),
          side: root.getAttribute('data-dsh-mac-window-side'),
          style: root.getAttribute('data-dsh-mac-window-style'),
        }
        let menuObserver = null
        let observedMenu = null
        let raf = 0
        let menu = null
        let disposed = false

        // Event-driven only: measure after the menu node or its shadow contents
        // actually change, then read its right edge once in a rAF. There is no
        // heartbeat, polling or ResizeObserver firing during layout transitions.
        const measureMenu = () => {
          raf = 0
          if (disposed) return
          const current = document.querySelector('body > [data-windows-menu]')
          if (current !== menu) {
            menu = current
            observedMenu = null
          }
          if (observedMenu !== menu) {
            if (menuObserver) menuObserver.disconnect()
            menuObserver = null
            observedMenu = menu
            if (menu && menu.shadowRoot) {
              menuObserver = new MutationObserver(schedule)
              menuObserver.observe(menu.shadowRoot, { childList: true, subtree: true, characterData: true })
            }
          }
          if (root.getAttribute('data-dsh-mac-window-side') !== 'left' || menu === null) {
            root.style.removeProperty('--dsh-macw-menu-right')
            return
          }
          const rect = menu.getBoundingClientRect()
          if (rect.width > 0 && rect.height > 0) {
            const right = `${Math.ceil(rect.right)}px`
            if (root.style.getPropertyValue('--dsh-macw-menu-right') !== right) {
              root.style.setProperty('--dsh-macw-menu-right', right)
            }
          } else {
            root.style.removeProperty('--dsh-macw-menu-right')
          }
        }
        function schedule() {
          if (disposed || raf) return
          raf = requestAnimationFrame(measureMenu)
        }
        const apply = (next) => {
          style.textContent = CSS
          root.setAttribute('data-dsh-mac-window', 'on')
          root.setAttribute('data-dsh-mac-window-side', next.side)
          root.setAttribute('data-dsh-mac-window-style', next.style)
          root.style.removeProperty('--dsh-macw-menu-right')
          schedule()
        }
        const bodyObserver = new MutationObserver(schedule)
        bodyObserver.observe(document.body, { childList: true })
        window.addEventListener('resize', schedule)
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule, () => {})
        const unsubscribe = subscribeSettings(apply)
        apply(getSettings())
        return () => {
          disposed = true
          unsubscribe()
          bodyObserver.disconnect()
          if (menuObserver) menuObserver.disconnect()
          cancelAnimationFrame(raf)
          window.removeEventListener('resize', schedule)
          root.style.removeProperty('--dsh-macw-menu-right')
          for (const [key, attr] of [
            ['active', 'data-dsh-mac-window'],
            ['side', 'data-dsh-mac-window-side'],
            ['style', 'data-dsh-mac-window-style'],
          ]) {
            if (previous[key] === null) root.removeAttribute(attr)
            else root.setAttribute(attr, previous[key])
          }
          style.remove()
        }
      }, 'dsh-mac-window: window')

      effect(
        () => ctx.slots.inject('shell.overlay', () =>
          ctx.slots.register({ name: 'shell.overlay', id: 'mac-window-controls', order: 10 }, () => h(MacWindowChrome, null)),
        ),
        'dsh-mac-window: window controls',
      )

      // No floating gear/popover on the titlebar: configuration lives on this
      // bundle's own page under Settings → 插件 → dsh-mac-window.
      effect(
        () => ctx.slots.inject('plugins.bundle.config', () =>
          ctx.slots.register({ name: 'plugins.bundle.config', key: PACKAGE_NAME }, (props) => h(BundleSettings, props || {})),
        ),
        'dsh-mac-window: bundle settings',
      )

      return () => {
        for (const run of disposers.splice(0)) run()
      }
    }

    return plugin
  },
})
