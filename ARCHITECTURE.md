# Antigravity Background 架构与实现说明

本文档聚焦 **模块边界、数据流、状态机、接口索引与关键设计取舍**，不重复抄录源码中的配置字段默认值、校验范围或逐版 DOM 修复明细（配置字段以 [plugin/appearance.cjs](plugin/appearance.cjs) 为单一事实来源，历史演进细节见 [docs/adr/0001-live-preview.md](docs/adr/0001-live-preview.md)）。

## 1. 系统架构与数据流

```mermaid
flowchart LR
    CLI["Antigravity-UI.cmd / manage.cjs"] -->|"安装/卸载与旧补丁迁移"| Persist["plugin/persistence.cjs"]
    Persist -->|"注入 127.0.0.1 启动参数"| HostApp["app.asar 与快捷方式"]
    Panel["sidecars/panel/app.js (设置面板)"] <-->|"HTTP /api/*"| Main["sidecars/panel/main.mjs"]
    Panel <-->|"BroadcastChannel antigravity-ui-panel-sync"| PanelSync["同源多标签页同步"]
    Main -->|"读写与 mtime 重载"| Store["sidecars/panel/store.mjs"]
    Main -->|"提取加载 SidecarApp"| Sdk["sidecars/panel/sdk.mjs"]
    Main -->|"驱动渲染同步"| Runtime["sidecars/panel/runtime.mjs"]
    Main -->|"按需懒加载检查与更新"| Updater["sidecars/panel/updater.mjs"]
    Updater -->|"校验与安全解包"| Archive["sidecars/panel/archive.mjs"]
    Runtime -->|"读取 DevToolsActivePort 与 127.0.0.1 CDP"| HostWin["Antigravity 宿主窗口"]
    Runtime -->|"toString 注入、FAST_EVAL_PREFIX 与 FAST_TOUCH_PREFIX"| Renderer["sidecars/panel/renderer.mjs"]
    Renderer -->|"CSS 图层与表面样式"| HostWin
```

## 2. 模块职责边界

