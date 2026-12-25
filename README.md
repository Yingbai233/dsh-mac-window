# dsh-mac-window

适用于 Windows 版 DeepSeek Harness（DSH NEXT）的 macOS 风格窗口控制插件。它将系统标题栏的窗口按钮替换为红、黄、绿三色交通灯，支持在左上角与右上角之间切换，并提供 macOS 15、macOS 26、macOS 27 三套图标。

当前版本：`1.1.9`  
许可证：[GPL-3.0-only](./LICENSE)

## 功能特性

- **macOS 风格窗口控制**：关闭、最小化、最大化/还原，包含默认、悬停、按下及失焦状态。
- **左右位置切换**：在插件设置中选择左上角或右上角，修改立即生效。
- **三套图标风格**：macOS 15 Sequoia、macOS 26 Tahoe、macOS 27 Aqua Glass，可在设置页实时预览并切换。

## 环境要求

- Windows 10/11 x64
- DSH NEXT 2.0.x（开发与验证基准：`2.0.29-next`，DSH `0.3.0-rc.3`）
- Node.js 22 或更高版本（仅构建和归档补丁 CLI 需要）

## 安装

> **安装完成后还差一步。** 从 GitHub 或本地安装只是把插件加入 DSH。要真正隐藏 Windows 自带的最小化、最大化和关闭按钮，还需要执行下节的[归档补丁](#隐藏-windows-原生标题栏按钮)并完全重启一次 DSH。

### 在 DSH 内安装（推荐）

1. 启动 DSH NEXT，点击侧栏的 **插件**。
2. 点击 **添加插件**，选择 **安装第三方插件**。
3. 在 **包名或地址** 中填入本仓库地址：

   ```text
   https://github.com/Yingbai233/dsh-mac-window
   ```

4. 点击 **安装**，等待安装完成后点击 **立即启用**。
5. 完全退出 DSH，按下一节以管理员身份执行一次归档补丁，然后重新启动 DSH。

插件页会显示安装进度和 pnpm 输出；如果安装失败，请保留错误信息再排查。启用后，插件配置位于 **插件 → dsh-mac-window**。

### 使用官方 CLI（可选）

已经安装 `dsh` 命令并把 `dsh`、`pnpm` 加入 `PATH` 时，可以从 GitHub 安装：

```powershell
dsh plugin --profile desktop add github:Yingbai233/dsh-mac-window -w
```

`desktop` 是 DSH NEXT 桌面的默认 profile，也是 pnpm workspace root，因此带上 `-w`。如果使用其他 profile，请替换 `--profile`。该命令会安装包并自动启用对应的 bundle；安装后完全退出 DSH，执行下节的归档补丁，再重新启动。

### 从本地源码安装（开发）

```powershell
git clone https://github.com/Yingbai233/dsh-mac-window.git
```

随后在 DSH 的 **添加插件** 中输入克隆目录的绝对路径（例如 `I:\dsh-mac-window`），或者使用官方 CLI：

```powershell
dsh plugin --profile desktop add I:\dsh-mac-window -w
```

修改 `src/client.js` 后运行 `npm run build`，已安装的开发目录会通过 HMR 更新客户端；宿主端 `lib/index.js` 的修改需要重载插件才会生效。旧的 `link:` 手工安装方式仍然兼容，但普通用户不需要编辑 profile。

## 隐藏 Windows 原生标题栏按钮

此步骤需要写入 DSH 安装目录，因此需要管理员权限。请先完全退出 DSH，再以管理员身份运行：

```powershell
node tools\bundle-patch.mjs hide "<DSH 安装目录>\resources\app.asar"
```

看到 `window-option=hidden appearance-channel=hidden`（首次执行其中一项为 `renamed`）表示成功。重新启动 DSH 后，原生最小化、最大化、关闭按钮不再创建。

> 原生标题栏按钮由 DSH 主进程启动时决定。首次安装插件后，即使客户端界面已热更新，也必须正常退出并重新启动一次 DSH，原生按钮才会完全隐藏。

说明：

- 补丁只对 `app.asar` 做四处等长替换，不改变归档大小、条目偏移或完整性信息：
  - `lib/main.js`：`titleBarOverlay` → `titleBarOverlaX`（仅主窗口选项，辅助窗口不受影响）
  - `lib/main.js`：`dsh-desktop:windows-appearance` → `dsh-desktop:windows-appearancZ`（将主进程外观监听器移到无人使用的通道，避免重载界面时触发 `setTitleBarOverlay` 异常）
  - `lib/main.js`：`ipcMain.on(IPC.windowsAppearance,` → `ipcMain.on('macw:appearance-off',`（直接改写注册订阅处的通道名，确保旧常量缓存不会再让回调执行）
  - `lib/preload-app.cjs`：`dsh-desktop:windows-appearance` → `dsh-desktop:windows-appearancX`
- 插件加载时会读取补丁状态；无写入权限时不会请求提权，而是在设置页提示手动执行。
- 从旧版本升级时，需重新以管理员身份执行一次 `hide` 命令补齐归档，然后完整退出并重新启动 DSH。仅在设置页切换插件不能更新已运行主进程中的监听器。
- 恢复原状：

  ```powershell
  node tools\bundle-patch.mjs restore "<DSH 安装目录>\resources\app.asar"
  ```

  恢复后请重启 DSH。卸载插件前建议先执行此命令。
- DSH 升级后若归档结构发生变化，可先运行 `node tools\bundle-patch.mjs status "<app.asar 路径>"` 检查状态。

## 使用方法

1. 启动 DSH，默认在左上角显示三颗交通灯。
2. 打开「设置 → 插件 → dsh-mac-window」。
3. 选择按钮位置：左上角或右上角。
4. 选择图标风格：macOS 15、macOS 26 或 macOS 27。
5. 设置保存在 `localStorage` 的 `dsh-mac-window:settings:v1` 中，重启后继续生效。

### 窗口操作

| 按钮 | 行为 |
| --- | --- |
| 红色 | 发送 `WM_SYSCOMMAND / SC_CLOSE`，与系统关闭按钮一致 |
| 黄色 | 发送 `WM_SYSCOMMAND / SC_MINIMIZE`，与系统最小化按钮一致 |
| 绿色 | 在最大化与还原之间切换 |

关闭与最小化经过系统命令入口，可兼容 MyDockFinder 等第三方窗口动画工具。

### 布局规则

**左上角模式**

```text
● ● ●   应用   编辑                 ↻
│   DeepSeek 标识                     [收起]
│                    新会话
```

- 顶部从左到右依次为交通灯、应用/编辑菜单、刷新按钮。
- 顶部 34px 空白区域支持系统级拖动窗口，按钮、菜单、标签页等可交互控件不参与拖动。
- 侧栏展开时，品牌行下移，侧栏开关位于同一行最右侧，刷新按钮在其正上方左右对齐；聊天区域与侧栏的交点为直角。
- 侧栏收起时，刷新按钮后只显示一组侧栏开关和新会话按钮。
- 收起完成后，聊天区域恢复 DSH 默认的左上圆角。

**右上角模式**

- 左侧菜单、刷新按钮、侧栏开关及侧栏布局全部沿用 DSH 默认位置。
- 交通灯使用 DSH 原有 40px 标题栏带并垂直居中。
- 右侧栏展开或收起时，其顶部控件不会与交通灯重叠。
- 沿用 DSH 自带的 40px 标题栏拖动区。

## 兼容性与实现说明

- 插件保留 DSH 的主题设置，不修改根元素的 `data-platform`，不覆盖页面背景、侧栏配色、聊天背景或圆角玻璃主题变量。
- 左上角模式下，侧栏开关与刷新按钮的过渡与 DSH 侧栏动画使用同一时长和缓动曲线。
- 菜单位置仅在菜单挂载、文本变化、窗口缩放或字体就绪时按需测量，使用 `requestAnimationFrame` 合并更新；不包含轮询、心跳或数据上报。
- 插件依赖以下 DSH 界面结构：`html[data-windows-titlebar]`、`[data-windows-menu]`、`[data-desktop-topbar-restart]`、侧栏类名后缀 `_frame` / `_sidebarCol` / `_root` / `_logoRow` / `_newSessionRow` / `_newSession`、`data-sidebar-toggle`，以及 `shell.overlay` 与 `plugins.bundle.config` 插槽。DSH 后续版本若调整这些结构，需要同步更新 `src/client.js`。
- 原生控件由 DSH 接管时，插件关闭或切换到右上角后，其注入的布局样式会被完整移除。

### 环境变量

| 变量 | 作用 |
| --- | --- |
| `DSH_MAC_WINDOW_ASAR` | 显式指定要检查或修补的 `app.asar` 路径 |
| `DSH_MAC_WINDOW_NO_BUNDLE_PATCH=1` | 禁止插件读取或写入应用归档 |
| `DSH_MAC_WINDOW_NO_ELEVATE=1` | 保留环境变量兼容；插件不会自动提权 |

## 项目结构

```text
dsh-mac-window
├─ package.json                 DSH bundle 清单
├─ cordis.patch.yml             Cordis bundle 声明
├─ lib/
│  ├─ index.js                  宿主插件：窗口操作、路由、归档状态
│  ├─ bundle-patch.mjs          等长可逆归档补丁
│  └─ client.js                 渲染端构建产物（内联图标）
├─ src/client.js                渲染端源码：按钮、设置页、布局样式
├─ tools/
│  ├─ build-client.mjs          图标内联构建脚本
│  ├─ bundle-patch.mjs          归档补丁 CLI
│  └─ verify-static.mjs         静态一致性检查
├─ assets/                      三套交通灯 SVG 与插件图标
├─ vendor/                      上游原始素材与许可
├─ LICENSE                      GPL-3.0 全文
└─ THIRD_PARTY_NOTICES.md       第三方声明
```

## 开发

```powershell
# 修改 src/client.js 或 assets/ 后重新生成 lib/client.js
npm run build

# 运行静态检查
node tools/verify-static.mjs

# 查看应用归档补丁状态
npm run window-patch -- status "<DSH 安装目录>\resources\app.asar"
```

- 宿主端：`lib/index.js`，Node ESM。
- 渲染端：`src/client.js`，使用 React `createElement`，无 JSX 编译步骤。
- 图标：由 `tools/build-client.mjs` 读取 `assets/` 并内联为 data URL。
- 应用归档补丁：`lib/bundle-patch.mjs`，仅使用 Node.js 内置模块。

## 图标与许可

本项目的自有代码按 **GPL-3.0-only** 发布。交通灯图标来自以下社区项目：

| 风格 | 来源 | 版本 | 许可 |
| --- | --- | --- | --- |
| macOS 15 Sequoia | [aw3r1se/macOS-traffic-lights](https://github.com/aw3r1se/macOS-traffic-lights) | v1.1.0 | MIT |
| macOS 26 Tahoe | [aw3r1se/macOS-traffic-lights](https://github.com/aw3r1se/macOS-traffic-lights) | v2.0.0 | MIT |
| macOS 27 Aqua Glass | [elblasy33/macOS-GoldenGate-KDE](https://github.com/elblasy33/macOS-GoldenGate-KDE) | main | GPL-3.0 |

macOS 27 图标由上游 Aurorae SVG 精灵表中的状态格提取为独立 SVG，保留原始渐变与滤镜定义。上游原始文件及许可保存在 `vendor/`，完整声明见 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)。

Apple、macOS、Aqua 等名称和商标归 Apple Inc. 所有。本项目为独立社区插件，与 Apple Inc. 或 DeepSeek 无隶属、赞助或背书关系。图标来自上述社区仓库，不来自 Apple 系统二进制。
