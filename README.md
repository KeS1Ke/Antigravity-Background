<div align="center">

<img src="assets/logo.png" alt="Antigravity Background Logo" width="84" height="84" />

# Antigravity Background

**Windows 版 Antigravity 全窗壁纸与磨砂表面定制插件**

[![Version](https://img.shields.io/badge/version-0.3.14-5b8def?style=flat-square)](plugin.json)
[![Platform](https://img.shields.io/badge/platform-Windows-0078d4?style=flat-square)](#安装与入口)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A5%2022-3c873a?style=flat-square)](#安装与入口)
[![Runtime](https://img.shields.io/badge/runtime-Sidecar%20%2B%20CDP-7b61ff?style=flat-square)](docs/adr/0001-live-preview.md)
[![License](https://img.shields.io/badge/license-MIT-2ea44f?style=flat-square)](LICENSE)

**简体中文** · [English](README.en.md)

[效果展示](#效果展示) · [核心功能](#核心功能) · [安装与入口](#安装与入口) · [持久化机制](#跨重启持久化与自修复) · [交互兼容](#原生交互与兼容修复) · [仓库结构](#仓库结构)

</div>

---

**Antigravity Background**（插件名 `antigravity-ui`）通过 Antigravity 官方 Sidecar 扩展机制在右侧辅助面板提供实时可视化设置界面：统一采用**上方常驻预览 + 下方 4 项顶层分类（壁纸 / 侧栏 / 会话浮层 / 个性化）与子区设置面板**的清晰排版，支持预览区双向高亮与点击跳转、自定义整窗壁纸、四种布局模式、交互式 1:1 拖拽预览、**左侧边栏 / 右侧面板 / Overview 与菜单**透明与毛玻璃定制、**会话窗口（输入框 + 对话框 + 侧边跳转与悬停预览框） / 左侧栏选中会话**独立或同步的原版双层立体分层级感与镂空外圈配色，以及单色自定义图标、深浅主题自适应、全链路性能优化与双保险跨重启持久化。

## 效果展示

### 主窗口全窗壁纸、单色图标与磨砂界面效果

> 壁纸固定铺满整个窗口并覆盖顶部栏与左侧栏，同时保持自定义单色应用图标、左侧圆点进度条、分栏拖拽手柄、独立 Overview 面板、第三方右侧栏插件面板与右侧 `v0.3.12` 四分类设置页完整清晰可交互。

![主窗口全窗壁纸与右侧实时设置面板](docs/images/workspace-showcase.png)

### 统一顶部预览 + 4 顶层分类设置页与 1:1 拖拽弹窗

<table>
  <tr>
    <td align="center" width="33.3%">
      <img src="docs/images/settings-panel-dark.png" alt="深色主题设置面板（会话浮层同步态）" width="100%" />
      <br />
      <sub><b>深色主题 · 会话浮层（同步态）</b><br />统一上方常驻 1:1 预览 + 4 项顶层分类，支持双向高亮跳转；开启同步时「左侧栏选中会话」折叠为一行紧凑提示条</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="docs/images/settings-panel-light.png" alt="浅色主题设置面板（独立配色展开态）" width="100%" />
      <br />
      <sub><b>浅色主题 · 会话浮层（独立配色）</b><br />点击「独立调整」即可展开「左侧栏选中会话」独立配置外圈/内部颜色与模糊，与「Overview 与菜单」互不串扰</sub>
    </td>
    <td align="center" width="33.3%">
      <img src="docs/images/settings-panel-personalize.png" alt="个性化分类（单色自定义图标与主题）" width="100%" />
      <br />
      <sub><b>个性化 · 单色图标与主题</b><br />上传图片自动去底转单色透明 Mask 并随深浅主题自适应，支持双图标一键同步、尺寸/水印不透明度与渐隐控制</sub>
    </td>
  </tr>
  <tr>
    <td align="center" colspan="3">
      <img src="docs/images/drag-preview-modal.png" alt="背景拖拽调整弹窗" width="84%" />
      <br />
      <sub><b>「拖拽调整」1:1 交互预览弹窗</b> · 同步宿主窗口比例与分栏宽度，支持鼠标拖拽定位、键盘方向键微调、滚轮缩放与界面遮罩切换</sub>
    </td>
  </tr>
</table>

---

## 核心功能

| 模块 | 功能说明 | 可调范围 / 默认行为 |
| --- | --- | --- |
| **4 顶层分类与预览双向联动** | 上方常驻实时窗口预览（标题栏提供快捷「拖拽调整」入口），下方按 **壁纸 / 侧栏 / 会话浮层 / 个性化** 4 项均分短标签切换；悬停或聚焦表面子区自动高亮预览对应区域，点击预览区块直达对应分类与设置组 | 窄侧栏零溢出均分排布（极窄屏保留横向滚动兜底），嵌入式侧边栏下同步跟随右侧面板透明度 |
| **壁纸与布局** | 支持本地 **PNG / JPG / WebP**，最长边自动压缩至 `2560px` 并保留透明通道；支持 **填充 / 拉伸 / 适应 / 平铺** 四种模式 | 填充 · 拉伸 · 适应（默认） · 平铺 |
| **精细参数调节** | 水平位置（`0–100%`）、垂直位置（`0–100%`）、缩放（`20–220%`）、模糊（`0–30 px`）、不透明度（`0–100%`）、亮度（`30–140%`）、左侧渐隐（`0–95%`） | 全模式基于容器查询（`cqw` / `cqh`）按窗口等比自适应，切屏、变分辨率/DPI 及全屏↔窗口化均保持位置与比例一致；修改即刻实时预览 |
| **弹窗拖拽预览** | 常驻「图片预览」按真实 Antigravity 窗口宽高比与分栏比例等比渲染（点击区域可跳转对应设置，不误触发拖拽）；点击预览栏或「位置与构图」中的「拖拽调整」弹出交互画布，支持自由拖拽与滚轮缩放 | 非平铺模式缩放实效下限 `100%`，位移按可移动余量贴边限位，防止露出未覆盖留白 |
| **左侧边栏表面** | 独立控制「显示底色」、底色不透明度（`0–100%`）与背景模糊（`0–30 px`） | 单层平滑覆盖左侧栏，透明化内部吸顶 `.bg-sidebar` 色块与悬停渐变，消除顶部内阴影接缝 |
| **右侧面板表面** | 独立控制「显示底色」、底色不透明度（`0–100%`）与背景模糊（`0–30 px`） | 单层覆盖标签栏下方 `[data-side-panel-body]`（兼容 `[data-has-browser-hole]`），并通过底层跨源 OOPIF 适配同步支持右侧栏内的第三方 Sidecar UI 与 MCP App 插件面板 |
| **会话窗口 / 左侧栏选中会话** | 归入「会话浮层」同屏呈现，控制「原版分层级感」「显示底色」、外圈/内部 hex 颜色、不透明度与模糊；开启「同时应用于左侧栏选中会话」（默认开启）时选中会话折叠为一行紧凑状态条，点击「独立调整」展开并支持一键「同步至会话窗口」 | 分层模式下外圈颜色通过镂空环带仅着色最外层 `3–4px` 薄边与 `1px` 描边（不穿透内部卡片），可独立微调或一键同步 |
| **Overview 面板** | 独立扁平控制卡：支持「显示底色」、外圈/内部 hex 颜色、底色不透明度与背景模糊 | 独立覆盖 4 类 Overview 面板宿主、左上角应用菜单及右上角三点更多操作下拉菜单（含二/三级及以上子菜单，首帧即呈完整毛玻璃无透明延迟），从不与输入框/对话框同步 |
| **图标自定义与图标库** | 左上角标题栏与欢迎页中央单色图标上传、一键同步、恢复默认，以及中央图标隐藏、尺寸、水印不透明度、底部渐隐开关与 `data/icons/` 已存图标库（升级不覆盖，支持直接放图刷新选用或删除） | 自动去底转单色透明 Mask；左上角图标采用 `48px` 紧阈值实色编码并固定 100% `var(--foreground)` 前景亮度（不可调透明），中央图标保留原生渐隐水印质感 |
| **主题与多窗口同步** | 设置页支持「跟随应用 / 深色 / 浅色」并随配置保存；多窗口实时发现、同源多标签页 `BroadcastChannel` 联动、磁盘 `settings.json` 外部变更重载 | 实时预览保留于内存草稿；点击「保存设置」落盘，点击「还原」放弃未保存草稿 |
| **冷启动与轻量运行** | 零 `undici` 纯 `node:http` 环回 Keep-Alive CDP 客户端、8 槽共享 LRU 图片/图标校验与摘要缓存、`compactResponse` 响应与三媒体 hash 省略、宿主稳态轻量续租（`FAST_TOUCH_PREFIX`）、拖动非右侧栏参数跳过插件 OOPIF 冗余评估、前端渲染脏检查缓存与异步 `toBlob` 上传 | 严格仅优化本插件自身，零宿主侵入、不干扰其他插件加载；冷启动预加载 `0×0` 面板零滑块构建与零网络请求，稳态低内存与低 CPU 驻留 |
| **在线检查与一键更新** | 顶部标题栏显示当前版本号、GitHub 仓库图标与 **「检查更新」** 按钮；仅按 GitHub Release 语义化版本号推送更新（优先 ZIP + SHA-256 校验，无 ZIP 时回退 Release Tag 源码包，API 限流自动走 Release 公开页面降级），不推送同版本 `main` 分支普通 git 提交 | 安装失败时尝试回滚，回滚失败时保留备份和事务日志以便启动时恢复。更新完成后可一键热重载插件，打开面板时不主动发起联网请求 |

新版更新器可回收已退出进程留下的目录锁。若面板提示旧版更新锁仍存在，请先退出持有该锁的 Antigravity 客户端。若确认旧进程均已退出且锁文件仍在，可移除 `.gemini/config/plugins/.antigravity-ui-update.lock` 这个旧版锁文件，再启动插件恢复。

---

## 安装与入口

### 环境要求

- **系统**：Windows
- **运行时**：[Node.js](https://nodejs.org/) **22.2** 或更高版本
- **宿主**：已安装桌面版 Antigravity

### 一键安装 / 卸载 / 状态检查

1. 完全退出 Antigravity（确认系统托盘图标已退出）。
2. 双击运行根目录下的 [`Antigravity-UI.cmd`](Antigravity-UI.cmd)，按提示选择：
   - `1`：安装 / 更新插件（含双保险持久化配置）
   - `2`：卸载插件（自动还原 `app.asar` 与快捷方式参数，保留图片设置与恢复备份）
   - `3`：查看安装与持久化状态

使用自定义 Antigravity 安装目录或需要命令行自动化时，可直接调用 [`manage.cjs`](manage.cjs)：

```powershell
# 安装或更新（可选指定安装目录）
node manage.cjs install
node manage.cjs install "D:\Antigravity"

# 查看插件、app.asar 自启开关、快捷方式与当前调试端口状态
node manage.cjs status

# 卸载并无损恢复宿主原始状态
node manage.cjs uninstall
```

### 在 Antigravity 中打开

- 安装位置：`~/.gemini/config/plugins/antigravity-ui`
- 安装器会在 `~/.gemini/config/config.json` 中自动启用 `plugins.antigravity-ui` 与 `sidecars["antigravity-ui/panel"]`，同时保留其他已有配置并自动备份原配置。
- 重启 Antigravity 后：
  - 可在 **「Customizations → Installed」** 查看 **Antigravity Background**。
  - 在会话右侧打开辅助侧边栏，通过 **「Extensions → Antigravity Background」** 进入背景设置页。

---

## 跨重启持久化与自修复

Antigravity 桌面端仅在开启本地环回调试端口（`--remote-debugging-port=0 --remote-debugging-address=127.0.0.1`）时才会生成 `DevToolsActivePort` 供 Sidecar 自动连接注入背景；若通过无参数快捷方式、协议链接或应用自重启打开，宿主会主动清理该文件导致背景无法自动附加。

为此插件内置了可逆的双保险持久化机制（[`plugin/persistence.cjs`](plugin/persistence.cjs)）：

1. **快捷方式参数托管**：安装时自动扫描桌面、OneDrive 桌面、开始菜单及任务栏固定栏中的 Antigravity 快捷方式（含透传参数的 `AntigravityLauncher.exe` 快捷方式），幂等补齐 `--remote-debugging-port=0 --remote-debugging-address=127.0.0.1`，并在 `~/.gemini/config/antigravity-ui.shortcuts.bak.json` 备份原始参数。
2. **`app.asar` 极简自启开关**：在退出 Antigravity 执行安装时，向 `resources/app.asar` 的 `dist/main.js` 模块入口注入仅限本机 `127.0.0.1` 的 `app.commandLine.appendSwitch` 启动开关及 `dist/antigravity-ui/persist.json` 标记，同时生成带 SHA-256 校验的 `app.asar.antigravity-ui.persist.<sha256>.bak` 备份；即使从裸程序或 `antigravity://` 协议拉起也可持久生效。卸载时按哈希校验无损还原原版 `app.asar` 与所有快捷方式。
3. **缺口期友好提示与一键修复**：当检测到宿主未开启调试端口（`MISSING_DEVTOOLS_PORT`）或客户端版本更新覆盖了 `app.asar` 时，侧栏底栏会自动显示中文引导提示与 **「修复快捷方式」** 按钮（`POST /api/repair-shortcuts`）；更新客户端后再次执行 `Antigravity-UI.cmd` 选 `1` 即可恢复全路径持久化。
4. **旧版补丁自动迁移**：安装器自动识别早期版本（`dist/antigravity-ui/original.json`）补丁，校验原始资源备份并清理迁移，首次运行自动读取旧版 `antigravity-ui-wallpaper.json` 配置。

---

## 原生交互与兼容修复

针对全窗壁纸层（`z-index: 1000`）与半透明内容区抬升后可能带来的原生界面兼容问题，渲染器（`version = 18 / revision = 44`）持续做了系统性适配：

- **左侧栏吸顶分组头与底部吸底架滚动裁剪防重叠**：透明化嵌套 `.bg-sidebar` 保持壁纸连续透出后，为 `[data-testid="conversation-list-sidebar"]`（虚拟列表）及左侧栏内 `.sticky.bg-sidebar` 容器建立基于 `computeSidebarItemClip` 的增量 `clip-path` 裁剪——仅对实际越过吸顶分组头（如 `Projects`）下沿或 `[data-testid="bottom-sticky-shelves"]` 上沿的条目精确裁切重叠区域（保留非重叠条目无 `clip-path` 以免建立 Backdrop Root 影响选中行毛玻璃，并在更高 `z-index` 的后续分组头顶出当前吸顶头时平滑裁切旧吸顶头底部），兼顾壁纸全透、视觉与点击命中防重叠，并在卸载或停用时完整还原。

- **左上角应用菜单与右上角更多操作菜单（含二/三级及以上子菜单）统一归入 Overview 面板与首帧即时模糊**：自动追踪 `[data-testid="app-logo-menu-trigger"]`（`File`、`Zoom` 等）与 `[data-testid="titlebar-more-actions"]`（`Split`、`Copy`、`Fork`、`Plugins` 等）展开的 Base UI 下拉菜单及任意深度的嵌套/`aria-labelledby`/`aria-controls` 级联子菜单，通过 `data-ag-ui-overview-surface="true"` 的 `::before` 伪元素承载底色与毛玻璃（避免父菜单建立 CSS Filter Effects L2 Backdrop Root 阻断嵌套子菜单模糊），并禁用 Overview、各级菜单与会话悬停弹窗的 `[data-starting-style]` 入场透明过渡（消除打开后 0.15–0.4s 才变模糊的延迟跳变），卸载或停用时完整还原。

- **会话切换与加载零回流优化**：彻底移除悬停弹窗样式中的无界 `:has()`（改用 `syncOverviewMenus` O(1) 定向属性打标 `data-ag-ui-conversation-popup[-host]`）并移除 `blur === 0 && brightness === 100` 时的空 `filter` 通道；`trackObserver` 隔离纯浮动滚动条增删避免误触发菜单同步与全量扫描；稳态心跳改走轻量续租 `FAST_TOUCH_PREFIX` 与 `ResizeObserver` 驱动布局测量、主题缓存（`3500ms` 稳态兜底 + 主题变更 0ms 响应）与无回流槽位签名缓存；内置浏览器孔洞模式过滤无关对话滚动/过渡；跨源插件 OOPIF 增加非主题 `html[style]` 签名守卫与隐藏态增量扫描暂停。

- **浏览器孔洞壁纸挖空与 Shadow DOM 顶层浮层兼容**：当内置浏览器（`[data-browser-hole="true"]`）处于激活态时，自动以 `clip-path: path(evenodd, ...)` 从 `#antigravity-ui-background` 挖空可见浏览器孔洞（防止浏览器降层至 `zOrder = 0` 时壁纸覆盖网页），同时将第三方插件开放 Shadow DOM 内的打开态 Top-Layer 弹窗/浮层（如 Antigrative Dashboard 的 `#usage-dashboard`、`#plugin-update-dialog` 与 `.card`）映射为不可见、点击穿透的 Light-DOM 代理节点，触发宿主原生浏览器自动降层，避免内置浏览器切掉弹窗内容。

- **左侧栏会话标题与悬停快捷按钮防重叠**：透明化 `.agy-row-actions::before` 后，在左侧栏会话行悬停、键盘聚焦或菜单展开（`aria-expanded="true"`）且存在快捷按钮时，将 `.agy-row-actions` 切为流内定位并隐藏被取代的 `.agy-row-status`，使左侧 `truncate` 标题按按钮实际宽度自动省略截断（零重叠、零行高抖动且保持全透明壁纸透出）。

- **右侧栏第三方插件面板底层兼容**：通过 CDP 自动发现并校验宿主右侧栏内挂载的跨源插件 OOPIF（涵盖 `plugin://` Sidecar UI 插件与 `mcp-app-frame-slot` MCP App 面板，自动排除插件自身、显式声明 `data-ag-ui-panel-native="true"` 的自适配插件、全页视图与对话流内联 iframe），透明化宿主插槽与插件画布、自动分级柔化吸顶工具条（清除超大 `100vmax` 不透明遮罩阴影）与中性卡片容器、保护按钮/弹窗/饱和高亮元素并自动对齐宿主与插件的 `color-scheme` 防止不透明画布回退；随右侧栏开关、不透明度与模糊实时联动，并在 `100%` 不透明或停用插件时无损还原。

- **镂空外圈薄环与会话窗口 / 选中会话同步归类**：将输入框（`.surface-composer`）、用户对话框气泡（`.agy-user-bubble-frame`）、侧边跳转预览框与左侧栏会话悬停弹窗统一归入 **「会话窗口」**（`composer*`，兼容历史 `bubble*` 字段），并与左侧栏选中会话（`.agy-sidebar-row[data-selected="true"]`，`selectedRow*`）通过 `syncDialogSurfaces`（默认 `true`）控制可选联动；开启「原版分层级感」时，通过 `mask-composite: exclude` 镂空伪元素仅着色最外层 `3–4px` 薄环带与 `1px` 描边（中心完全镂空不铺在内部卡片下方，消除半透明双重叠加与整框透色问题），并保持选中会话虚拟列表宿主 `[data-sidebar-row-id]` `z-index: 2`（低于 `z-index: 10` 吸顶分组头）且不改变行高与点击命中。

- **顶栏菜单、会话头、右侧标签条与新会话欢迎区层级还原**：将左上角菜单项（`[data-testid="title-menu-bar"] [data-testid="title-menu-bar-item"]`）、主区会话头内容（`[data-main-content-header]:not([data-has-browser-hole="true"]) > *`）、右侧栏标签条内容（`[data-side-panel-strip]:not([data-has-browser-hole="true"]) > *`）与新会话首页容器（`.agy-sheet .agy-home`）抬升至 `z-index: 1001`，同时保持顶栏、标签条与项包装外层 `z-index: auto`（既不遮挡顶栏壁纸与浏览器孔洞画布，也不截断 `z-[8000]` 下拉菜单），避免高不透明度或低渐隐壁纸遮盖左上角文字、右侧标签与新会话居中欢迎文字。

- **对话区与原生控件层级还原**：恢复左侧对话圆点进度条（`conversation-navigator`）点击跳转、主滚动条与回到底部按钮、`Ctrl+F` 查找栏、选中浮窗/批注弹框、底部终端上边缘拖拽调整高度、分栏拖拽手柄（`[data-split-sash]` / `[data-testid="tiling-splitter"]`）及侧栏收起 Peek 热区/窄窗抽屉交互。
- **工作状态框浮动滚动条视口裁剪**：为宿主全局挂载到 `document.body` 的浮动滚动条（`body > [data-overlay-scrollbar-track]`）建立几何反查与祖先裁剪链，通过 `clip-path: inset(...)` 限制其严格在 `[data-testid="autoscroll-viewport"]` 等容器视口内渲染与响应点击，杜绝长工作流状态框滚出会话区域时遮挡顶部标题栏、会话头或底部输入框。
- **标题栏与原生浏览器视图隔离**：通过 `MutationObserver` 与主题签名过滤保护透明 `titleBarOverlay`，同步标准化 `color(srgb ...)` 色彩格式；在侧栏切换至原生 `[data-browser-hole]` 标签页时解除主区 `clip-path` 陷阱、恢复停靠左侧栏底层 `--shell-canvas` 画布色（消除顶栏下方暗色断层），并保持浏览器孔洞全透明无模糊遮挡。
- **跨屏不同分辨率与全屏/窗口化一致渲染**：为 `#antigravity-ui-background` 与预览 `.sample-window` 启用 `container-type: size`，所有布局模式（其中 `tile` 自由缩放采用宽高面积均衡 `(50cqw + 50cqh × r) × scale`，在全屏切 1:1/半屏窗口化时不骤缩）与壁纸模糊半径统一基于容器单位（`cqw`/`cqh`）和真实自然宽高比 `--ag-ui-image-aspect` 纯 CSS 实时计算，移除 `transform: scale()` 以避免放大时偏移左侧渐隐遮罩或倍增模糊，并在宿主 `resize` / DPI 变化时即时刷新窗口布局比例。

---

## 常见问题

<details>
<summary><b>1. 重启 Antigravity 后提示“未检测到本地调试端口”怎么办？</b></summary>

1. 先在设置页底栏点击 **「修复快捷方式」**，随后完全退出 Antigravity 并通过桌面或开始菜单快捷方式重新打开。
2. 如希望无论任何启动方式（包括协议拉起或裸程序启动）都能自动生效，请在退出 Antigravity 后运行一次 `Antigravity-UI.cmd` 选择 `1` 重新写入 `app.asar` 自启开关（客户端版本更新覆盖 `app.asar` 后需重跑一次）。

</details>

<details>
<summary><b>2. 没有立即看到“实时预览”或修改没保存到下次打开？</b></summary>

- 拖动滑块、切换开关和颜色属于**实时预览**（保存在 Sidecar 运行时内存中，刷新侧栏不会丢失）。
- 只有点击右下角 **「保存设置」** 后才会写入本地配置文件长期保留；点击 **「还原」** 可放弃未保存调整并恢复上次保存的配置。

</details>

<details>
<summary><b>3. 为什么非“平铺”模式下缩放最小只能到 100%？</b></summary>

为避免壁纸缩小后四周露出原生深/浅纯色边界，非 `tile` 模式启用了全铺边界保护（缩放下限 `100%` 并在「拖拽调整」弹窗拖拽时按实际余量贴边钳制）；若希望缩小壁纸并按壁纸背景边界颜色向四周拓展，可切换布局为 **「平铺」**（支持 `20%–220%`，且不再拼接重复原图）。

</details>

<details>
<summary><b>4. 如何运行内置回归测试？</b></summary>

项目提供无头 Chrome + 隔离 Sidecar 的完整端到端回归测试套件（覆盖表面渲染、拖拽边界保护、多窗/多面板同步、原生控件点击命中、浮动滚动条视口裁剪、`app.asar`/快捷方式持久化、GitHub 在线更新安全归档与回滚校验，以及文档与源码同步校验）：

```powershell
node tests/background-rendering.mjs
node tests/updater.mjs
node tests/docs-sync.mjs
```

</details>

---

## 仓库结构

```text
antigravity-UI/
├── Antigravity-UI.cmd              # Windows 交互式安装 / 卸载 / 状态入口
├── manage.cjs                      # CLI 安装管理与旧版补丁迁移
├── plugin.json                     # Antigravity 插件清单
├── LICENSE                         # MIT 开源协议
├── README.md                       # 简体中文说明
├── README.en.md                    # English documentation
├── AGENTS.md                       # 维护者与 Agent 路由指南
├── ARCHITECTURE.md                 # 当前态架构、状态机与接口索引
├── GLOSSARY.md                     # 核心术语说明
├── assets/
│   └── logo.png                    # 插件图标
├── plugin/
│   ├── appearance.cjs              # 配置归一化、表面/图标默认参数、单色掩膜转换与壁纸样式生成
│   └── persistence.cjs             # app.asar 自启开关与快捷方式备份/修复共享模块
├── sidecars/panel/
│   ├── sidecar.json                # Sidecar 注册配置（右侧扩展面板）
│   ├── main.mjs                    # Sidecar HTTP 服务与设置/更新/快捷方式修复 API
│   ├── runtime.mjs                 # CDP 窗口发现、连接复用与健康状态检测
│   ├── renderer.mjs                # 宿主窗口壁纸注入、层级适配与浮动滚动条裁剪
│   ├── store.mjs                   # 原子写入与 mtime 外部变更重载存储
│   ├── updater.mjs                 # GitHub Release 版本号更新检查、SHA-256 校验与热重载
│   ├── archive.mjs                 # 安全的 ZIP / TAR.GZ 解压与运行时清单校验
│   ├── sdk.mjs                     # Sidecar SDK 加载器
│   ├── index.html                  # 顶部预览 + 4 顶层分类设置页、拖拽预览弹窗与插件更新弹窗 DOM
│   ├── styles.css                  # 设置页深浅主题与嵌入式样式
│   └── app.js                      # 实时预览、BroadcastChannel 同步与更新/交互控制
├── docs/
│   ├── adr/0001-live-preview.md    # 架构决策与演进记录（§1 – §30）
│   └── images/                     # README 展示截图
└── tests/
    ├── background-rendering.mjs    # 隔离环境渲染、交互与持久化回归测试
    ├── updater.mjs                 # 更新器归档安全、代理与端到端回归测试
    └── docs-sync.mjs               # 文档与源码清单/接口/链接双向同步校验
```

---

## 设计文档

- 当前架构、状态机与接口索引：[ARCHITECTURE.md](ARCHITECTURE.md)
- 维护约定与验证回路：[AGENTS.md](AGENTS.md)
- 架构演进与技术细节记录：[docs/adr/0001-live-preview.md](docs/adr/0001-live-preview.md)
- 术语定义：[GLOSSARY.md](GLOSSARY.md)

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。