| 模块 | 职责与核心约束 |
| :--- | :--- |
| [Antigravity-UI.cmd](Antigravity-UI.cmd)、[manage.cjs](manage.cjs) | Windows 交互入口与 CLI 管理器（`install` / `uninstall` / `status`）。通过 `safeDirectory` 校验安装目标必须为真实目录（禁止 symlink/junction），维护 `config.json` 启停状态与 `antigravity-ui.install.json` 安装目录记录，并自动迁移旧版 `dist/antigravity-ui/original.json` 补丁。 |
| [plugin/appearance.cjs](plugin/appearance.cjs) | 前后端共用的配置单一事实来源：定义配置归一化 `normalize()`、表面样式提取 `surfaceConfig()`、图标配置提取 `brandingConfig()`、壁纸 CSS 生成 `wallpaperStyle()` 及边缘取色 `extractBorderColor()` / `extractCanvasBorderColor()`，并以 壁纸与图标分开的 LRU 缓存壁纸与两张图标的 `DATA_IMAGE_RE` 校验结果。 |
| [plugin/persistence.cjs](plugin/persistence.cjs) | 跨重启双保险持久化共享模块：在 `resources/app.asar` 的 `dist/main.js` 注入仅限 `127.0.0.1` 的 `app.commandLine.appendSwitch` 并生成 SHA-256 备份；扫描桌面、OneDrive、开始菜单与任务栏快捷方式补齐调试参数并备份原始参数；提供 `replaceAtomic` Windows 重试。 |
| [sidecars/panel/main.mjs](sidecars/panel/main.mjs) | Sidecar HTTP 服务入口：启动时并行检查中断更新事务、优先直连 `sidecar_sdk`（缺失时按需动态加载 [sidecars/panel/sdk.mjs](sidecars/panel/sdk.mjs)）与同步存储，确认无待恢复事务后即并发启动 `WallpaperRuntime` 与 `app.run()`；静态面板资源延迟到首次打开设置页时并行读取并缓存；以 与校验缓存相同的分组策略 缓存壁纸与双图标 SHA-256 摘要，支持三媒体 hash 省略请求回填（未命中返回 `409 IMAGE_CACHE_MISS`）与 `compactResponse: true` 响应省略；图标列表和写操作使用独立队列，通过串行请求队列 `enqueueRequest` 协调心跳、预览、保存与外部重载；按需懒加载 `updater.mjs` 与 `persistence.cjs`，并基于 `stat` 签名缓存 `config.json` 启用状态。 |
| [sidecars/panel/sdk.mjs](sidecars/panel/sdk.mjs) | Sidecar SDK 回退加载器：当直接导入 `sidecar_sdk` 模块失败时按需加载，复用同一缓冲区，以 4 MiB 分块和 64 KiB 重叠区流式扫描 `language_server.exe` 嵌入式资源，校验 `127.0.0.1` 绑定约束后按摘要缓存至数据目录 `sdk/`。 |
| [sidecars/panel/store.mjs](sidecars/panel/store.mjs) | 配置持久化存储：通过 `SettingsStore` 串行队列执行原子写（临时文件 + Windows 退避重试重命名），按 `mtimeMs`/`ctimeMs`/`size`/`ino` 签名执行 `reloadIfChanged()` 感知外部变更，自动兼容迁移旧版 `antigravity-ui-wallpaper.json`，文件损坏时保留最近有效设置直至面板重新保存修复。 |
| [sidecars/panel/runtime.mjs](sidecars/panel/runtime.mjs) | CDP 运行时控制器：采用纯 `node:http` Keep-Alive `HttpAgent` 与轻量 RFC 6455（32-bit 步进异或掩码）环回客户端避免冷启动加载 `undici`；缓存有效 `DevToolsActivePort` 端口并按需懒序列化注入源码；过滤环回页面目标与子级插件 OOPIF 目标，按 `[80, 120, 200, 350, 600, 1000, 1500]ms` 自适应退避附加（稳态 `1500ms` 心跳）；稳态未变更宿主连接走 `FAST_TOUCH_PREFIX` 轻量续租，连续拖动非右侧栏参数时跳过插件 OOPIF 冗余 CDP 评估与 `scanSlots`；在已验证宿主连接上启用 `Target.setAutoAttach`（`flatten: true`、`waitForDebuggerOnStart: false`）复用宿主会话免独立 WS 握手、配合 `Runtime.addBinding`（`__agUiHostSignal`）毫秒级响应新建/切换插件 iframe，并管理 `Page.addScriptToEvaluateOnNewDocument` 首帧透明守卫；合并宿主插件槽位无回流签名缓存扫描与 `color-scheme` 批量回写、对稳态未变更插件 iframe 实行 3000ms 降频续租；维护宿主 `connections` 与右侧栏插件 `pluginConnections` 连接池、租约 `generation`/`owner`、250ms 窗口发现节流及三媒体 hash 增量传输。 |
| [sidecars/panel/renderer.mjs](sidecars/panel/renderer.mjs) | 宿主与插件面板渲染器（`version = 18 / revision = 48`）：`installWallpaper` 与 `installPluginPanelSurface` 均保持零外部闭包以支持 `toString()` 注入且消除顶层 `await`；采用纯属性打标（`data-ag-ui-conversation-popup[-host]`）替代悬停弹窗无界 `:has()`、`contain: strict` 壁纸层、基于 `ResizeObserver` 的按需布局测量、`state.touch()` 轻量续租与 `3500ms` 标题栏兜底缓存消除稳态心跳强制回流；`trackObserver` 隔离纯浮动滚动条增删，将浮动滚动条同步（含近滚动容器优先、零回流悬停候选与裁剪祖先缓存）、左侧栏吸顶分组头与底部吸底架滚动裁剪（`computeSidebarItemClip`）、浏览器孔洞按需过滤/Shadow DOM 浮层遮挡代理与图片自然比例探测延后至动画帧/空闲回调；管理 `#antigravity-ui-background` 与表面/图标样式表、`MutationObserver` 标题栏透明度防护、`[data-browser-hole]` 隔离、真实窗口比例采样、宿主插件插槽显隐信号（`__agUiHostSignal`），以及右侧栏跨源插件面板（Sidecar UI / MCP App）通用表面透明化、吸顶区透明无缝与滚动内容自动 `clip-path` 裁剪（`computePluginStickyClip`）、隐藏面板同步唤醒、非主题 `html[style]` 噪声过滤、祖先缓存、隐藏态增量扫描暂停、画布极性优先 `color-scheme` 对齐与 `__agUiPluginScheme` 即时推送。 |
| [sidecars/panel/updater.mjs](sidecars/panel/updater.mjs)、[sidecars/panel/archive.mjs](sidecars/panel/archive.mjs) | GitHub 在线更新器与安全归档解包器：严格按 GitHub Release 语义化版本号（优先 ZIP + SHA-256 校验，无 ZIP 时回退 Release Tag 源码包，API 限流自动走 Release 公开页面降级）检测更新，不按 `main` 分支 git 提交推送，支持环境变量与 Windows 注册表代理回退；通过目录锁 `.antigravity-ui-update.lock` 与 `updates/tx-*` 事务备份保障失败回滚与启动自恢复；`archive.mjs` 拦截路径穿越、Windows 保留设备名并排除 `data`/`sdk` 受保护目录。 |
| [sidecars/panel/index.html](sidecars/panel/index.html)、[sidecars/panel/styles.css](sidecars/panel/styles.css)、[sidecars/panel/app.js](sidecars/panel/app.js) | 设置页 UI 与前端交互：在入口顶部短路 Antigravity 冷启动预加载的 `0x0` / 隐藏嵌入式面板 iframe，跳过全部滑块 DOM 构建、`CSSStyleSheet`、`BroadcastChannel`、样式探测、API 请求与图片解码直至真正显示，并延后 `#drag-preview-stage` 模板克隆到打开弹窗时；按面板宽度切换左右双栏和上下布局，断点见 [styles.css](sidecars/panel/styles.css)。数字输入与滑块共用参数回调，预览区拖放与文件选择共用上传流程，支持选中会话同步折叠条与预览双向高亮/跳转；通过 16ms 合帧预览、`compactResponse: true` 与三媒体 hash 省略（409 自动全量重试）、渲染脏检查缓存、`blur === 0` 输出 `backdrop-filter: none`、`dragSpan` 缓存、≤512px 边缘取色与异步 `canvas.toBlob` 上传优化交互性能；同步提供 `#drag-preview-modal` 1:1 比例拖拽预览弹窗、`BroadcastChannel` 三媒体 hash 省略同步、`MISSING_DEVTOOLS_PORT` 引导与插件更新弹窗。 |

## 3. 核心状态机

### 3.1 预览草稿与持久化状态机

```mermaid
stateDiagram-v2
    [*] --> saved: "启动 syncStore() 加载 settings.json 或默认值"
    saved --> draft: "POST /api/preview (与 saved 不同)"
    draft --> draft: "POST /api/preview (连续 16ms 合帧更新)"
    draft --> saved: "POST /api/preview (归一化后与 saved 一致)"
    draft --> saved: "POST /api/preview/discard (还原草稿)"
    draft --> saved: "POST /api/settings (原子落盘并清空草稿)"
    saved --> saved: "POST /api/settings (更新 saved)"
    saved --> corrupt: "reloadIfChanged() 检测到磁盘 JSON 损坏"
    draft --> corrupt: "reloadIfChanged() 检测到磁盘 JSON 损坏"
    saved --> saved: "reloadIfChanged() 外部有效修改 (重置 draft 并刷新宿主)"
    draft --> saved: "reloadIfChanged() 外部有效修改 (丢弃过期 draft)"
    corrupt --> saved: "POST /api/settings 提交完整有效设置修复"
```

### 3.2 在线更新器状态机（`PluginUpdater`）

```mermaid
stateDiagram-v2
    [*] --> idle: "懒加载初始化完成"
    idle --> checking: "POST /api/update/check"
    current --> checking: "POST /api/update/check (超出 5s 冷却)"
    available --> checking: "POST /api/update/check (超出 5s 冷却)"
    error --> checking: "POST /api/update/check"
    checking --> current: "远端未高于本地且无需更新"
    checking --> available: "发现新 Release 版本 (生成 15m 有效 plan)"
    checking --> error: "网络、校验、位置或并发错误"
    available --> installing: "POST /api/update/apply (获取目录锁并校验 plan)"
    installing --> installed: "事务写入成功并记录安装源"
    installing --> error: "校验或写入失败 (自动回滚备份)"
    installed --> reloading: "POST /api/update/reload (触发 shutdown 由宿主拉起)"
    reloading --> error: "重载调度失败"
```

## 4. Sidecar HTTP 路由与环境变量索引

### 4.1 静态资源与 HTTP API 路由

静态路由：`GET /`（[sidecars/panel/index.html](sidecars/panel/index.html)）、`GET /app.js`（[sidecars/panel/app.js](sidecars/panel/app.js)）、`GET /styles.css`（[sidecars/panel/styles.css](sidecars/panel/styles.css)）、`GET /appearance.js`（[plugin/appearance.cjs](plugin/appearance.cjs)）。

| 路由 | 职责与边界说明（详见 [sidecars/panel/main.mjs](sidecars/panel/main.mjs)） |
| :--- | :--- |
| `GET /api/settings` | 触发外部变更检查 `syncStore()`，返回当前活动配置（`draft \|\| store.settings`）、`hasDraft`、`imageHash`、`appLogoHash`、`homeLogoHash` 与 `runtime` 健康状态。 |
| `POST /api/preview` | 校验并更新内存预览草稿 `draft`；支持省略 `image`/`appLogoImage`/`homeLogoImage` 并传对应 hash（任一未命中缓存返回 `409 IMAGE_CACHE_MISS`）；携带 `compactResponse: true` 时响应可省略与已确认 hash 匹配的媒体字段；仅在样式变化或待刷新时触发宿主更新。 |
| `POST /api/preview/discard` | 清空内存 `draft`，恢复 `store.settings` 对应外观并强制发现宿主窗口刷新，返回完整配置与三媒体 hash。 |
| `POST /api/settings` | 经 `SettingsStore.save()` 原子写入 `settings.json`（同步将已配置自定义图标备份至 `data/icons/`）并清空 `draft`；支持 `languageOnly: true` 仅持久化面板语言而不提交未保存壁纸草稿或触发宿主 CDP 重渲染；支持三媒体 hash 省略与 `compactResponse: true`；在 `settingsError` 损坏状态下要求提交完整键集方可修复。 |
| `GET /api/icons` | 按修改时间倒序列出最近 48 个 PNG / JPG / WebP。面板通过 `metadataOnly=1` 只读取元数据，旧客户端仍可读取含图片的列表。 |
| `POST /api/icons/read` | 按文件名读取单个图标。面板按可见性生成缩略图，选用时读取原图。 |
| `POST /api/icons` | 校验并按内容哈希去重后原子保存个性化图标文件至 `data/icons/`，返回新条目与最新列表。上传和删除可传入 `metadataOnly: true` 仅返回列表元数据。 |
| `POST /api/icons/delete` | 严格校验单段文件名与目录边界后删除 `data/icons/` 中指定图标，返回最新列表。 |
| `POST /api/repair-shortcuts` | 懒加载 [plugin/persistence.cjs](plugin/persistence.cjs)，在 Windows 上补齐快捷方式调试参数并返回 `app.asar` 自启开关状态。 |
| `GET /api/update` | 懒加载 [sidecars/panel/updater.mjs](sidecars/panel/updater.mjs) 并返回只读公开状态（不主动发起联网请求）。 |
| `POST /api/update/check` | 发起 GitHub 更新检查（遵循 5 秒冷却窗口与 Release 优先策略），立即返回当前状态快照。 |
| `POST /api/update/apply` | 校验 `plan` 后加锁执行下载、归档校验、备份与事务替换，失败时执行备份回滚。 |
| `POST /api/update/reload` | 仅在 `installed` 状态下触发 Sidecar 优雅退出，由宿主 `restart_policy: "always"` 拉起新版本。 |

### 4.2 环境变量索引

| 变量名 | 默认值 / 来源 | 用途与约束 |
| :--- | :--- | :--- |
| `AG_UI_HOME` | `os.homedir()` | 覆盖用户主目录，供测试或隔离运行派生配置与默认路径。 |
| `AG_UI_PROFILE` | `<home>/AppData/Roaming/Antigravity` | Antigravity 用户数据目录，用于读取 `DevToolsActivePort` 与旧版配置迁移。 |
| `AG_UI_RESOURCES` | `<home>/AppData/Local/Programs/antigravity/resources` | 定位内置 `bin/language_server.exe` 以提取 Sidecar SDK。 |
| `AG_UI_INSTALLATION` | 由 `process.execPath` 或 `AG_UI_RESOURCES` 父目录推导 | Antigravity 安装根目录，用于检查 `app.asar` 与匹配修复快捷方式。 |
| `AG_UI_UPDATE_ENDPOINTS` | 未设置（仅限测试/本地覆盖） | JSON 字符串，仅接受 `127.0.0.1` 或 `localhost` 协议源的 `apiBase`、`webBase`、`rawBase`、`codeloadBase`。 |
| `ANTIGRAVITY_EXECUTABLE_DATA_DIR` | 宿主注入（缺省回退 `~/.gemini/antigravity/sidecar_data/antigravity-ui/panel/data`） | Sidecar 私有持久化数据目录，存放 `settings.json`、`icons/`、`sdk/` 与 `updates/`。 |
| `ANTIGRAVITY_LS_ADDRESS` | 宿主注入 | Language Server 地址；提取端口用于 `validTarget()` 过滤匹配的宿主 CDP 页面目标。 |

> 代理环境说明：`resolveSystemProxy`（[sidecars/panel/updater.mjs](sidecars/panel/updater.mjs)）按标准进程环境变量 `https_proxy`、`http_proxy`、`all_proxy`、`no_proxy`（大小写不敏感）优先解析，未配置时回退读取 Windows `Internet Settings` 注册表代理。

## 5. 关键机制、磁盘布局与防文档腐烂约束

### 5.1 关键机制与设计取舍

- **CDP 增量同步与租约判优**：[sidecars/panel/runtime.mjs](sidecars/panel/runtime.mjs) 首次附加（非精确命中 `hostPort` 目标）或复检非宿主目标时先以 79 字节轻量表达式探测宿主指纹（避免向非宿主页面序列化/注入完整渲染源码与大图）；对已确认宿主按 `RENDERER_VERSION:RENDERER_REVISION` 在配置变化时走 `FAST_EVAL_PREFIX` 并按 `lastImageHash`/`lastAppLogoHash`/`lastHomeLogoHash` 省略未变大图，停用时仅给版本、代次与所有者完全一致的空占位实例续租，启用后稳态无变化心跳走 `FAST_TOUCH_PREFIX`（`active.touch()` 轻量续租，避免序列化整包），仅在目标重载缺失大图返回 `'NEED_IMAGE'` 时补发完整媒体。宿主侧 `shouldIgnoreLease` 按 `version > revision > generation > owner` 裁决多实例写入，确保停用（`enabled: false`）旧请求不会覆盖高代次会话。
- **跨重启持久化与安装边界**：[plugin/persistence.cjs](plugin/persistence.cjs) 在 `app.asar` 早期入口与桌面/菜单/任务栏快捷方式双路注入仅限本机 `127.0.0.1` 的调试端口开关，既保留协议拉起与裸程序启动能力，又通过 SHA-256 备份和参数备份实现无损卸载。
- **事务更新与目录锁**：[sidecars/panel/updater.mjs](sidecars/panel/updater.mjs) 使用目录锁（内含 `owner-<pid>-<uuid>` 标记）替代单文件锁以支持回收已退出进程残留锁；更新前将受影响文件备份至 `updates/tx-<uuid>/backup` 并写入事务日志，启动时通过 `hasPendingUpdateTx` 自动触发恢复。

### 5.2 磁盘目录与关键文件布局

- **插件运行目录**：`~/.gemini/config/plugins/antigravity-ui`（含 `plugin.json`、`plugin/`、`sidecars/`、`assets/` 与可选 `.install-source.json`；必须为真实目录）。
- **配置与持久化备份**：
  - `~/.gemini/config/config.json`（启停配置及安装前 `.bak`）
  - `~/.gemini/config/antigravity-ui.install.json`（记录自定义安装目录）
  - `~/.gemini/config/antigravity-ui.shortcuts.bak.json`（快捷方式原始参数备份）
  - `<installation>/resources/app.asar.antigravity-ui.persist.<sha256>.bak`（原始 `app.asar` 备份）
- **Sidecar 数据目录**（`ANTIGRAVITY_EXECUTABLE_DATA_DIR`）：
  - `settings.json`（当前已保存配置；首次加载兼容读取 `<profile>/antigravity-ui-wallpaper.json`）
  - `sdk/`（嵌入式 SDK 提取缓存 `cache.json` 与 `<digest>/index.mjs`、`preload.js`）
  - `updates/`（暂存解包目录及 `tx-<uuid>/` 更新事务快照）

### 5.3 防文档腐烂约束

仓库通过 [tests/docs-sync.mjs](tests/docs-sync.mjs) 对文档与代码执行自动双向校验：

1. 清单版本、Sidecar 入口、`installPluginPanelSurface` 及 `RENDERER_VERSION` / `RENDERER_REVISION` 与 [README.md](README.md)、[README.en.md](README.en.md) 一致；
2. [manage.cjs](manage.cjs) `runtimeFiles` 与 [sidecars/panel/archive.mjs](sidecars/panel/archive.mjs) 运行时文件清单真实存在且同步于 [README.md](README.md)；
3. [sidecars/panel/main.mjs](sidecars/panel/main.mjs) 注册的 `/api/*` 路由与本文档路由表双向一致；
4. 源码读取的 `AG_UI_*` / `ANTIGRAVITY_*` 环境变量与本文档环境变量表双向一致；
5. `tests/*.mjs` 脚本与 [manage.cjs](manage.cjs) 子命令均在 [README.md](README.md) 和 [AGENTS.md](AGENTS.md) 中有记录；
6. 文档中的相对链接、图片路径与源码路径引用全部解析到真实存在的文件。
