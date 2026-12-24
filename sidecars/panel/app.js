(() => {
    if (window.parent !== window) document.documentElement.dataset.embedded = 'true';
    if (window.parent !== window && (document.hidden || window.innerWidth <= 0 || window.innerHeight <= 0)) {
        let woken = false;
        let deferredThemeVars;
        let wakeObserver;
        const cleanup = () => {
            wakeObserver?.disconnect();
            wakeObserver = undefined;
            window.removeEventListener('message', onTheme);
            window.removeEventListener('resize', wake);
            window.removeEventListener('focus', wake);
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('pagehide', cleanup);
        };
        const wake = () => {
            if (woken || document.hidden || window.innerWidth <= 0 || window.innerHeight <= 0) return;
            woken = true;
            cleanup();
            boot(deferredThemeVars);
        };
        const onTheme = event => {
            if (event.source === window.parent && event.data?.type === 'theme-change') {
                deferredThemeVars = event.data.payload?.cssVariables;
            }
        };
        const onVisibility = () => { if (!document.hidden) wake(); };
        window.addEventListener('message', onTheme);
        window.addEventListener('resize', wake, { passive: true });
        window.addEventListener('focus', wake);
        document.addEventListener('visibilitychange', onVisibility);
        window.addEventListener('pagehide', cleanup, { once: true });
        if (typeof ResizeObserver === 'function') {
            wakeObserver = new ResizeObserver(wake);
            wakeObserver.observe(document.documentElement);
        }
        return;
    }

    boot();

    function boot(initialHostThemeVars) {
    const {
        controls,
        surfaceControls,
        brandingControls,
        normalize,
        wallpaperStyle,
        minScale: appearanceMinScale,
        extractCanvasBorderColor,
        convertToMonochromeMaskRgba,
    } = window.wallpaperAppearance;
    const DEFAULT_LOGO_MASK_URL = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180"><path d="M144.248 149.062C151.748 154.688 162.998 150.938 152.685 140.625C121.748 110.625 128.31 28.125 89.8727 28.125C51.4352 28.125 57.9977 110.625 27.0602 140.625C15.8102 151.875 27.9977 154.688 35.4977 149.062C64.5602 129.375 62.6852 94.6875 89.8727 94.6875C117.06 94.6875 115.185 129.375 144.248 149.062Z" fill="#fff"/></svg>') + '")';
    const DEFAULT_REPO_URL = 'https://github.com/KeS1Ke/Antigravity-Background';
    const SURFACES = [
        {
            prefix: 'leftSidebar',
            slug: 'left-sidebar',
            hasLayered: false,
            hasColors: false,
            innerVar: '--preview-left-sidebar',
            backdropVar: '--preview-left-sidebar-backdrop',
            defaultInner: 'var(--ag-ui-surface)',
        },
        {
            prefix: 'selectedRow',
            slug: 'selected-row',
            hasLayered: true,
            hasColors: true,
            attr: 'selectedRowLayered',
            outerBgVar: '--preview-selected-row-outer-bg',
            outerVar: '--preview-selected-row-outer',
            innerVar: '--preview-selected-row-inner',
            backdropVar: '--preview-selected-row-backdrop',
            defaultOuter: 'var(--ag-sample-frame)',
            defaultInner: 'var(--ag-sample-raised)',
        },
        {
            prefix: 'sidebar',
            slug: 'sidebar',
            hasLayered: false,
            hasColors: false,
            innerVar: '--preview-sidebar',
            backdropVar: '--preview-sidebar-backdrop',
            defaultInner: 'var(--ag-ui-page)',
        },
        {
            prefix: 'composer',
            slug: 'composer',
            hasLayered: true,
            hasColors: true,
            attr: 'composerLayered',
            outerBgVar: '--preview-composer-outer-bg',
            outerVar: '--preview-outer',
            innerVar: '--preview-inner',
            backdropVar: '--preview-composer-backdrop',
            defaultOuter: 'var(--ag-sample-frame)',
            defaultInner: 'var(--ag-sample-raised)',
            mirrorPreview: {
                attr: 'bubbleLayered',
                outerBgVar: '--preview-bubble-outer-bg',
                outerVar: '--preview-bubble-outer',
                innerVar: '--preview-bubble-inner',
                backdropVar: '--preview-bubble-backdrop',
            },
        },
        {
            prefix: 'overview',
            slug: 'overview',
            hasLayered: false,
            hasColors: true,
            outerVar: '--preview-overview-outer',
            innerVar: '--preview-overview-inner',
            backdropVar: '--preview-overview-backdrop',
            defaultOuter: 'var(--ag-ui-border)',
            defaultInner: 'var(--ag-ui-card)',
        },
    ];
    const SYNCED_SURFACES = ['composer', 'bubble', 'selectedRow'];
    const SYNCED_SUFFIXES = ['Cover', 'Layered', 'Opacity', 'Blur', 'OuterColor', 'InnerColor'];
    const MEDIA_FIELDS = [
        { field: 'image', hashKey: 'imageHash', serverHashKey: 'serverImageHash' },
        { field: 'appLogoImage', hashKey: 'appLogoHash', serverHashKey: 'serverAppLogoHash' },
        { field: 'homeLogoImage', hashKey: 'homeLogoHash', serverHashKey: 'serverHomeLogoHash' },
    ];
    const WALLPAPER_POSITION_KEYS = new Set(['x', 'y', 'scale']);

    // --- Internationalization (zh-CN / en) ---

    const I18N = {
        'zh-CN': {
            headerTitle: '背景设置',
            openGithubRepo: '打开 GitHub 仓库',
            switchLangBtn: 'EN',
            switchLangTitle: '切换为 English',
            checkUpdate: '检查更新',
            checkUpdateTitle: '检查 GitHub 仓库更新',
            enableBackgroundAria: '启用背景',
            enableLabel: '启用',
            livePreviewHeading: '实时预览',
            expandPreview: '放大预览',
            previewAria: 'Antigravity 完整窗口外观示意预览：顶部栏、左侧导航、聊天区、会话窗口、Overview 面板与右侧栏，点击区域可跳转对应设置',
            emptyHint: '选择图片或拖放到这里',
            currentImage: '当前图片',
            viewFullImage: '点击查看清晰大图',
            imageLightboxTitle: '当前图片大图',
            lightboxActualSize: '1:1 原图',
            lightboxFitWindow: '适应窗口',
            lightboxImageAlt: '当前壁纸高清大图',
            chooseImage: '选择图片',
            changeImage: '更换图片',
            imageReading: '正在读取…',
            imageDecodeFailedShort: '无法读取图片',
            imageDecodeFailedMsg: '背景图片无法解码，请重新选择图片。',
            remove: '移除',
            dragAdjust: '拖拽调整',
            settingsCategories: '设置分类',
            scrollLeft: '向左滚动分类',
            scrollRight: '向右滚动分类',
            tabWallpaper: '壁纸',
            tabSidebars: '侧栏',
            tabSurfaces: '会话浮层',
            tabPersonalize: '个性化',
            layoutModeTitle: '布局模式',
            imageLayoutAria: '图片布局',
            modeFill: '填充',
            modeStretch: '拉伸',
            modeFit: '适应',
            modeTile: '平铺',
            positionFramingTitle: '位置与构图',
            resetParams: '重置参数',
            visualEffectsTitle: '画面效果',
            leftSidebarTitle: '左侧边栏',
            rightSidebarTitle: '右侧面板',
            rightSidebarHint: '含第三方插件面板与本设置页',
            showBackgroundFill: '显示底色',
            conversationWindowTitle: '会话窗口',
            conversationWindowHint: '输入框 · 对话框 · 侧边跳转与悬停预览框',
            layeredDepth: '原版分层级感',
            syncSelectedRowToggle: '同时应用于左侧栏选中会话',
            outerColor: '外圈颜色',
            innerColor: '内部颜色',
            colorDefault: '默认',
            selectedRowTitle: '左侧栏选中会话',
            syncedWithComposerBadge: '已与会话窗口同步',
            adjustIndependently: '独立调整',
            syncToComposer: '同步至会话窗口',
            overviewTitle: 'Overview 与菜单',
            overviewHint: 'Overview 面板 · 顶部应用与更多菜单',
            appLogoTitle: '左上角标题栏图标',
            appLogoHint: '自动转单色透明，固定 100% 不透明度',
            appLogoPreviewAria: '左上角图标预览',
            chooseIcon: '选择图标',
            restoreDefault: '恢复默认',
            homeLogoTitle: '欢迎页中央图标',
            homeLogoPreviewAria: '欢迎页中央图标预览',
            copyAppLogo: '同步左上角',
            hideHomeLogo: '隐藏中央图标',
            keepHomeLogoMask: '保留底部渐隐水印',
            iconLibraryTitle: '已存图标库',
            refresh: '刷新',
            iconLibraryRefreshTitle: '重新扫描 data/icons/ 目录',
            iconLibraryGridAria: '已存个性化图标列表',
            iconLibraryEmpty: '上传图标后会自动保存到 icons/ 文件夹，也可直接放入 PNG / JPG / WebP 文件后点击刷新。',
            iconLibraryPathPrefix: '存放位置：',
            iconLibraryDeleteTitle: '从图标库删除',
            iconLibraryDeleteAria: '删除 {name}',
            iconLibraryUseApp: '左上角',
            iconLibraryUseHome: '中央',
            iconReadFailedAlt: '图标读取失败',
            panelAppearanceTitle: '设置页外观',
            panelThemeLabel: '设置页主题',
            themeSystem: '跟随应用',
            themeDark: '深色',
            themeLight: '浅色',
            panelLanguageLabel: '界面语言',
            retry: '重试',
            repairShortcuts: '修复快捷方式',
            discard: '还原',
            discardTitle: '放弃未保存的实时预览并恢复已保存设置',
            save: '保存设置',
            sampleNewChat: '＋ 新对话',
            sampleProjects: '项目',
            sampleActiveChat: '当前会话',
            sampleGreeting: '有什么可以帮你？',
            sampleBubbleText: '调整对话框底色',
            sampleComposerPlaceholder: '输入消息…',
            dragModalAria: '背景拖拽调整预览',
            dragModalTitle: '拖拽调整背景',
            dragModalShowUi: '显示界面',
            dragModalReset: '重置位置',
            done: '完成',
            dragStageAria: '可拖拽壁纸预览画布，可用方向键微调位置、加减键缩放',
            dragStageBadge: '拖拽/方向键移动 · 滚轮/+/- 缩放',
            dragMetaBase: '水平 {x}% · 垂直 {y}% · 缩放 {scale}%',
            dragMetaTileHint: ' · 滚轮缩放（{range}）可多向拖动',
            dragMetaZoomHint: ' · 滚轮放大（{range}）可多向拖动',
            dragMetaRange: ' · 缩放范围 {range}',
            sliderResetTitle: '双击恢复默认值',
            slider_x: '水平位置',
            slider_y: '垂直位置',
            slider_scale: '缩放',
            slider_blur: '模糊',
            slider_opacity: '不透明度',
            slider_brightness: '亮度',
            slider_fade: '左侧渐隐',
            slider_opacitySurface: '底色不透明度',
            slider_blurSurface: '背景模糊',
            slider_homeLogoSize: '图标尺寸',
            slider_homeLogoOpacity: '水印不透明度',
            updateModalTitle: '插件更新',
            close: '关闭',
            updateCurrentLabel: '当前版本',
            updateLatestLabel: '远端最新',
            copyLink: '复制链接',
            copied: '已复制',
            copyFailed: '复制失败',
            updateNotesLabel: '更新内容',
            updateGithubRelease: '前往 GitHub Release 发布页',
            updateGithubRepo: '在 GitHub 查看仓库',
            updateBtnInstall: '一键更新',
            updateBtnReload: '重新加载插件',
            updateBtnRetry: '重试',
            updateState_idle: '检查更新',
            updateState_checking: '正在检查…',
            updateState_current: '已是最新版本',
            updateState_available: '发现新版本',
            updateState_installing: '正在下载并安装…',
            updateState_installed: '更新已完成',
            updateState_reloading: '正在重新加载…',
            updateState_error: '更新未完成',
            updatePhase_check: '正在连接 GitHub 仓库',
            updatePhase_download: '正在下载更新包',
            updatePhase_verify: '正在校验更新包',
            updatePhase_extract: '正在准备插件文件',
            updatePhase_backup: '正在备份当前版本',
            updatePhase_install: '正在替换插件文件',
            updatePhase_recover: '正在恢复原版本',
            updatePhase_complete: '更新完成',
            updatePhaseDefault: '正在处理',
            updatePhaseIdle: '等待检查',
            updatePhaseCurrent: '检查完成',
            updatePhaseAvailable: '准备就绪',
            updatePhaseReloading: '正在重新加载插件',
            updatePhaseError: '操作未完成，可重试',
            updateDownloaded: '已下载 {mb} MB',
            updateError_network: '连接 GitHub 失败，请稍后重试',
            updateError_verification: '未通过更新包校验',
            updateError_location: '无法确认插件安装目录，请检查目录位置或链接后重试',
            updateError_busy: '已有更新正在进行',
            updateError_install: '未能确认安装完成，请重新检查更新',
            updateError_rollback: '恢复失败，请重新运行 manage.cjs install 修复',
            updateDetail_timeout: '连接超时，请检查网络或代理后重试',
            updateDetail_dns: '无法解析 GitHub 地址，请检查网络设置',
            updateDetail_certificate: '无法验证 HTTPS 证书，请检查代理或系统证书',
            updateDetail_proxy: '代理连接失败，请检查系统或环境变量代理设置',
            updateDetail_http: 'GitHub 暂时拒绝请求，请稍后重试',
            updateDetail_connection: '网络连接中断，请检查网络后重试',
            updateDetail_permission: '插件文件被占用或无写入权限，请关闭占用后重试',
            'updateDetail_install-location': '无法确认标准插件安装目录，请运行 manage.cjs install 更新',
            'updateDetail_legacy-lock': '旧版更新锁仍存在。请退出旧客户端后检查遗留锁，再重试。',
            'updateDetail_dev-workspace': '当前运行在源码工作区，仅支持检查与跳转 GitHub',
            'updateDetail_plan-expired': '更新信息已变化或过期，请重新检查更新',
            updateFeedbackKeepSettings: '现有壁纸、透明度和外观设置将保留',
            updateFeedbackPersistenceUpdated: '含启动持久化脚本变更，后续退出 Antigravity 时可重跑 manage.cjs install',
            updateFeedbackClickReload: '请点击「重新加载插件」以启用新版本',
            updateFeedbackReloading: 'Sidecar 正在重启；若未自动刷新，请关闭后重新打开本面板',
            updateFeedbackReloadTimeout: '插件重启已完成或超时，请关闭并重新打开右侧 Antigravity Background 面板以加载新版本。',
            statusDraft: '实时预览 · 未保存',
            statusDraftWithErr: '实时预览 · 未保存（{err}）',
            statusPreviewFailed: '实时预览失败：{err}',
            statusRestoring: '正在还原…',
            statusRestored: '已还原已保存设置。',
            statusRestoredWithHint: '已还原已保存设置。 背景连接提示：{err}',
            statusRestoreFailed: '还原失败：{err}',
            statusSaving: '正在保存…',
            statusSavedApplied: '已保存。 背景已应用。',
            statusSavedWithHint: '已保存。 背景连接提示：{err}',
            statusSavedMoreEdits: '已保存，当前还有新的调整。 背景已应用。',
            statusSavedMoreEditsWithHint: '已保存，当前还有新的调整。 背景连接提示：{err}',
            statusReloadingSettings: '正在重新读取设置…',
            statusLoadFailed: '读取失败：{err}',
            statusReadingImage: '正在读取图片…',
            statusReadImageFailed: '读取图片失败，请重试。',
            statusConvertingIcon: '正在转换单色图标…',
            statusReadIconFailed: '读取图标失败，请重试。',
            statusApplyingIcon: '正在应用已存图标…',
            statusApplyIconFailed: '应用已存图标失败。',
            statusLoadIconsFailed: '读取图标库失败：{err}',
            statusDeleteIconFailed: '删除图标失败。',
            statusRepairingShortcuts: '正在检查并修复 Antigravity 快捷方式…',
            statusRepairAsarTip: '；也可退出后运行一次 Antigravity-UI.cmd / manage.cjs install 开启全局启动持久化',
            statusRepairDone: '已为 {repaired} 个快捷方式（共 {total} 个）补充调试端口参数。请完全退出后通过快捷方式重启 Antigravity{tip}。',
            statusRepairReady: '已找到 {total} 个快捷方式且参数完整。请完全退出后改由桌面或开始菜单快捷方式重启 Antigravity{tip}。',
            statusRepairNone: '未找到 Antigravity 快捷方式，请退出后运行 manage.cjs install 或在快捷方式末尾追加 --remote-debugging-port=0 --remote-debugging-address=127.0.0.1。',
            statusRepairFailed: '修复失败：{err}',
            errRequestHttp: '请求失败（HTTP {status}）。',
            errInvalidJson: '服务返回的数据格式无效，请稍后重试。',
            errEncodeImage: '图片编码失败。',
            errCanvasUnavailable: '浏览器绘图上下文不可用，无法处理{label}。',
            errFileFormat: '请选择 PNG、JPG 或 WebP {label}。',
            errFileTooLarge: '请选择小于 32 MB 的图片。',
            errFileDecode: '{label}解析失败，文件可能已损坏或格式不受支持。',
            labelImage: '图片',
            labelIcon: '图标',
        },
        en: {
            headerTitle: 'Background',
            openGithubRepo: 'Open GitHub repository',
            switchLangBtn: '中',
            switchLangTitle: 'Switch to 简体中文',
            checkUpdate: 'Updates',
            checkUpdateTitle: 'Check GitHub for updates',
            enableBackgroundAria: 'Enable background',
            enableLabel: 'Enable',
            livePreviewHeading: 'Live Preview',
            expandPreview: 'Expand preview',
            previewAria: 'Antigravity full-window preview: titlebar, left sidebar, chat area, conversation window, Overview panel, and right sidebar. Click a region to jump to its settings.',
            emptyHint: 'Choose or drop an image here',
            currentImage: 'Current Image',
            viewFullImage: 'Click to view full-size image',
            imageLightboxTitle: 'Current Wallpaper',
            lightboxActualSize: '1:1 Actual',
            lightboxFitWindow: 'Fit Window',
            lightboxImageAlt: 'Full-resolution current wallpaper',
            chooseImage: 'Choose Image',
            changeImage: 'Change Image',
            imageReading: 'Loading…',
            imageDecodeFailedShort: 'Unable to read image',
            imageDecodeFailedMsg: 'Failed to decode wallpaper image. Please choose another image.',
            remove: 'Remove',
            dragAdjust: 'Drag Adjust',
            settingsCategories: 'Settings categories',
            scrollLeft: 'Scroll categories left',
            scrollRight: 'Scroll categories right',
            tabWallpaper: 'Wallpaper',
            tabSidebars: 'Sidebars',
            tabSurfaces: 'Surfaces',
            tabPersonalize: 'Personalize',
            layoutModeTitle: 'Layout Mode',
            imageLayoutAria: 'Image layout',
            modeFill: 'Fill',
            modeStretch: 'Stretch',
            modeFit: 'Fit',
            modeTile: 'Tile',
            positionFramingTitle: 'Position & Framing',
            resetParams: 'Reset',
            visualEffectsTitle: 'Visual Effects',
            leftSidebarTitle: 'Left Sidebar',
            rightSidebarTitle: 'Right Sidebar',
            rightSidebarHint: 'Includes third-party plugin panels & this panel',
            showBackgroundFill: 'Show background fill',
            conversationWindowTitle: 'Conversation Window',
            conversationWindowHint: 'Composer · User bubbles · Navigator & hover popups',
            layeredDepth: 'Native layered depth',
            syncSelectedRowToggle: 'Sync with selected sidebar row',
            outerColor: 'Outer color',
            innerColor: 'Inner color',
            colorDefault: 'Reset',
            selectedRowTitle: 'Selected Sidebar Row',
            syncedWithComposerBadge: 'Synced with Conversation Window',
            adjustIndependently: 'Adjust Independently',
            syncToComposer: 'Sync to Conversation Window',
            overviewTitle: 'Overview & Menus',
            overviewHint: 'Overview panel · App & more menus',
            appLogoTitle: 'Top-Left Titlebar Icon',
            appLogoHint: 'Auto monochrome mask, fixed 100% opacity',
            appLogoPreviewAria: 'Top-left icon preview',
            chooseIcon: 'Choose Icon',
            restoreDefault: 'Reset',
            homeLogoTitle: 'Home Center Mark',
            homeLogoPreviewAria: 'Home center mark preview',
            copyAppLogo: 'Copy Top-Left',
            hideHomeLogo: 'Hide center mark',
            keepHomeLogoMask: 'Keep bottom fade mask',
            iconLibraryTitle: 'Saved Icon Library',
            refresh: 'Refresh',
            iconLibraryRefreshTitle: 'Rescan data/icons/ folder',
            iconLibraryGridAria: 'Saved custom icons',
            iconLibraryEmpty: 'Uploaded icons are saved automatically to icons/. You can also drop PNG / JPG / WebP files there and click Refresh.',
            iconLibraryPathPrefix: 'Folder: ',
            iconLibraryDeleteTitle: 'Delete from icon library',
            iconLibraryDeleteAria: 'Delete {name}',
            iconLibraryUseApp: 'Top-Left',
            iconLibraryUseHome: 'Center',
            iconReadFailedAlt: 'Failed to load icon',
            panelAppearanceTitle: 'Panel Appearance',
            panelThemeLabel: 'Panel Theme',
            themeSystem: 'Follow App',
            themeDark: 'Dark',
            themeLight: 'Light',
            panelLanguageLabel: 'Language',
            retry: 'Retry',
            repairShortcuts: 'Repair Shortcuts',
            discard: 'Discard',
            discardTitle: 'Discard unsaved live preview and restore saved settings',
            save: 'Save',
            sampleNewChat: '+ New Chat',
            sampleProjects: 'Projects',
            sampleActiveChat: 'Active Chat',
            sampleGreeting: 'How can I help?',
            sampleBubbleText: 'Customize bubble surface',
            sampleComposerPlaceholder: 'Ask anything…',
            dragModalAria: 'Wallpaper drag & zoom preview',
            dragModalTitle: 'Drag & Zoom Wallpaper',
            dragModalShowUi: 'Show UI',
            dragModalReset: 'Reset Position',
            done: 'Done',
            dragStageAria: 'Draggable wallpaper preview canvas. Use arrow keys to pan and +/- to zoom.',
            dragStageBadge: 'Drag / Arrows to pan · Wheel / +/- to zoom',
            dragMetaBase: 'X {x}% · Y {y}% · Scale {scale}%',
            dragMetaTileHint: ' · Scroll ({range}) to pan freely',
            dragMetaZoomHint: ' · Zoom in ({range}) to pan freely',
            dragMetaRange: ' · Scale {range}',
            sliderResetTitle: 'Double-click to reset',
            slider_x: 'Position X',
            slider_y: 'Position Y',
            slider_scale: 'Scale',
            slider_blur: 'Blur',
            slider_opacity: 'Opacity',
            slider_brightness: 'Brightness',
            slider_fade: 'Left Fade',
            slider_opacitySurface: 'Fill Opacity',
            slider_blurSurface: 'Backdrop Blur',
            slider_homeLogoSize: 'Icon Size',
            slider_homeLogoOpacity: 'Mark Opacity',
            updateModalTitle: 'Plugin Updates',
            close: 'Close',
            updateCurrentLabel: 'Current',
            updateLatestLabel: 'Latest',
            copyLink: 'Copy Link',
            copied: 'Copied',
            copyFailed: 'Copy Failed',
            updateNotesLabel: 'Release Notes',
            updateGithubRelease: 'View GitHub Release',
            updateGithubRepo: 'View on GitHub',
            updateBtnInstall: 'Update Now',
            updateBtnReload: 'Reload Plugin',
            updateBtnRetry: 'Retry',
            updateState_idle: 'Check for Updates',
            updateState_checking: 'Checking…',
            updateState_current: 'Up to Date',
            updateState_available: 'Update Available',
            updateState_installing: 'Downloading & Installing…',
            updateState_installed: 'Update Installed',
            updateState_reloading: 'Reloading…',
            updateState_error: 'Update Failed',
            updatePhase_check: 'Connecting to GitHub',
            updatePhase_download: 'Downloading package',
            updatePhase_verify: 'Verifying package',
            updatePhase_extract: 'Preparing plugin files',
            updatePhase_backup: 'Backing up current version',
            updatePhase_install: 'Installing plugin files',
            updatePhase_recover: 'Restoring previous version',
            updatePhase_complete: 'Update complete',
            updatePhaseDefault: 'Working',
            updatePhaseIdle: 'Ready to check',
            updatePhaseCurrent: 'Check complete',
            updatePhaseAvailable: 'Ready to install',
            updatePhaseReloading: 'Reloading plugin',
            updatePhaseError: 'Operation incomplete, retry available',
            updateDownloaded: 'Downloaded {mb} MB',
            updateError_network: 'Failed to connect to GitHub. Please try again later.',
            updateError_verification: 'Package verification failed.',
            updateError_location: 'Unable to verify plugin install directory. Check path or symlinks and retry.',
            updateError_busy: 'An update is already in progress.',
            updateError_install: 'Could not confirm installation. Please check for updates again.',
            updateError_rollback: 'Rollback failed. Run manage.cjs install to repair.',
            updateDetail_timeout: 'Connection timed out. Check network or proxy settings and retry.',
            updateDetail_dns: 'Unable to resolve GitHub hostname. Check network settings.',
            updateDetail_certificate: 'HTTPS certificate verification failed. Check proxy or system certificates.',
            updateDetail_proxy: 'Proxy connection failed. Check system or environment proxy settings.',
            updateDetail_http: 'GitHub temporarily rejected the request. Please retry later.',
            updateDetail_connection: 'Network connection interrupted. Check your connection and retry.',
            updateDetail_permission: 'Plugin files are locked or read-only. Close locking apps and retry.',
            'updateDetail_install-location': 'Standard plugin install directory not found. Run manage.cjs install to update.',
            'updateDetail_legacy-lock': 'Legacy update lock still exists. Exit older client instances and retry.',
            'updateDetail_dev-workspace': 'Running from source workspace; only update check and GitHub links are available.',
            'updateDetail_plan-expired': 'Update metadata changed or expired. Please check for updates again.',
            updateFeedbackKeepSettings: 'Existing wallpaper, opacity, and surface settings will be preserved.',
            updateFeedbackPersistenceUpdated: 'Includes launch persistence script updates; re-run manage.cjs install next time you exit Antigravity.',
            updateFeedbackClickReload: 'Click "Reload Plugin" to activate the new version.',
            updateFeedbackReloading: 'Sidecar is restarting; if this panel does not refresh automatically, close and reopen it.',
            updateFeedbackReloadTimeout: 'Restart completed or timed out. Close and reopen the Antigravity Background panel to load the new version.',
            statusDraft: 'Live preview · Unsaved',
            statusDraftWithErr: 'Live preview · Unsaved ({err})',
            statusPreviewFailed: 'Live preview failed: {err}',
            statusRestoring: 'Restoring…',
            statusRestored: 'Saved settings restored.',
            statusRestoredWithHint: 'Saved settings restored. Host notice: {err}',
            statusRestoreFailed: 'Restore failed: {err}',
            statusSaving: 'Saving…',
            statusSavedApplied: 'Saved. Background applied.',
            statusSavedWithHint: 'Saved. Host notice: {err}',
            statusSavedMoreEdits: 'Saved; newer edits remain unsaved. Background applied.',
            statusSavedMoreEditsWithHint: 'Saved; newer edits remain unsaved. Host notice: {err}',
            statusReloadingSettings: 'Reloading settings…',
            statusLoadFailed: 'Failed to load: {err}',
            statusReadingImage: 'Loading image…',
            statusReadImageFailed: 'Failed to load image. Please retry.',
            statusConvertingIcon: 'Converting monochrome icon…',
            statusReadIconFailed: 'Failed to load icon. Please retry.',
            statusApplyingIcon: 'Applying saved icon…',
            statusApplyIconFailed: 'Failed to apply saved icon.',
            statusLoadIconsFailed: 'Failed to load icon library: {err}',
            statusDeleteIconFailed: 'Failed to delete icon.',
            statusRepairingShortcuts: 'Checking and repairing Antigravity shortcuts…',
            statusRepairAsarTip: '; you can also exit Antigravity and run Antigravity-UI.cmd / manage.cjs install for global launch persistence',
            statusRepairDone: 'Added debug port flags to {repaired} of {total} shortcut(s). Fully exit and relaunch Antigravity via shortcut{tip}.',
            statusRepairReady: 'Found {total} shortcut(s) with valid flags. Fully exit and relaunch Antigravity via Desktop or Start Menu shortcut{tip}.',
            statusRepairNone: 'No Antigravity shortcuts found. Exit and run manage.cjs install, or append --remote-debugging-port=0 --remote-debugging-address=127.0.0.1.',
            statusRepairFailed: 'Repair failed: {err}',
            errRequestHttp: 'Request failed (HTTP {status}).',
            errInvalidJson: 'Invalid server response format. Please retry.',
            errEncodeImage: 'Image encoding failed.',
            errCanvasUnavailable: 'Canvas 2D context unavailable; unable to process {label}.',
            errFileFormat: 'Please select a PNG, JPG, or WebP {label}.',
            errFileTooLarge: 'Please select an image smaller than 32 MB.',
            errFileDecode: 'Failed to decode {label}; the file may be corrupted or unsupported.',
            labelImage: 'image',
            labelIcon: 'icon',
        },
    };

    const BACKEND_EN_MAP = [
        ['等待 Antigravity 界面连接。', 'Waiting for Antigravity UI connection.'],
        ['等待 Antigravity 主窗口。', 'Waiting for Antigravity main window.'],
        ['未检测到 Antigravity 本地调试端口', 'Local Antigravity debug port not detected; background is not attached (Antigravity may not have been launched via shortcut, or an app update overwrote the boot switch).'],
        ['Antigravity 本地调试端口文件无效', 'Invalid Antigravity debug port file (try repairing shortcuts and restarting Antigravity).'],
        ['Antigravity 本地调试端口响应异常', 'Unexpected response from Antigravity debug port (try repairing shortcuts and restarting Antigravity).'],
        ['Antigravity 本地调试端口返回格式无效', 'Invalid response format from Antigravity debug port (try repairing shortcuts and restarting Antigravity).'],
        ['无法连接到 Antigravity 本地调试端口', 'Unable to connect to Antigravity debug port (try repairing shortcuts and restarting Antigravity).'],
        ['Antigravity 本地调试端口返回列表无效', 'Invalid target list from Antigravity debug port (try repairing shortcuts and restarting Antigravity).'],
        ['设置文件已损坏', 'Settings file is corrupted; showing last valid settings. Save complete settings to repair.'],
        ['背景设置无效。', 'Invalid background settings.'],
        ['图片缓存未命中，请重新同步。', 'Image cache miss; please resync.'],
        ['背景图片无效或压缩后仍过大。', 'Wallpaper image is invalid or too large after compression.'],
        ['左上角自定义图标无效或体积过大。', 'Top-left custom icon is invalid or too large.'],
        ['欢迎页自定义图标无效或体积过大。', 'Home center custom icon is invalid or too large.'],
        ['壁纸背景颜色须为六位十六进制颜色。', 'Wallpaper background color must be a 6-digit hex color.'],
        ['表面颜色须为六位十六进制颜色。', 'Surface color must be a 6-digit hex color.'],
        ['图片布局无效。', 'Invalid image layout mode.'],
        ['界面主题无效。', 'Invalid panel theme.'],
        ['界面语言无效。', 'Invalid interface language.'],
        ['界面连接已断开。', 'Host UI connection closed.'],
        ['界面连接超时。', 'Host UI connection timed out.'],
        ['界面连接失败。', 'Failed to connect to host UI.'],
        ['界面命令超时。', 'Host UI command timed out.'],
    ];

    function currentLang() {
        return settings.language === 'en' ? 'en' : 'zh-CN';
    }

    function t(key, vars) {
        const lang = currentLang();
        let text = I18N[lang]?.[key] ?? I18N['zh-CN'][key] ?? key;
        if (vars) {
            for (const [k, v] of Object.entries(vars)) {
                text = text.replaceAll('{' + k + '}', String(v));
            }
        }
        return text;
    }

    function localizeBackendText(text) {
        if (typeof text !== 'string' || !text || currentLang() !== 'en') return text || '';
        for (const [prefix, translated] of BACKEND_EN_MAP) {
            if (text === prefix || text.startsWith(prefix)) return translated;
        }
        return text;
    }

    function sliderLabelKey(id) {
        if (id.endsWith('Opacity') && id !== 'homeLogoOpacity') return 'slider_opacitySurface';
        if (id.endsWith('Blur')) return 'slider_blurSurface';
        return 'slider_' + id;
    }

    function applyI18nToTree(root) {
        if (!root) return;
        for (const el of root.querySelectorAll('[data-i18n]')) {
            el.textContent = t(el.dataset.i18n);
        }
        for (const el of root.querySelectorAll('[data-i18n-title]')) {
            el.title = t(el.dataset.i18nTitle);
        }
        for (const el of root.querySelectorAll('[data-i18n-aria]')) {
            el.setAttribute('aria-label', t(el.dataset.i18nAria));
        }
    }

    // --- Shared Helpers ---

    const find = selector => document.querySelector(selector);

    function safeHttpUrl(raw, fallback = DEFAULT_REPO_URL) {
        if (typeof raw !== 'string') return fallback;
        const trimmed = raw.trim();
        if (!trimmed) return fallback;
        try {
            const parsed = new URL(trimmed);
            if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
        } catch {}
        return fallback;
    }

    function sameValues(a, b) {
        return Object.keys(a).every(key => a[key] === b[key]);
    }

    async function sha256Hex(text) {
        if (!text) return '';
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
    }

    async function request(method = 'GET', input, path = '/api/settings') {
        const transport = window.sidecar?.fetch?.bind(window.sidecar) || fetch;
        const init = { method };
        if (input !== undefined) {
            init.headers = { 'Content-Type': 'application/json' };
            init.body = JSON.stringify(input);
        }
        const response = await transport(path, init);
        let result = null;
        try {
            result = await response.json();
        } catch {}
        if (!response.ok) {
            const errorText = (result && typeof result.error === 'string' && result.error)
                || t('errRequestHttp', { status: response.status });
            const error = new Error(errorText);
            error.status = response.status;
            error.code = (result && typeof result.code === 'string' && result.code)
                || (result && typeof result.error === 'string' && result.error)
                || undefined;
            error.detail = (result && typeof result.errorDetail === 'string' && result.errorDetail)
                || (result && typeof result.detail === 'string' && result.detail)
                || undefined;
            throw error;
        }
        if (result === null || typeof result !== 'object') {
            const error = new Error(t('errInvalidJson'));
            error.status = response.status;
            error.code = 'INVALID_JSON';
            throw error;
        }
        return result;
    }

    // --- DOM References & Template Hydration ---

    const pageRegions = [find('header'), find('main'), find('footer')].filter(Boolean);
    const previewStage = find('#preview');
    const dragStage = find('#drag-preview-stage');
    const stages = [previewStage, dragStage];
    const sampleTemplate = find('#sample-window-template');
    const hydratedStages = new Set();
    const wallpaperEls = [];

    const status = find('#status');
    const imageInput = find('#image');
    const imageInfo = find('#image-info');
    const imageThumbnail = find('#image-thumbnail');
    const chooseLabel = find('#choose-label');
    const retryLoad = find('#retry-load');
    const repairLaunch = find('#repair-launch');
    const discard = find('#discard');
    const save = find('#save');
    const enabledInput = find('#enabled');
    const themeSelect = find('#theme');
    const languageSelect = find('#language');
    const toggleLanguageBtn = find('#toggle-language');
    const removeBtn = find('#remove');
    const resetBtn = find('#reset');
    const modeLabel = find('#mode-label');
    const emptyHint = find('#empty');
    const sliders = [];
    const modes = [...document.querySelectorAll('[data-mode]')];
    const modeName = mode => t({ fill: 'modeFill', stretch: 'modeStretch', fit: 'modeFit', tile: 'modeTile' }[mode] || 'modeFit');
    const dragModal = find('#drag-preview-modal');
    const openDragPreviewBtns = [...document.querySelectorAll('[data-open-drag-preview]')];
    const closeDragPreview = find('#close-drag-preview');
    const dragPreviewMask = find('#drag-preview-mask');
    const dragPreviewReset = find('#drag-preview-reset');
    const dragPreviewMeta = find('#drag-preview-meta');
    const imageLightboxModal = find('#image-lightbox-modal');
    const imageLightboxStage = find('#image-lightbox-stage');
    const imageLightboxImg = find('#image-lightbox-img');
    const imageLightboxMeta = find('#image-lightbox-meta');
    const imageLightboxZoomBtn = find('#image-lightbox-zoom');
    const closeImageLightboxBtn = find('#close-image-lightbox');
    const selectedRowSyncedBar = find('#selected-row-synced-bar');
    const selectedRowIndependent = find('#selected-row-independent');
    const selectedRowUnsyncBtn = find('#selected-row-unsync');
    const selectedRowSyncBackBtn = find('#selected-row-sync-to-composer');
    const appLogoGlyph = find('#app-logo-preview .branding-glyph');
    const appLogoInput = find('#app-logo-input');
    const appLogoRemoveBtn = find('#app-logo-remove');
    const homeLogoGlyph = find('#home-logo-preview .branding-glyph');
    const homeLogoInput = find('#home-logo-input');
    const homeLogoCopyAppBtn = find('#home-logo-copy-app');
    const homeLogoRemoveBtn = find('#home-logo-remove');
    const homeLogoHiddenInput = find('#home-logo-hidden');
    const homeLogoMaskInput = find('#home-logo-mask');
    const iconLibraryPath = find('#icon-library-path');
    const iconLibraryGrid = find('#icon-library-grid');
    const iconLibraryEmpty = find('#icon-library-empty');
    const iconLibraryRefreshBtn = find('#icon-library-refresh');
    let iconLibraryLoaded = false;
    let iconLibraryBusy = false;
    let iconLibraryItems = [];
    let iconLibraryDir = '';
    const syncDialogInput = find('[data-sync-dialog-surfaces]');
    const surfaceBindings = SURFACES.map(surface => ({
        ...surface,
        layeredEl: surface.hasLayered ? find('#' + surface.slug + '-layered') : null,
        coverEl: find('#' + surface.slug + '-cover'),
    }));
    const colorBindings = SURFACES
        .filter(surface => surface.hasColors)
        .flatMap(({ prefix }) => [
            {
                key: prefix + 'OuterColor',
                inputEl: find('#' + prefix + 'OuterColor'),
                resetEl: find(`[data-reset-color="${prefix}OuterColor"]`),
                cover: () => settings[prefix + 'Cover'],
            },
            {
                key: prefix + 'InnerColor',
                inputEl: find('#' + prefix + 'InnerColor'),
                resetEl: find(`[data-reset-color="${prefix}InnerColor"]`),
                cover: () => settings[prefix + 'Cover'],
            },
        ]);

    const previewSheet = new CSSStyleSheet();
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, previewSheet];
    const systemTheme = matchMedia('(prefers-color-scheme: light)');
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const tabId = crypto.randomUUID();
    const channel = new BroadcastChannel('antigravity-ui-panel-sync');

    // --- Wallpaper Settings & Sync State ---

    let settings = normalize();
    let ready = false;
    let initFailed = false;
    let busy = false;
    let saving = false;
    let hasDraft = false;
    let revision = 0;
    let actionRevision = 0;
    let hostTheme;
    let hostThemeColor;
    let hostLayout;
    let previewImage;
    let brokenPreviewImage = '';
    let naturalWidth = 0;
    let naturalHeight = 0;
    let loadedImageEl = null;
    let detectedImageFor = '';
    let detectedImageColor = '';
    const serverMedia = {
        image: undefined,
        imageHash: undefined,
        appLogoImage: undefined,
        appLogoHash: undefined,
        homeLogoImage: undefined,
        homeLogoHash: undefined,
    };
    let previewTimer;
    let previewInFlight = false;
    let previewQueued = false;
    let keepStatusAfterPreview = false;
    let syncInFlight = false;
    let syncQueued = false;
    let syncToken = 0;
    let hasRuntimeNotice = false;
    let repairNoticeActive = false;
    let missingDebugPort = false;
    let repairingShortcuts = false;
    let operations = Promise.resolve();
    let lastMetricsKey = '';
    let lastPreviewCss = '';
    let lastSidebarAlpha = null;
    let lastAppLogoImage = null;
    let lastHomeLogoImage = null;
    let lastHomeLogoMask = null;
    let lastHomeLogoOpacity = null;
    let lastAppliedLang = null;
    let lastStatusSpec = null;
    let lastDragPreviewTrigger = null;
    let focusGroupTimer;
    const surfacePreviewCache = new WeakMap();
    const stageDimensions = new WeakMap();
    let lastViewportSig = `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`;
    let resizeSyncTimer;
    let resizeFollowUpTimer;
    let dprMedia;
    let onDprChange;

    function isInteractionBusy() {
        return saving || previewInFlight || previewQueued || busy || Boolean(previewTimer);
    }

    function flushPendingSync() {
        if (syncQueued && ready && !syncInFlight && !isInteractionBusy()) {
            syncQueued = false;
            void syncFromServer();
        }
    }

    function applyRuntimeLayout(runtime) {
        if (!runtime) return;
        const nextLayout = runtime.layout ?? null;
        if (nextLayout && (!hostLayout || nextLayout.width !== hostLayout.width || nextLayout.height !== hostLayout.height)) {
            clearTimeout(resizeFollowUpTimer);
            resizeFollowUpTimer = undefined;
        }
        hostLayout = nextLayout;
        missingDebugPort = runtime.errorCode === 'MISSING_DEVTOOLS_PORT';
    }

    function recordServerMedia(result) {
        for (const { field, hashKey } of MEDIA_FIELDS) {
            if (result.settings && result.settings[field] !== undefined) {
                serverMedia[field] = result.settings[field];
            }
            if (result[hashKey] !== undefined) {
                serverMedia[hashKey] = result[hashKey];
                if (result[hashKey] === '') serverMedia[field] = '';
            }
        }
        applyRuntimeLayout(result.runtime);
    }

    async function hydrateCompactResponse(result, snapshot, omittedHashes) {
        if (!result?.settings || typeof result.settings !== 'object') return false;
        const resolved = { ...result.settings };
        for (const { field, hashKey } of MEDIA_FIELDS) {
            if (resolved[field] !== undefined) continue;
            const returnedHash = result[hashKey];
            if (returnedHash === '') {
                resolved[field] = '';
                continue;
            }
            if (returnedHash !== undefined && omittedHashes?.[field] !== undefined && returnedHash === omittedHashes[field]) {
                resolved[field] = snapshot[field];
                continue;
            }
            if (returnedHash !== undefined && serverMedia[field] !== undefined && returnedHash === serverMedia[hashKey]) {
                resolved[field] = serverMedia[field];
                continue;
            }
            if (returnedHash && snapshot && typeof snapshot[field] === 'string' && snapshot[field]) {
                if ((await sha256Hex(snapshot[field])) === returnedHash) {
                    resolved[field] = snapshot[field];
                    continue;
                }
            }
            return false;
        }
        result.settings = resolved;
        recordServerMedia(result);
        return true;
    }

    async function postSettings(path, snapshot) {
        const body = { ...snapshot, compactResponse: true };
        const omittedHashes = {};
        let omittedAny = false;
        for (const { field, hashKey } of MEDIA_FIELDS) {
            if (snapshot[field] === serverMedia[field] && serverMedia[hashKey] !== undefined) {
                body[field] = undefined;
                body[hashKey] = serverMedia[hashKey];
                omittedHashes[field] = serverMedia[hashKey];
                omittedAny = true;
            }
        }
        let result;
        let usedOmitted = omittedHashes;
        try {
            result = await request('POST', body, path);
        } catch (error) {
            if (!omittedAny || error.status !== 409 || error.code !== 'IMAGE_CACHE_MISS') throw error;
            usedOmitted = {};
            result = await request('POST', { ...snapshot, compactResponse: true }, path);
        }
        const hydrated = await hydrateCompactResponse(result, snapshot, usedOmitted);
        if (!hydrated) {
            applyRuntimeLayout(result.runtime);
            return { ...result, compactMismatch: true };
        }
        return result;
    }

    function enqueue(operation) {
        const result = operations.then(operation);
        operations = result.catch(() => {});
        return result;
    }

    function message(text = '', error = false, runtimeNotice = false, { sticky = false, spec = null } = {}) {
        hasRuntimeNotice = runtimeNotice;
        repairNoticeActive = sticky;
        lastStatusSpec = spec;
        status.textContent = text;
        status.classList.toggle('error', error);
    }

    function setLocalizedMessage(key, vars, error = false, runtimeNotice = false, options = {}) {
        const rendered = key ? t(key, vars) : '';
        message(rendered, error, runtimeNotice, { ...options, spec: key ? { key, vars, error, runtimeNotice, sticky: Boolean(options.sticky) } : null });
    }

    function setRuntimeErrorMessage(rawError, { draftPrefix = false, error = false, sticky = false } = {}) {
        const localized = localizeBackendText(rawError);
        const text = draftPrefix
            ? (localized ? t('statusDraftWithErr', { err: localized }) : t('statusDraft'))
            : localized;
        message(text, error, true, { sticky, spec: { rawError, draftPrefix, error, runtimeNotice: true, sticky } });
    }

    function applyLanguage(force = false) {
        const lang = currentLang();
        if (!force && lang === lastAppliedLang) return;
        lastAppliedLang = lang;
        document.documentElement.lang = lang;
        applyI18nToTree(document);
        toggleLanguageBtn.textContent = t('switchLangBtn');
        toggleLanguageBtn.title = t('switchLangTitle');
        toggleLanguageBtn.setAttribute('aria-label', t('switchLangTitle'));
        const resetTitle = t('sliderResetTitle');
        for (const slider of sliders) {
            const labelText = t(sliderLabelKey(slider.id));
            slider.labelEl.textContent = labelText;
            slider.input.title = resetTitle;
            slider.number.setAttribute('aria-label', labelText + ' ' + slider.unit);
        }
        chooseLabel.textContent = previewImage ? t('changeImage') : t('chooseImage');
        if (!previewImage) {
            imageInfo.textContent = 'PNG / JPG / WebP';
        } else if (brokenPreviewImage === previewImage) {
            imageInfo.textContent = t('imageDecodeFailedShort');
        } else if (!loadedImageEl) {
            imageInfo.textContent = t('imageReading');
        }
        if (lastStatusSpec) {
            const spec = lastStatusSpec;
            if (spec.rawError !== undefined) {
                setRuntimeErrorMessage(spec.rawError, spec);
            } else if (spec.key) {
                const vars = spec.vars && spec.rawErr !== undefined
                    ? { ...spec.vars, err: localizeBackendText(spec.rawErr) }
                    : spec.vars;
                setLocalizedMessage(spec.key, vars, spec.error, spec.runtimeNotice, { sticky: spec.sticky });
                if (spec.rawErr !== undefined && lastStatusSpec) lastStatusSpec.rawErr = spec.rawErr;
            }
        }
        if (iconLibraryLoaded) renderIconLibrary();
        if (imageLightboxImg) imageLightboxImg.alt = t('lightboxImageAlt');
        if (imageLightboxZoomBtn && imageLightboxStage) {
            imageLightboxZoomBtn.textContent = imageLightboxStage.dataset.zoom === 'actual'
                ? t('lightboxFitWindow')
                : t('lightboxActualSize');
        }
        updateController?.refreshLocale?.();
    }

    function schedulePreview() {
        if (saving || previewInFlight) {
            previewQueued = true;
            return;
        }
        if (previewTimer) return;
        previewTimer = setTimeout(() => {
            previewTimer = undefined;
            flushPreview();
        }, 16);
    }

    function flushPreview() {
        clearTimeout(previewTimer);
        previewTimer = undefined;
        if (previewInFlight) {
            previewQueued = true;
            return;
        }
        previewInFlight = true;
        let submitted;
        const preserveStatus = keepStatusAfterPreview;
        keepStatusAfterPreview = false;
        void enqueue(async () => {
            if (saving && revision === actionRevision) return;
            previewQueued = false;
            submitted = revision;
            const snapshot = { ...settings };
            const result = await postSettings('/api/preview', snapshot);
            if (result.compactMismatch) {
                syncQueued = true;
                return;
            }
            if (submitted !== revision || saving) return;
            hasDraft = result.hasDraft;
            render();
            const runtimeError = Boolean(result.runtime.error);
            if (runtimeError) {
                const err = localizeBackendText(result.runtime.error);
                message(t('statusPreviewFailed', { err }), true, true, { spec: { key: 'statusPreviewFailed', vars: { err }, rawErr: result.runtime.error, error: true, runtimeNotice: true, sticky: false } });
            } else if (!repairNoticeActive && !preserveStatus) {
                if (hasDraft) setLocalizedMessage('statusDraft', null, false, false);
                else message('', false, false);
            }
            broadcastState();
        }).catch(error => {
            if (submitted === revision && !saving) {
                if (!preserveStatus) {
                    const err = localizeBackendText(error.message);
                    message(t('statusPreviewFailed', { err }), true, false, { spec: { key: 'statusPreviewFailed', vars: { err }, rawErr: error.message, error: true, runtimeNotice: false, sticky: false } });
                }
                broadcastState();
            }
        }).finally(() => {
            previewInFlight = false;
            if (previewQueued && !saving) {
                previewQueued = false;
                flushPreview();
            } else {
                flushPendingSync();
            }
        });
    }

    function broadcastState() {
        const payloadSettings = { ...settings };
        const hashes = {};
        for (const { field, hashKey, serverHashKey } of MEDIA_FIELDS) {
            const canOmit = settings[field] === serverMedia[field] && serverMedia[hashKey] !== undefined;
            if (canOmit) {
                payloadSettings[field] = undefined;
                hashes[hashKey] = serverMedia[hashKey];
            }
            hashes[serverHashKey] = serverMedia[hashKey];
        }
        channel.postMessage({
            source: tabId,
            settings: payloadSettings,
            ...hashes,
            hasDraft,
            hostLayout,
            missingDebugPort,
            statusText: status.textContent,
            statusError: status.classList.contains('error'),
            hasRuntimeNotice,
        });
    }

    function applyIncomingState(msg, resolvedMedia) {
        const nextSettings = normalize({ ...msg.settings, ...resolvedMedia });
        clearTimeout(previewTimer);
        previewTimer = undefined;
        previewQueued = false;
        keepStatusAfterPreview = false;
        syncQueued = false;
        hostLayout = msg.hostLayout ?? null;
        missingDebugPort = Boolean(msg.missingDebugPort);
        settings = nextSettings;
        for (const { field, hashKey, serverHashKey } of MEDIA_FIELDS) {
            const incomingServerHash = msg[serverHashKey];
            if (incomingServerHash === '') {
                serverMedia[field] = '';
                serverMedia[hashKey] = '';
            } else if (incomingServerHash !== undefined && (incomingServerHash === msg[hashKey] || msg.settings[field] === undefined)) {
                serverMedia[field] = resolvedMedia[field];
                serverMedia[hashKey] = incomingServerHash;
            }
        }
        hasDraft = Boolean(msg.hasDraft);
        revision++;
        message(msg.statusText || '', Boolean(msg.statusError), Boolean(msg.hasRuntimeNotice));
        render();
    }

    async function applyBroadcast(msg) {
        if (!msg.settings || typeof msg.settings !== 'object') throw new Error('Invalid broadcast payload');
        const token = ++syncToken;
        const startRevision = revision;
        const resolvedMedia = {};
        for (const { field, hashKey } of MEDIA_FIELDS) {
            if (msg.settings[field] !== undefined) {
                resolvedMedia[field] = msg.settings[field];
                continue;
            }
            if (msg[hashKey] === '') {
                resolvedMedia[field] = '';
                continue;
            }
            if (msg[hashKey] !== undefined && msg[hashKey] === serverMedia[hashKey] && serverMedia[field] !== undefined) {
                resolvedMedia[field] = serverMedia[field];
                continue;
            }
            if (msg[hashKey] && settings[field]) {
                const matched = (await sha256Hex(settings[field])) === msg[hashKey];
                if (token !== syncToken || revision !== startRevision || isInteractionBusy()) return;
                if (matched) {
                    resolvedMedia[field] = settings[field];
                    continue;
                }
            }
            if (token === syncToken) void syncFromServer();
            return;
        }
        applyIncomingState(msg, resolvedMedia);
    }

    channel.addEventListener('message', event => {
        const msg = event.data;
        if (!msg || msg.source === tabId || !ready || isInteractionBusy()) return;
        void applyBroadcast(msg).catch(() => {
            if (ready && !isInteractionBusy()) void syncFromServer();
        });
    });

    // --- Host Theme & Layout Geometry ---

    function parseAlpha(raw) {
        if (raw === undefined) return 1;
        const value = raw.endsWith('%') ? Number(raw.slice(0, -1)) / 100 : Number(raw);
        return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : NaN;
    }

    function parseRgbChannel(raw) {
        const value = raw.endsWith('%') ? Number(raw.slice(0, -1)) * 2.55 : Number(raw);
        return Number.isFinite(value) ? value : NaN;
    }

    function parseRgb(resolved) {
        const comma = resolved.match(/^rgba?\(\s*([\d.]+%?)\s*,\s*([\d.]+%?)\s*,\s*([\d.]+%?)(?:\s*,\s*([\d.eE+-]+%?))?\s*\)$/i);
        if (comma) {
            const channels = [parseRgbChannel(comma[1]), parseRgbChannel(comma[2]), parseRgbChannel(comma[3]), parseAlpha(comma[4])];
            return channels.every(Number.isFinite) ? channels : null;
        }
        const space = resolved.match(/^rgba?\(\s*([\d.]+%?)\s+([\d.]+%?)\s+([\d.]+%?)(?:\s*\/\s*([\d.eE+-]+%?))?\s*\)$/i);
        if (space) {
            const channels = [parseRgbChannel(space[1]), parseRgbChannel(space[2]), parseRgbChannel(space[3]), parseAlpha(space[4])];
            return channels.every(Number.isFinite) ? channels : null;
        }
        const srgb = resolved.match(/^color\(\s*srgb\s+([\d.eE+-]+)\s+([\d.eE+-]+)\s+([\d.eE+-]+)(?:\s*\/\s*([\d.eE+-]+%?))?\s*\)$/i);
        if (srgb) {
            const channels = [Number(srgb[1]) * 255, Number(srgb[2]) * 255, Number(srgb[3]) * 255, parseAlpha(srgb[4])];
            return channels.every(Number.isFinite) ? channels : null;
        }
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.clearRect(0, 0, 1, 1);
        ctx.fillStyle = resolved;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a / 255];
    }

    function updateHostTheme(vars) {
        const style = getComputedStyle(document.documentElement);
        const color = vars?.['--color-background'] || vars?.['--background'] ||
            style.getPropertyValue('--color-background').trim() || style.getPropertyValue('--background').trim();
        if (!color || color === hostThemeColor) return;
        const probe = document.createElement('span');
        probe.style.color = color;
        if (!probe.style.color) return;
        document.body.append(probe);
        const resolved = getComputedStyle(probe).color;
        probe.remove();
        const channels = parseRgb(resolved);
        if (!channels) return;
        const [r, g, b, a] = channels;
        if (a <= 0) return;
        hostThemeColor = color;
        hostTheme = (r * .2126 + g * .7152 + b * .0722) > 150 ? 'light' : 'dark';
    }

    function applyTheme() {
        document.documentElement.dataset.theme = settings.theme === 'system'
            ? hostTheme || (systemTheme.matches ? 'light' : 'dark')
            : settings.theme;
    }
    systemTheme.addEventListener('change', applyTheme);
    window.addEventListener('message', event => {
        if (event.source !== window.parent || event.data?.type !== 'theme-change') return;
        updateHostTheme(event.data.payload?.cssVariables);
        applyTheme();
    });

    const minScale = (mode = settings.mode) => typeof appearanceMinScale === 'function'
        ? appearanceMinScale(mode)
        : (mode === 'tile' ? controls.scale.min : 100);
    const effectiveScale = () => Math.max(minScale(), settings.scale);
    const canOpenDragPreview = () => ready && !busy && settings.enabled && Boolean(settings.image);
    const canDragWallpaper = () => canOpenDragPreview() && !dragModal.hidden;

    function hostMetrics() {
        const width = Number.isFinite(hostLayout?.width) && hostLayout.width > 0 ? hostLayout.width : 1920;
        const height = Number.isFinite(hostLayout?.height) && hostLayout.height > 0 ? hostLayout.height : 1032;
        const embeddedPanel = window.parent !== window && window.innerWidth > 0;
        const rawLeft = Number.isFinite(hostLayout?.leftPct) ? hostLayout.leftPct : 13.33;
        const rawRight = embeddedPanel
            ? +(window.innerWidth / width * 100).toFixed(2)
            : (Number.isFinite(hostLayout?.rightPct) ? hostLayout.rightPct : 39.01);
        let leftPct = Math.max(0, Math.min(80, rawLeft));
        let rightPct = Math.max(0, Math.min(80, rawRight));
        if (leftPct + rightPct > 90) {
            const factor = 90 / (leftPct + rightPct);
            leftPct = +(leftPct * factor).toFixed(2);
            rightPct = +(rightPct * factor).toFixed(2);
        }
        const titlebarPct = Number.isFinite(hostLayout?.titlebarPct) ? Math.max(0, Math.min(20, hostLayout.titlebarPct)) : 3.39;
        const tabStripPct = Number.isFinite(hostLayout?.tabStripPct) ? Math.max(0, Math.min(20, hostLayout.tabStripPct)) : 4.01;
        return { width, height, titlebarPct, leftPct, rightPct, tabStripPct };
    }

    function dragSpan(stage, overrideW, overrideH) {
        const metrics = hostMetrics();
        const cached = stageDimensions.get(stage);
        const w = overrideW ?? cached?.w ?? stage.clientWidth;
        const h = overrideH ?? cached?.h ?? (stage.clientHeight || (w * metrics.height / metrics.width));
        if (!w || !h) return { dx: 0, dy: 0 };
        const s = effectiveScale() / 100;
        let w0 = w;
        let h0 = h;
        if (settings.mode !== 'stretch') {
            const iw = naturalWidth || settings.imageWidth || 512;
            const ih = naturalHeight || settings.imageHeight || 512;
            const ri = iw / ih;
            if (settings.mode === 'fill') {
                w0 = Math.max(w, h * ri);
                h0 = Math.max(h, w / ri);
            } else if (settings.mode === 'tile') {
                w0 = 0.5 * w + 0.5 * h * ri;
                h0 = w0 / ri;
            } else {
                w0 = Math.min(w, h * ri);
                h0 = Math.min(h, w / ri);
            }
        }
        return { dx: w - s * w0, dy: h - s * h0 };
    }

    // --- Render ---

    const mixColor = (color, alpha) => 'color-mix(in srgb,' + color + ' ' + alpha + '%,transparent)';

    function setSurfacePreview(frame, ratio, item) {
        const cover = settings[item.prefix + 'Cover'];
        const opacity = settings[item.prefix + 'Opacity'];
        const blur = settings[item.prefix + 'Blur'];
        const outerColor = item.hasColors ? settings[item.prefix + 'OuterColor'] : '';
        const innerColor = item.hasColors ? settings[item.prefix + 'InnerColor'] : '';
        const activeLayered = item.hasLayered ? (!settings.enabled || settings[item.prefix + 'Layered']) : false;
        const blurPx = settings.enabled && cover && blur > 0 && ratio > 0 ? blur * ratio : 0;
        let frameCache = surfacePreviewCache.get(frame);
        if (!frameCache) {
            frameCache = new Map();
            surfacePreviewCache.set(frame, frameCache);
        }
        const sig = `${settings.enabled ? 1 : 0}|${cover ? 1 : 0}|${opacity}|${blurPx}|${outerColor}|${innerColor}|${activeLayered ? 1 : 0}`;
        if (frameCache.get(item.prefix) === sig) return;
        frameCache.set(item.prefix, sig);
        const alpha = !settings.enabled ? 100 : (cover ? opacity : 0);
        const outerBgValue = (!settings.enabled || cover) ? mixColor((settings.enabled && outerColor) || item.defaultOuter, alpha) : 'transparent';
        const innerValue = (!settings.enabled || cover) ? mixColor((settings.enabled && innerColor) || (item.hasLayered && !activeLayered ? 'var(--ag-ui-page)' : item.defaultInner), alpha) : 'transparent';
        const outerValue = (!settings.enabled || !cover || !outerColor) ? 'var(--ag-ui-border)' : mixColor(outerColor, alpha);
        const backdropValue = blurPx > 0 ? 'blur(' + blurPx + 'px)' : 'none';
        const applyTarget = target => {
            if (target.attr) frame.dataset[target.attr] = String(activeLayered);
            if (target.outerBgVar) frame.style.setProperty(target.outerBgVar, outerBgValue);
            if (target.innerVar) frame.style.setProperty(target.innerVar, innerValue);
            if (target.outerVar) frame.style.setProperty(target.outerVar, outerValue);
            if (target.backdropVar) frame.style.setProperty(target.backdropVar, backdropValue);
        };
        applyTarget(item);
        if (item.mirrorPreview) applyTarget(item.mirrorPreview);
    }

    function detectImageEdgeColor(source, srcW = source?.naturalWidth || source?.width, srcH = source?.naturalHeight || source?.height) {
        if (!extractCanvasBorderColor || !srcW || !srcH) return null;
        const ratio = Math.min(1, 512 / Math.max(srcW, srcH));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(srcW * ratio));
        canvas.height = Math.max(1, Math.round(srcH * ratio));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        return extractCanvasBorderColor(ctx, canvas.width, canvas.height);
    }

    function canvasToDataUrl(canvas, type, quality) {
        return new Promise((resolve, reject) => {
            canvas.toBlob(blob => {
                if (!blob) {
                    reject(new Error(t('errEncodeImage')));
                    return;
                }
                const reader = new FileReader();
                reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
                reader.onerror = () => reject(reader.error || new Error(t('errEncodeImage')));
                reader.readAsDataURL(blob);
            }, type, quality);
        });
    }

    function ensureTileEdgeColor() {
        if (settings.mode !== 'tile' || !settings.image || settings.imageColor ||
            detectedImageFor === settings.image || !loadedImageEl) {
            return false;
        }
        const detected = detectImageEdgeColor(loadedImageEl);
        if (detected === null) return false;
        detectedImageColor = detected;
        detectedImageFor = settings.image;
        if (detectedImageColor) {
            settings.imageColor = detectedImageColor;
            return true;
        }
        return false;
    }

    function render() {
        // Batch layout reads before style writes to avoid forced reflow interleaving.
        let stageWidths = stages.map(frame => frame.clientWidth);
        let span = !dragModal.hidden ? dragSpan(dragStage) : null;
        const locked = !ready || busy;
        const actionLocked = locked || saving;
        status.dataset.state = !ready ? 'loading' : hasDraft ? 'draft' : 'saved';
        syncIconLibraryButtons();
        const draggable = canDragWallpaper();
        enabledInput.checked = settings.enabled;
        enabledInput.disabled = locked;
        themeSelect.value = settings.theme;
        themeSelect.disabled = locked;
        languageSelect.value = currentLang();
        languageSelect.disabled = locked;
        toggleLanguageBtn.disabled = locked;
        applyLanguage();
        syncDialogInput.checked = settings.syncDialogSurfaces;
        syncDialogInput.disabled = locked;
        selectedRowSyncedBar.hidden = !settings.syncDialogSurfaces;
        selectedRowIndependent.hidden = settings.syncDialogSurfaces;
        selectedRowUnsyncBtn.disabled = locked;
        selectedRowSyncBackBtn.disabled = locked;
        for (const { prefix, layeredEl, coverEl } of surfaceBindings) {
            if (layeredEl) {
                layeredEl.checked = settings[prefix + 'Layered'];
                layeredEl.disabled = locked;
            }
            coverEl.checked = settings[prefix + 'Cover'];
            coverEl.disabled = locked;
        }
        for (const binding of colorBindings) {
            binding.inputEl.value = settings[binding.key] || '#131313';
            binding.inputEl.disabled = locked || !binding.cover();
            binding.resetEl.disabled = locked || !binding.cover() || !settings[binding.key];
        }
        const sidebarAlpha = !settings.enabled ? 100 : (settings.sidebarCover ? settings.sidebarOpacity : 0);
        if (sidebarAlpha !== lastSidebarAlpha) {
            lastSidebarAlpha = sidebarAlpha;
            document.documentElement.style.setProperty('--ag-ui-sidebar-alpha', sidebarAlpha + '%');
        }
        imageInput.disabled = actionLocked;
        imageThumbnail.disabled = !settings.image || brokenPreviewImage === settings.image;
        removeBtn.disabled = actionLocked || !settings.image;
        appLogoInput.disabled = actionLocked;
        appLogoRemoveBtn.disabled = actionLocked || !settings.appLogoImage;
        homeLogoInput.disabled = actionLocked || settings.homeLogoHidden;
        homeLogoCopyAppBtn.disabled = actionLocked || settings.homeLogoHidden || !settings.appLogoImage || settings.homeLogoImage === settings.appLogoImage;
        homeLogoRemoveBtn.disabled = actionLocked || !settings.homeLogoImage;
        homeLogoHiddenInput.checked = settings.homeLogoHidden;
        homeLogoHiddenInput.disabled = locked;
        homeLogoMaskInput.checked = settings.homeLogoMask;
        homeLogoMaskInput.disabled = locked || settings.homeLogoHidden;
        if (settings.appLogoImage !== lastAppLogoImage) {
            lastAppLogoImage = settings.appLogoImage;
            appLogoGlyph.style.setProperty('--logo-mask', settings.appLogoImage ? 'url("' + settings.appLogoImage + '")' : DEFAULT_LOGO_MASK_URL);
        }
        if (settings.homeLogoImage !== lastHomeLogoImage) {
            lastHomeLogoImage = settings.homeLogoImage;
            homeLogoGlyph.style.setProperty('--logo-mask', settings.homeLogoImage ? 'url("' + settings.homeLogoImage + '")' : DEFAULT_LOGO_MASK_URL);
        }
        if (settings.homeLogoMask !== lastHomeLogoMask) {
            lastHomeLogoMask = settings.homeLogoMask;
            homeLogoGlyph.dataset.mask = String(settings.homeLogoMask);
        }
        const nextHomeOpacity = settings.homeLogoHidden ? '0' : String(settings.homeLogoOpacity / 100);
        if (nextHomeOpacity !== lastHomeLogoOpacity) {
            lastHomeLogoOpacity = nextHomeOpacity;
            homeLogoGlyph.style.opacity = nextHomeOpacity;
        }
        resetBtn.disabled = locked;
        const dragPreviewDisabled = locked || !settings.enabled || !settings.image;
        for (const btn of openDragPreviewBtns) btn.disabled = dragPreviewDisabled;
        dragPreviewReset.disabled = locked;
        dragPreviewMask.disabled = locked;
        if (!dragModal.hidden && (!settings.enabled || !settings.image)) closeModal();
        if (!imageLightboxModal.hidden) {
            if (!settings.image || brokenPreviewImage === settings.image) {
                closeImageLightbox();
            } else {
                if (imageLightboxImg.getAttribute('src') !== settings.image) imageLightboxImg.src = settings.image;
                imageLightboxMeta.textContent = imageInfo.textContent;
            }
        }
        retryLoad.hidden = ready || !initFailed;
        retryLoad.disabled = syncInFlight;
        repairLaunch.hidden = !missingDebugPort;
        repairLaunch.disabled = actionLocked || repairingShortcuts;
        discard.disabled = actionLocked || !hasDraft;
        save.disabled = actionLocked;
        modeLabel.textContent = modeName(settings.mode);
        emptyHint.hidden = Boolean(settings.image) && brokenPreviewImage !== settings.image;
        for (const button of modes) {
            button.disabled = locked;
            button.setAttribute('aria-pressed', String(button.dataset.mode === settings.mode));
        }
        const currentMinScale = minScale();
        for (const { id, input, number, getValue, isDisabled } of sliders) {
            if (id === 'scale' && input.min !== String(currentMinScale)) input.min = number.min = currentMinScale;
            const value = getValue();
            if (input.valueAsNumber !== value) input.value = value;
            if (number !== document.activeElement && number.valueAsNumber !== value) number.value = value;
            const disabled = locked || isDisabled();
            if (input.disabled !== disabled) input.disabled = number.disabled = disabled;
        }
        if (previewImage !== settings.image) {
            previewImage = settings.image;
            chooseLabel.textContent = previewImage ? t('changeImage') : t('chooseImage');
            imageInfo.textContent = previewImage ? t('imageReading') : 'PNG / JPG / WebP';
            imageThumbnail.replaceChildren();
            brokenPreviewImage = '';
            const bg = previewImage ? 'url("' + previewImage + '")' : 'none';
            for (const wp of wallpaperEls) wp.style.setProperty('--image', bg);
            naturalWidth = 0;
            naturalHeight = 0;
            loadedImageEl = null;
            for (const frame of stages) frame.style.removeProperty('--ag-ui-image-aspect');
            if (!previewImage) {
                detectedImageFor = '';
                detectedImageColor = '';
            }
            if (previewImage) {
                const captured = previewImage;
                const img = new Image();
                img.onload = () => {
                    if (previewImage === captured) {
                        brokenPreviewImage = '';
                        naturalWidth = img.naturalWidth;
                        naturalHeight = img.naturalHeight;
                        loadedImageEl = img;
                        img.alt = '';
                        imageThumbnail.replaceChildren(img);
                        const format = captured.slice(11, captured.indexOf(';')).toUpperCase();
                        const bytes = (captured.length - captured.indexOf(',') - 1) * 3 / 4 -
                            (captured.endsWith('==') ? 2 : captured.endsWith('=') ? 1 : 0);
                        const size = bytes >= 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
                        imageInfo.textContent = naturalWidth + ' × ' + naturalHeight + ' · ' + (format === 'WEBP' ? 'WebP' : format) + ' · ' + size;
                        if (!imageLightboxModal.hidden) imageLightboxMeta.textContent = imageInfo.textContent;
                        if (naturalWidth > 0 && naturalHeight > 0) {
                            const aspect = String(Number((naturalWidth / naturalHeight).toFixed(6)));
                            for (const frame of stages) frame.style.setProperty('--ag-ui-image-aspect', aspect);
                        }
                        if (ensureTileEdgeColor() && ready && !busy && !saving) {
                            changed();
                            return;
                        }
                        if (!dragModal.hidden) render();
                    }
                };
                img.onerror = () => {
                    if (previewImage === captured) {
                        brokenPreviewImage = captured;
                        imageInfo.textContent = t('imageDecodeFailedShort');
                        loadedImageEl = null;
                        for (const frame of stages) frame.style.removeProperty('--ag-ui-image-aspect');
                        for (const wp of wallpaperEls) wp.style.setProperty('--image', 'none');
                        emptyHint.hidden = false;
                        setLocalizedMessage('imageDecodeFailedMsg', null, true);
                    }
                };
                img.src = captured;
            }
        }

        const metrics = hostMetrics();
        const metricsKey = [metrics.width, metrics.height, metrics.titlebarPct, metrics.leftPct, metrics.rightPct, metrics.tabStripPct].join('|');
        if (metricsKey !== lastMetricsKey) {
            lastMetricsKey = metricsKey;
            const aspect = metrics.width + ' / ' + metrics.height;
            const aspectNum = String(metrics.width / metrics.height);
            const inlineLeftPct = metrics.leftPct === 0 ? 0 : Math.max(15, Math.min(18, metrics.leftPct));
            const inlineRightPct = metrics.rightPct === 0 ? 0 : Math.max(26, Math.min(36, metrics.rightPct));
            const inlineTitlebarPct = Math.max(5.8, Math.min(8, metrics.titlebarPct || 6.2));
            const inlineTabStripPct = Math.max(6.2, Math.min(8.5, metrics.tabStripPct || 6.8));
            const dragTitlebarPct = Math.max(4.8, metrics.titlebarPct);
            const dragTabStripPct = Math.max(5.5, metrics.tabStripPct);
            for (const frame of stages) {
                const isInline = frame === previewStage;
                frame.style.setProperty('--ag-host-aspect', aspect);
                frame.style.setProperty('--ag-host-aspect-num', aspectNum);
                frame.style.setProperty('--ag-host-titlebar', (isInline ? inlineTitlebarPct : dragTitlebarPct) + '%');
                frame.style.setProperty('--ag-host-left', (isInline ? inlineLeftPct : metrics.leftPct) + '%');
                frame.style.setProperty('--ag-host-right', (isInline ? inlineRightPct : metrics.rightPct) + '%');
                frame.style.setProperty('--ag-host-tab-strip', (isInline ? inlineTabStripPct : dragTabStripPct) + '%');
                stageDimensions.delete(frame);
            }
            stageWidths = stages.map(frame => frame.clientWidth);
            span = !dragModal.hidden ? dragSpan(dragStage, stageWidths[1]) : null;
        }

        const rules = [];
        const css = wallpaperStyle(
            naturalWidth > 0 && naturalHeight > 0
                ? { ...settings, imageWidth: naturalWidth, imageHeight: naturalHeight }
                : settings,
            'var(--image)'
        );
        for (let i = 0; i < stages.length; i++) {
            const frame = stages[i];
            if (!hydratedStages.has(frame)) continue;
            const width = stageWidths[i];
            if (!width) continue;
            const ratio = width / metrics.width;
            for (const item of SURFACES) setSurfacePreview(frame, ratio, item);
            if (css) rules.push('#' + frame.id + ' .wallpaper {' + css + '}');
        }
        dragStage.dataset.draggable = String(draggable);
        const nextPreviewCss = rules.join('\n');
        if (nextPreviewCss !== lastPreviewCss) {
            lastPreviewCss = nextPreviewCss;
            previewSheet.replaceSync(nextPreviewCss);
        }
        const scaleRangeText = currentMinScale + '%–' + controls.scale.max + '%';
        const lockedHint = span && (Math.abs(span.dx) <= 0.5 || Math.abs(span.dy) <= 0.5)
            ? (settings.mode === 'tile'
                ? t('dragMetaTileHint', { range: scaleRangeText })
                : t('dragMetaZoomHint', { range: scaleRangeText }))
            : t('dragMetaRange', { range: scaleRangeText });
        dragPreviewMeta.textContent = t('dragMetaBase', { x: settings.x, y: settings.y, scale: effectiveScale() }) + lockedHint;
        applyTheme();
    }

    let onDragStageResize;
    const stageObserver = new ResizeObserver(entries => {
        for (const entry of entries) {
            const w = entry.target.clientWidth;
            const h = entry.target.clientHeight;
            if (w > 0 && h > 0) stageDimensions.set(entry.target, { w, h });
            else stageDimensions.delete(entry.target);
            if (entry.target === dragStage && onDragStageResize) onDragStageResize();
        }
        render();
    });
    function ensureStageHydrated(stage) {
        if (!stage || hydratedStages.has(stage)) return;
        hydratedStages.add(stage);
        if (sampleTemplate) {
            stage.prepend(sampleTemplate.content.cloneNode(true));
            applyI18nToTree(stage);
        }
        const wp = stage.querySelector('.wallpaper');
        if (wp) {
            wallpaperEls.push(wp);
            wp.style.setProperty('--image', previewImage && brokenPreviewImage !== previewImage ? 'url("' + previewImage + '")' : 'none');
        }
        if (naturalWidth > 0 && naturalHeight > 0) {
            stage.style.setProperty('--ag-ui-image-aspect', String(Number((naturalWidth / naturalHeight).toFixed(6))));
        }
        lastMetricsKey = '';
        stageObserver.observe(stage);
    }

    function changed() {
        if (settings.mode === 'tile' && settings.image && !settings.imageColor) {
            if (detectedImageFor === settings.image && detectedImageColor) {
                settings.imageColor = detectedImageColor;
            } else {
                ensureTileEdgeColor();
            }
        }
        syncQueued = false;
        keepStatusAfterPreview = false;
        hasDraft = true;
        revision++;
        render();
        broadcastState();
        schedulePreview();
    }

    // --- Settings Category Tabs ---

    function initCategoryTabs() {
        const categoryBar = find('.category-bar');
        const tablist = find('#category-tabs');
        const panelsWrap = find('.settings-panels');
        const tabs = [...document.querySelectorAll('.category-tab[role="tab"]')];
        const panels = [...document.querySelectorAll('.settings-panel[role="tabpanel"]')];
        const prevBtn = find('.category-nav[data-scroll-dir="-1"]');
        const nextBtn = find('.category-nav[data-scroll-dir="1"]');
        if (!categoryBar || !tablist || !tabs.length) return { activate() {}, cleanup() {} };

        const panelById = new Map(panels.map(panel => [panel.dataset.category, panel]));
        let onTabChange = null;
        let activeId = tabs.find(tab => tab.getAttribute('aria-selected') === 'true')?.dataset.category || tabs[0].dataset.category;
        let suppressClick = false;
        let drag;

        function updateScrollState() {
            const maxScroll = Math.max(0, tablist.scrollWidth - tablist.clientWidth);
            const hasOverflow = maxScroll > 2;
            const canLeft = hasOverflow && tablist.scrollLeft > 2;
            const canRight = hasOverflow && tablist.scrollLeft < maxScroll - 2;
            tablist.dataset.canScrollLeft = String(canLeft);
            tablist.dataset.canScrollRight = String(canRight);
            if (prevBtn) {
                prevBtn.hidden = !hasOverflow;
                prevBtn.disabled = !canLeft;
            }
            if (nextBtn) {
                nextBtn.hidden = !hasOverflow;
                nextBtn.disabled = !canRight;
            }
        }

        function activate(id, { focus = false, scroll = true } = {}) {
            const targetTab = tabs.find(tab => tab.dataset.category === id);
            if (!targetTab || !panelById.has(id)) return;
            activeId = id;
            for (const tab of tabs) {
                const selected = tab === targetTab;
                tab.setAttribute('aria-selected', String(selected));
                tab.tabIndex = selected ? 0 : -1;
            }
            for (const panel of panels) {
                panel.hidden = panel.dataset.category !== id;
            }
            if (panelsWrap) panelsWrap.scrollTop = 0;
            if (scroll) {
                targetTab.scrollIntoView({
                    block: 'nearest',
                    inline: 'center',
                    behavior: reducedMotion.matches ? 'auto' : 'smooth',
                });
            }
            if (focus) targetTab.focus();
            updateScrollState();
            onTabChange?.(id);
        }

        for (const tab of tabs) {
            tab.addEventListener('click', () => {
                if (suppressClick) {
                    suppressClick = false;
                    return;
                }
                activate(tab.dataset.category);
            });
        }

        tablist.addEventListener('keydown', event => {
            const currentIndex = tabs.findIndex(tab => tab.dataset.category === activeId);
            if (currentIndex < 0) return;
            let nextIndex = -1;
            if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
            else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
            else if (event.key === 'Home') nextIndex = 0;
            else if (event.key === 'End') nextIndex = tabs.length - 1;
            if (nextIndex >= 0) {
                event.preventDefault();
                activate(tabs[nextIndex].dataset.category, { focus: true });
            }
        });

        categoryBar.addEventListener('wheel', event => {
            if (tablist.scrollWidth <= tablist.clientWidth + 1) return;
            const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : 0;
            if (!delta) return;
            event.preventDefault();
            tablist.scrollLeft += delta;
            updateScrollState();
        }, { passive: false });

        for (const navBtn of [prevBtn, nextBtn]) {
            if (!navBtn) continue;
            navBtn.addEventListener('click', () => {
                const dir = Number(navBtn.dataset.scrollDir) || 1;
                const step = Math.max(120, Math.round(tablist.clientWidth * 0.65));
                tablist.scrollBy({ left: dir * step, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
            });
        }

        const endDrag = () => {
            if (!drag) return;
            const { pointerId, moved } = drag;
            drag = undefined;
            delete tablist.dataset.dragging;
            if (tablist.hasPointerCapture?.(pointerId)) tablist.releasePointerCapture?.(pointerId);
            if (moved) {
                suppressClick = true;
                requestAnimationFrame(() => { suppressClick = false; });
            }
        };

        tablist.addEventListener('pointerdown', event => {
            if (event.button !== 0 || event.pointerType !== 'mouse') return;
            if (tablist.scrollWidth <= tablist.clientWidth + 2) return;
            drag = {
                pointerId: event.pointerId,
                startX: event.clientX,
                startScrollLeft: tablist.scrollLeft,
                moved: false,
            };
        });
        tablist.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.pointerId) return;
            const dx = event.clientX - drag.startX;
            if (!drag.moved && Math.abs(dx) >= 6) {
                drag.moved = true;
                tablist.dataset.dragging = 'true';
                tablist.setPointerCapture?.(event.pointerId);
            }
            if (drag.moved) {
                tablist.scrollLeft = drag.startScrollLeft - dx;
                updateScrollState();
            }
        });
        tablist.addEventListener('pointerup', event => {
            if (drag && event.pointerId === drag.pointerId) endDrag();
        });
        tablist.addEventListener('pointercancel', endDrag);
        tablist.addEventListener('lostpointercapture', endDrag);

        tablist.addEventListener('scroll', updateScrollState, { passive: true });
        const tabObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(updateScrollState) : null;
        tabObserver?.observe(tablist);
        activate(activeId, { scroll: false });

        return {
            activate,
            setOnChange(cb) { onTabChange = cb; },
            cleanup() {
                tabObserver?.disconnect();
            },
        };
    }

    const categoryTabs = initCategoryTabs();

    function initPreviewLinkage() {
        const groups = [...document.querySelectorAll('.panel-group[data-surface-group]')];
        const groupBySurface = new Map(groups.map(group => [group.dataset.surfaceGroup, group]));
        let hoveredGroup = null;
        let focusedGroup = null;
        let highlightedGroupEl = null;

        function refreshHighlight() {
            if (hoveredGroup?.closest('.settings-panel[hidden]')) hoveredGroup = null;
            if (focusedGroup?.closest('.settings-panel[hidden]')) focusedGroup = null;
            const surface = (hoveredGroup || focusedGroup)?.dataset.surfaceGroup;
            if (!surface) {
                delete previewStage.dataset.highlightSurface;
                return;
            }
            previewStage.dataset.highlightSurface = (surface === 'composer' && settings.syncDialogSurfaces)
                ? 'composer-synced'
                : surface;
        }

        categoryTabs.setOnChange(cat => {
            refreshHighlight();
            if (cat === 'personalize' && !iconLibraryLoaded && !iconLibraryBusy) {
                void loadIconLibrary();
            }
        });

        for (const group of groups) {
            group.addEventListener('pointerenter', () => {
                hoveredGroup = group;
                refreshHighlight();
            });
            group.addEventListener('pointerleave', () => {
                if (hoveredGroup === group) hoveredGroup = null;
                refreshHighlight();
            });
            group.addEventListener('focusin', () => {
                focusedGroup = group;
                refreshHighlight();
            });
            group.addEventListener('focusout', event => {
                if (focusedGroup === group && !group.contains(event.relatedTarget)) {
                    focusedGroup = null;
                    refreshHighlight();
                }
            });
        }

        previewStage.addEventListener('click', event => {
            const hit = event.target instanceof Element ? event.target.closest('[data-preview-surface]') : null;
            if (!hit || !previewStage.contains(hit)) return;
            const groupEl = groupBySurface.get(hit.dataset.previewSurface);
            const category = groupEl?.closest('.settings-panel')?.dataset.category;
            if (!groupEl || !category) return;
            categoryTabs.activate(category);
            groupEl.scrollIntoView({
                block: 'nearest',
                behavior: reducedMotion.matches ? 'auto' : 'smooth',
            });
            if (highlightedGroupEl && highlightedGroupEl !== groupEl) {
                highlightedGroupEl.classList.remove('is-focused');
            }
            highlightedGroupEl = groupEl;
            groupEl.classList.add('is-focused');
            clearTimeout(focusGroupTimer);
            focusGroupTimer = setTimeout(() => {
                groupEl.classList.remove('is-focused');
                if (highlightedGroupEl === groupEl) highlightedGroupEl = null;
            }, 900);
        });

        return { refreshHighlight };
    }

    const previewLinkage = initPreviewLinkage();

    // --- Settings Controls ---

    function addSlider({ id, option, container, getValue, onInput, isDisabled }) {
        const row = document.createElement('div');
        row.className = 'slider';
        const label = document.createElement('label');
        label.className = 'slider-label';
        label.textContent = option.label;
        label.htmlFor = 'wallpaper-' + id;
        const input = document.createElement('input');
        input.id = label.htmlFor;
        input.type = 'range';
        input.min = option.min;
        input.max = option.max;
        input.value = option.value;
        const field = document.createElement('div');
        field.className = 'slider-field';
        const number = document.createElement('input');
        number.type = 'number';
        number.id = 'number-' + id;
        number.setAttribute('aria-label', option.label + ' ' + option.unit);
        number.min = input.min;
        number.max = input.max;
        number.disabled = input.disabled = true;
        field.append(number, option.unit.trim());
        const commit = raw => {
            const value = Number.isFinite(raw) ? Math.max(+input.min, Math.min(+input.max, Math.round(raw))) : getValue();
            number.value = value;
            if (value !== getValue()) onInput(value);
        };
        number.addEventListener('change', () => commit(number.valueAsNumber));
        number.addEventListener('blur', () => { number.value = getValue(); });
        number.addEventListener('keydown', event => {
            if (event.key === 'Enter' || event.key === 'Escape') {
                event.preventDefault();
                if (event.key === 'Escape') number.value = getValue();
                else commit(number.valueAsNumber);
                number.blur();
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault();
                commit((Number.isFinite(number.valueAsNumber) ? number.valueAsNumber : getValue()) + (event.key === 'ArrowUp' ? 1 : -1));
            }
        });
        input.title = t('sliderResetTitle');
        input.addEventListener('dblclick', () => commit(option.value));
        input.addEventListener('input', () => onInput(input.valueAsNumber));
        row.append(label, input, field);
        find(container).append(row);
        sliders.push({ id, labelEl: label, unit: option.unit, input, number, getValue, isDisabled });
    }

    function applySurfaceField(prefix, suffix, value) {
        if (settings.syncDialogSurfaces && SYNCED_SURFACES.includes(prefix)) {
            for (const target of SYNCED_SURFACES) settings[target + suffix] = value;
        } else if (prefix === 'composer') {
            settings['composer' + suffix] = value;
            settings['bubble' + suffix] = value;
        } else {
            settings[prefix + suffix] = value;
        }
    }

    function syncAllFrom(sourcePrefix) {
        const source = SYNCED_SURFACES.includes(sourcePrefix) ? sourcePrefix : 'composer';
        for (const suffix of SYNCED_SUFFIXES) {
            const value = settings[source + suffix];
            for (const target of SYNCED_SURFACES) settings[target + suffix] = value;
        }
    }

    for (const [key, option] of Object.entries(controls)) {
        addSlider({
            id: key,
            option,
            container: WALLPAPER_POSITION_KEYS.has(key) ? '#controls-position' : '#controls-visual',
            getValue: () => key === 'scale' ? effectiveScale() : settings[key],
            onInput: value => {
                settings[key] = key === 'scale' ? Math.max(minScale(), value) : value;
                changed();
            },
            isDisabled: () => false,
        });
    }
    for (const { prefix, slug } of SURFACES) {
        for (const suffix of ['Opacity', 'Blur']) {
            const key = prefix + suffix;
            addSlider({
                id: key,
                option: surfaceControls[key],
                container: '#' + slug + '-controls',
                getValue: () => settings[key],
                onInput: value => { applySurfaceField(prefix, suffix, value); changed(); },
                isDisabled: () => !settings[prefix + 'Cover'],
            });
        }
    }
    for (const [key, option] of Object.entries(brandingControls)) {
        addSlider({
            id: key,
            option,
            container: '#branding-controls',
            getValue: () => settings[key],
            onInput: value => { settings[key] = value; changed(); },
            isDisabled: () => settings.homeLogoHidden,
        });
    }
    for (const button of modes) {
        button.addEventListener('click', () => {
            settings.mode = button.dataset.mode;
            settings.scale = 100;
            settings.x = 50;
            settings.y = 50;
            changed();
        });
    }
    function changeLanguage(nextLang) {
        const normalized = nextLang === 'en' ? 'en' : 'zh-CN';
        if (settings.language === normalized) return;
        settings.language = normalized;
        revision++;
        render();
        broadcastState();
        if (!ready) return;
        void enqueue(async () => {
            await request('POST', { languageOnly: true, language: normalized }, '/api/settings');
        }).catch(() => {});
    }

    enabledInput.addEventListener('change', event => { settings.enabled = event.target.checked; changed(); });
    themeSelect.addEventListener('change', event => { settings.theme = event.target.value; changed(); });
    languageSelect.addEventListener('change', event => { changeLanguage(event.target.value); });
    toggleLanguageBtn.addEventListener('click', () => { changeLanguage(currentLang() === 'en' ? 'zh-CN' : 'en'); });
    syncDialogInput.addEventListener('change', event => {
        const enabled = event.target.checked;
        settings.syncDialogSurfaces = enabled;
        if (enabled) syncAllFrom(syncDialogInput.dataset.syncDialogSurfaces);
        previewLinkage.refreshHighlight();
        changed();
    });
    selectedRowUnsyncBtn.addEventListener('click', () => {
        settings.syncDialogSurfaces = false;
        previewLinkage.refreshHighlight();
        changed();
    });
    selectedRowSyncBackBtn.addEventListener('click', () => {
        settings.syncDialogSurfaces = true;
        syncAllFrom('selectedRow');
        previewLinkage.refreshHighlight();
        changed();
    });
    for (const { prefix, layeredEl, coverEl } of surfaceBindings) {
        if (layeredEl) {
            layeredEl.addEventListener('change', event => {
                applySurfaceField(prefix, 'Layered', event.target.checked);
                changed();
            });
        }
        coverEl.addEventListener('change', event => {
            applySurfaceField(prefix, 'Cover', event.target.checked);
            changed();
        });
    }
    for (const binding of colorBindings) {
        const prefix = binding.key.replace(/(?:Outer|Inner)Color$/, '');
        const suffix = binding.key.slice(prefix.length);
        const updateColor = event => {
            const next = event.target.value.toLowerCase();
            if (settings[binding.key] === next) return;
            applySurfaceField(prefix, suffix, next);
            changed();
        };
        binding.inputEl.addEventListener('input', updateColor);
        binding.inputEl.addEventListener('change', updateColor);
        binding.resetEl.addEventListener('click', () => {
            applySurfaceField(prefix, suffix, '');
            changed();
        });
    }
    removeBtn.addEventListener('click', () => {
        settings.image = '';
        settings.imageColor = '';
        changed();
    });
    resetBtn.addEventListener('click', () => {
        for (const [key, option] of Object.entries(controls)) settings[key] = option.value;
        changed();
    });
    homeLogoHiddenInput.addEventListener('change', event => {
        settings.homeLogoHidden = event.target.checked;
        changed();
    });
    homeLogoMaskInput.addEventListener('change', event => {
        settings.homeLogoMask = event.target.checked;
        changed();
    });
    appLogoRemoveBtn.addEventListener('click', () => {
        settings.appLogoImage = '';
        changed();
    });
    homeLogoRemoveBtn.addEventListener('click', () => {
        settings.homeLogoImage = '';
        changed();
    });
    homeLogoCopyAppBtn.addEventListener('click', () => {
        if (!settings.appLogoImage) return;
        settings.homeLogoImage = settings.appLogoImage;
        changed();
    });

    // --- Modal Coordination & Drag Preview Modal ---

    function syncModalInert() {
        const hasOpenModal = !dragModal.hidden || !imageLightboxModal.hidden || updateController.isOpen();
        for (const region of pageRegions) region.inert = hasOpenModal;
    }

    function setLightboxZoom(mode) {
        const next = mode === 'actual' ? 'actual' : 'fit';
        imageLightboxStage.dataset.zoom = next;
        imageLightboxZoomBtn.textContent = next === 'actual' ? t('lightboxFitWindow') : t('lightboxActualSize');
        if (next === 'fit') {
            imageLightboxStage.scrollTop = 0;
            imageLightboxStage.scrollLeft = 0;
        }
    }

    function closeImageLightbox(shouldRestoreFocus = true) {
        if (imageLightboxModal.hidden) return;
        const restoreFocus = shouldRestoreFocus && imageLightboxModal.contains(document.activeElement);
        imageLightboxModal.hidden = true;
        setLightboxZoom('fit');
        syncModalInert();
        if (restoreFocus && !imageThumbnail.disabled) imageThumbnail.focus();
    }

    function openImageLightbox() {
        if (!settings.image || brokenPreviewImage === settings.image || !imageLightboxModal.hidden) return;
        closeModal(false);
        updateController.close(false);
        imageLightboxImg.src = settings.image;
        imageLightboxImg.alt = t('lightboxImageAlt');
        imageLightboxMeta.textContent = imageInfo.textContent;
        setLightboxZoom('fit');
        imageLightboxModal.hidden = false;
        syncModalInert();
        closeImageLightboxBtn.focus();
    }

    imageThumbnail.addEventListener('click', openImageLightbox);
    closeImageLightboxBtn.addEventListener('click', () => closeImageLightbox());
    imageLightboxModal.addEventListener('click', event => {
        if (event.target === imageLightboxModal) closeImageLightbox();
    });
    imageLightboxZoomBtn.addEventListener('click', () => {
        setLightboxZoom(imageLightboxStage.dataset.zoom === 'actual' ? 'fit' : 'actual');
    });
    imageLightboxImg.addEventListener('click', () => {
        setLightboxZoom(imageLightboxStage.dataset.zoom === 'actual' ? 'fit' : 'actual');
    });

    function closeModal(shouldRestoreFocus = true) {
        if (dragModal.hidden) return;
        const restoreFocus = shouldRestoreFocus && dragModal.contains(document.activeElement);
        stopStageDrag();
        dragModal.hidden = true;
        syncModalInert();
        if (restoreFocus && lastDragPreviewTrigger && !lastDragPreviewTrigger.disabled) {
            lastDragPreviewTrigger.focus();
        }
    }

    function bindInteractiveStage(stage) {
        let drag;
        const stopDrag = () => {
            if (!drag) return;
            const { pointerId } = drag;
            drag = undefined;
            delete stage.dataset.dragging;
            if (stage.hasPointerCapture?.(pointerId)) stage.releasePointerCapture?.(pointerId);
        };
        const refreshDragSpan = () => {
            if (!drag) return;
            const cached = stageDimensions.get(stage);
            drag.stageWidth = cached?.w ?? stage.clientWidth;
            drag.stageHeight = cached?.h ?? stage.clientHeight;
            drag.span = dragSpan(stage, drag.stageWidth, drag.stageHeight);
        };
        onDragStageResize = refreshDragSpan;
        stage.addEventListener('pointerdown', event => {
            if (event.button !== 0 || !canDragWallpaper()) return;
            event.preventDefault();
            stage.setPointerCapture?.(event.pointerId);
            stage.dataset.dragging = 'true';
            const stageWidth = stage.clientWidth;
            const stageHeight = stage.clientHeight;
            if (stageWidth > 0 && stageHeight > 0) stageDimensions.set(stage, { w: stageWidth, h: stageHeight });
            drag = {
                pointerId: event.pointerId,
                startClientX: event.clientX,
                startClientY: event.clientY,
                startX: settings.x,
                startY: settings.y,
                stageWidth,
                stageHeight,
                span: dragSpan(stage, stageWidth, stageHeight),
            };
        });
        stage.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.pointerId) return;
            if (!canDragWallpaper()) {
                stopDrag();
                return;
            }
            const { dx, dy } = drag.span;
            const deltaX = event.clientX - drag.startClientX;
            const deltaY = event.clientY - drag.startClientY;
            const nextX = Math.abs(dx) > 0.5 ? Math.min(100, Math.max(0, Math.round(drag.startX + (deltaX / dx) * 100))) : drag.startX;
            const nextY = Math.abs(dy) > 0.5 ? Math.min(100, Math.max(0, Math.round(drag.startY + (deltaY / dy) * 100))) : drag.startY;
            if (nextX !== settings.x || nextY !== settings.y) {
                settings.x = nextX;
                settings.y = nextY;
                changed();
            }
        });
        stage.addEventListener('pointerup', event => {
            if (drag && event.pointerId === drag.pointerId) stopDrag();
        });
        stage.addEventListener('pointercancel', stopDrag);
        stage.addEventListener('lostpointercapture', stopDrag);
        stage.addEventListener('wheel', event => {
            if (!canDragWallpaper() || !event.deltaY) return;
            event.preventDefault();
            const step = event.deltaY < 0 ? 5 : -5;
            const nextScale = Math.min(controls.scale.max, Math.max(minScale(), effectiveScale() + step));
            if (nextScale !== effectiveScale()) {
                settings.scale = nextScale;
                if (drag) {
                    drag.startClientX = event.clientX;
                    drag.startClientY = event.clientY;
                    drag.startX = settings.x;
                    drag.startY = settings.y;
                    drag.span = dragSpan(stage, drag.stageWidth, drag.stageHeight);
                }
                changed();
            }
        }, { passive: false });
        stage.addEventListener('keydown', event => {
            if (!canDragWallpaper()) return;
            const moveStep = event.shiftKey ? 5 : 1;
            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
                event.preventDefault();
                const delta = event.key === 'ArrowRight' ? moveStep : -moveStep;
                const nextX = Math.min(100, Math.max(0, settings.x + delta));
                if (nextX !== settings.x) {
                    settings.x = nextX;
                    changed();
                }
            } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault();
                const delta = event.key === 'ArrowDown' ? moveStep : -moveStep;
                const nextY = Math.min(100, Math.max(0, settings.y + delta));
                if (nextY !== settings.y) {
                    settings.y = nextY;
                    changed();
                }
            } else if (event.key === '+' || event.key === '=' || event.code === 'NumpadAdd') {
                event.preventDefault();
                const nextScale = Math.min(controls.scale.max, Math.max(minScale(), effectiveScale() + 5));
                if (nextScale !== effectiveScale()) {
                    settings.scale = nextScale;
                    changed();
                }
            } else if (event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract') {
                event.preventDefault();
                const nextScale = Math.min(controls.scale.max, Math.max(minScale(), effectiveScale() - 5));
                if (nextScale !== effectiveScale()) {
                    settings.scale = nextScale;
                    changed();
                }
            }
        });
        return stopDrag;
    }

    const stopStageDrag = bindInteractiveStage(dragStage);
    function openDragPreviewModal(triggerBtn) {
        if (!canOpenDragPreview() || !dragModal.hidden) return;
        lastDragPreviewTrigger = triggerBtn;
        closeImageLightbox(false);
        updateController.close(false);
        ensureStageHydrated(dragStage);
        dragModal.hidden = false;
        syncModalInert();
        render();
        closeDragPreview.focus();
    }
    for (const btn of openDragPreviewBtns) {
        btn.addEventListener('click', () => openDragPreviewModal(btn));
    }
    closeDragPreview.addEventListener('click', () => closeModal());
    dragModal.addEventListener('click', event => {
        if (event.target === dragModal) closeModal();
    });
    dragPreviewMask.addEventListener('change', event => {
        dragStage.dataset.hideMask = String(!event.target.checked);
    });
    dragPreviewReset.addEventListener('click', () => {
        settings.x = controls.x.value;
        settings.y = controls.y.value;
        settings.scale = controls.scale.value;
        changed();
    });

    // --- Plugin Update Dialog Submodule ---

    function createUpdateController({ onBeforeOpen, onModalStateChange }) {
        const pluginVersion = find('#plugin-version');
        const githubLink = find('#github-link');
        const checkUpdateBtn = find('#check-update');
        const updateModal = find('#update-modal');
        const closeUpdateModalBtn = find('#close-update-modal');
        const updateStatusIcon = find('#update-status-icon');
        const updateStatusPath = find('#update-status-path');
        const updateStatusText = find('#update-status-text');
        const updateSourceBadge = find('#update-source-badge');
        const updateProgressLabel = find('#update-progress-label');
        const updateProgressValue = find('#update-progress-value');
        const updateProgressTrack = find('#update-progress-track');
        const updateProgressFill = find('#update-progress-fill');
        const updateCurrentVersion = find('#update-current-version');
        const updateLatestVersion = find('#update-latest-version');
        const updateGithubLink = find('#update-github-link');
        const updateGithubLinkLabel = find('#update-github-link-label');
        const copyGithubLinkBtn = find('#copy-github-link');
        const updateNotesWrap = find('#update-notes-wrap');
        const updateNotesLabel = find('#update-notes-label');
        const updateNotes = find('#update-notes');
        const updateFeedback = find('#update-feedback');
        const updateActionBtn = find('#update-action');

        const UPDATE_ERROR_CODES = new Set(['network', 'verification', 'location', 'busy', 'install', 'rollback']);
        const UPDATE_DETAIL_CODES = new Set([
            'timeout', 'dns', 'certificate', 'proxy', 'http', 'connection',
            'permission', 'install-location', 'legacy-lock', 'dev-workspace', 'plan-expired',
        ]);
        const RELOAD_POLL_INTERVAL_MS = 600;
        const RELOAD_POLL_MAX_ATTEMPTS = 10;

        let updateState = {
            state: 'idle',
            repoUrl: DEFAULT_REPO_URL,
        };
        let updateBusy = false;
        let updatePollTimer;
        let updateEpoch = 0;
        let updateMeterPhase = null;
        let updateCopyTimer;
        let reloadTimedOut = false;

        function formatVersion(version) {
            return version ? `v${version}` : '—';
        }

        function mapUpdateRequestError(action, error) {
            const statusCode = error?.status;
            const isClientError = Number.isInteger(statusCode) && statusCode >= 400 && statusCode < 500;
            if (action === 'reload') {
                if (isClientError) {
                    const rawCode = typeof error.code === 'string' ? error.code : '';
                    const rawDetail = typeof error.detail === 'string' ? error.detail : '';
                    return {
                        ...updateState,
                        state: 'error',
                        error: UPDATE_ERROR_CODES.has(rawCode) ? rawCode : 'install',
                        errorDetail: UPDATE_DETAIL_CODES.has(rawDetail)
                            ? rawDetail
                            : (UPDATE_DETAIL_CODES.has(rawCode) ? rawCode : undefined),
                        progress: undefined,
                    };
                }
                if (!Number.isInteger(statusCode) || updateState.state === 'reloading') {
                    return { ...updateState, state: 'reloading' };
                }
                return {
                    ...updateState,
                    state: 'error',
                    error: 'install',
                    errorDetail: UPDATE_DETAIL_CODES.has(error.detail) ? error.detail : undefined,
                    progress: undefined,
                };
            }
            if (action === 'status' && updateState.state === 'reloading' && !Number.isInteger(statusCode)) {
                return { ...updateState, state: 'reloading' };
            }
            if (Number.isInteger(statusCode)) {
                const rawCode = typeof error.code === 'string' ? error.code : '';
                const rawDetail = typeof error.detail === 'string' ? error.detail : '';
                const mappedError = UPDATE_ERROR_CODES.has(rawCode) ? rawCode : (isClientError ? 'verification' : 'network');
                const mappedDetail = UPDATE_DETAIL_CODES.has(rawDetail)
                    ? rawDetail
                    : (UPDATE_DETAIL_CODES.has(rawCode) ? rawCode : (isClientError ? undefined : 'http'));
                return {
                    ...updateState,
                    state: 'error',
                    error: mappedError,
                    errorDetail: mappedDetail,
                    progress: undefined,
                };
            }
            return { ...updateState, state: 'error', error: 'network', errorDetail: 'connection', progress: undefined };
        }

        function renderUpdateProgress() {
            const s = updateState;
            const progress = s.progress || {};
            const phase = progress.phase;
            const complete = ['current', 'available', 'installed'].includes(s.state);
            const active = ['checking', 'installing', 'reloading'].includes(s.state);
            const known = s.state === 'installing' && phase === 'download' &&
                Number.isSafeInteger(progress.total) && progress.total > 0 &&
                Number.isSafeInteger(progress.received) && progress.received >= 0 && progress.received <= progress.total;
            const fraction = known ? progress.received / progress.total : (complete ? 1 : null);
            const meterKey = `${s.state}:${known ? 'download' : (phase || 'unknown')}`;
            if (updateMeterPhase !== meterKey) {
                updateMeterPhase = meterKey;
                updateProgressFill.style.transition = 'none';
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => updateProgressFill.style.removeProperty('transition'));
                });
            }
            let label = phase ? t('updatePhase_' + phase) : t('updatePhaseDefault');
            if (label === 'updatePhase_' + phase) label = t('updatePhaseDefault');
            if (s.state === 'idle') label = t('updatePhaseIdle');
            else if (s.state === 'checking') label = t('updatePhase_check');
            else if (s.state === 'current') label = t('updatePhaseCurrent');
            else if (s.state === 'available') label = t('updatePhaseAvailable');
            else if (s.state === 'installed') label = t('updatePhase_complete');
            else if (s.state === 'reloading') label = t('updatePhaseReloading');
            else if (s.state === 'error') label = t('updatePhaseError');

            updateProgressLabel.textContent = label;
            if (known) {
                updateProgressValue.textContent = `${(progress.received / 1048576).toFixed(1)} / ${(progress.total / 1048576).toFixed(1)} MB · ${Math.floor(fraction * 100)}%`;
            } else if (s.state === 'installing' && phase === 'download' && Number.isSafeInteger(progress.received)) {
                updateProgressValue.textContent = t('updateDownloaded', { mb: (progress.received / 1048576).toFixed(1) });
            } else {
                updateProgressValue.textContent = complete ? '100%' : '';
            }

            updateModal.dataset.progress = s.state === 'error' ? 'error' : (fraction === null ? 'unknown' : 'known');
            updateProgressTrack.setAttribute('aria-label', label);
            if (fraction !== null) {
                updateProgressTrack.setAttribute('aria-valuenow', String(Math.floor(fraction * 100)));
                updateProgressFill.style.transform = `scaleX(${fraction})`;
            } else {
                updateProgressTrack.removeAttribute('aria-valuenow');
                updateProgressFill.style.removeProperty('transform');
            }
            updateStatusIcon.dataset.busy = String(active);
            updateStatusIcon.dataset.complete = String(complete);
            updateStatusIcon.dataset.error = String(s.state === 'error');
            updateStatusPath.setAttribute('d', complete
                ? 'M4.5 10l3.5 3.5 7.5-7.5'
                : (s.state === 'error' ? 'M10 5.5v5.5M10 14h.01' : 'M15.7 8a6 6 0 1 0-.2 4.5M16 3.5V8h-4.5'));
        }

        function renderUpdateState() {
            const s = updateState;
            const repoUrl = safeHttpUrl(s.repoUrl, DEFAULT_REPO_URL);
            if (s.currentVersion) {
                pluginVersion.textContent = 'v' + s.currentVersion;
                pluginVersion.hidden = false;
            }
            githubLink.href = repoUrl;
            checkUpdateBtn.dataset.hasUpdate = String(s.state === 'available');

            const statusKey = 'updateState_' + s.state;
            updateStatusText.textContent = I18N['zh-CN'][statusKey] ? t(statusKey) : t('updateState_error');
            updateModal.setAttribute('aria-busy', String(['checking', 'installing', 'reloading'].includes(s.state)));

            if (s.sourceKind === 'release') {
                updateSourceBadge.textContent = 'Release';
                updateSourceBadge.hidden = false;
            } else {
                updateSourceBadge.hidden = true;
            }

            renderUpdateProgress();

            updateCurrentVersion.textContent = formatVersion(s.currentVersion);
            updateLatestVersion.textContent = formatVersion(s.latestVersion);

            const releaseUrl = safeHttpUrl(s.releaseUrl, '');
            const targetUrl = releaseUrl || repoUrl;
            updateGithubLink.href = targetUrl;
            updateGithubLinkLabel.textContent = releaseUrl ? t('updateGithubRelease') : t('updateGithubRepo');

            const showNotes = Boolean(s.notes) && ['available', 'current'].includes(s.state);
            updateNotesWrap.hidden = !showNotes;
            if (showNotes) {
                updateNotesLabel.textContent = t('updateNotesLabel');
                updateNotes.textContent = String(s.notes).split(/\r?\n/).map(line => line.trim()).filter(Boolean).slice(0, 6).join('\n');
            } else {
                updateNotes.textContent = '';
            }

            let feedback = '';
            let feedbackError = false;
            if (s.state === 'error') {
                feedbackError = true;
                feedback = (s.errorDetail && UPDATE_DETAIL_CODES.has(s.errorDetail) ? t('updateDetail_' + s.errorDetail) : '')
                    || (s.error && UPDATE_ERROR_CODES.has(s.error) ? t('updateError_' + s.error) : '')
                    || t('updateError_network');
            } else if (s.state === 'available') {
                if (!s.canApply) {
                    feedback = UPDATE_DETAIL_CODES.has(s.applyDisabledReason)
                        ? t('updateDetail_' + s.applyDisabledReason)
                        : t('updateDetail_install-location');
                } else {
                    feedback = t('updateFeedbackKeepSettings');
                }
            } else if (s.state === 'installed') {
                feedback = s.persistenceUpdated
                    ? t('updateFeedbackPersistenceUpdated')
                    : t('updateFeedbackClickReload');
            } else if (s.state === 'reloading') {
                feedback = reloadTimedOut ? t('updateFeedbackReloadTimeout') : t('updateFeedbackReloading');
            }
            updateFeedback.textContent = feedback;
            updateFeedback.classList.toggle('error', feedbackError);

            const canShowAction = (s.state === 'available' && s.canApply) || ['installed', 'error'].includes(s.state);
            updateActionBtn.hidden = !canShowAction;
            updateActionBtn.disabled = updateBusy;
            updateActionBtn.textContent = s.state === 'installed'
                ? t('updateBtnReload')
                : (s.state === 'error' ? t('updateBtnRetry') : t('updateBtnInstall'));
        }

        function pollReloadRecovery(ticket, attempt = 0) {
            updatePollTimer = setTimeout(async () => {
                if (ticket !== updateEpoch || updateState.state !== 'reloading') return;
                try {
                    const probe = await request('GET', undefined, '/api/update');
                    if (ticket !== updateEpoch) return;
                    if (probe && probe.state !== 'reloading') {
                        location.reload();
                        return;
                    }
                } catch {
                    // Sidecar may still be restarting; retry until max attempts.
                }
                if (ticket !== updateEpoch || updateState.state !== 'reloading') return;
                if (attempt + 1 < RELOAD_POLL_MAX_ATTEMPTS) {
                    pollReloadRecovery(ticket, attempt + 1);
                } else {
                    reloadTimedOut = true;
                    updateFeedback.textContent = t('updateFeedbackReloadTimeout');
                }
            }, RELOAD_POLL_INTERVAL_MS);
        }

        async function callUpdateApi(action) {
            const ticket = ++updateEpoch;
            clearTimeout(updatePollTimer);
            updateBusy = true;
            if (action === 'check') {
                updateState = { ...updateState, state: 'checking', error: undefined, errorDetail: undefined, progress: { phase: 'check' } };
            } else if (action === 'apply') {
                updateState = { ...updateState, state: 'installing', error: undefined, errorDetail: undefined, progress: { phase: 'verify' } };
            }
            renderUpdateState();
            try {
                let next;
                if (action === 'status') {
                    next = await request('GET', undefined, '/api/update');
                } else if (action === 'check') {
                    next = await request('POST', {}, '/api/update/check');
                } else if (action === 'apply') {
                    next = await request('POST', { version: updateState.latestVersion }, '/api/update/apply');
                } else if (action === 'reload') {
                    next = await request('POST', {}, '/api/update/reload');
                }
                if (ticket !== updateEpoch) return;
                updateState = next;
            } catch (error) {
                if (ticket !== updateEpoch) return;
                updateState = mapUpdateRequestError(action, error);
            } finally {
                if (ticket === updateEpoch) {
                    updateBusy = false;
                    renderUpdateState();
                    if (!updateModal.hidden && ['checking', 'installing'].includes(updateState.state)) {
                        updatePollTimer = setTimeout(() => void callUpdateApi('status'), 500);
                    } else if (action === 'reload' && updateState.state === 'reloading') {
                        pollReloadRecovery(ticket, 0);
                    }
                }
            }
        }

        function open() {
            onBeforeOpen();
            updateModal.hidden = false;
            onModalStateChange();
            renderUpdateState();
            closeUpdateModalBtn.focus();
            if (updateState.state === 'installed') return;
            if (updateState.state === 'reloading') {
                clearTimeout(updatePollTimer);
                pollReloadRecovery(++updateEpoch, 0);
                return;
            }
            if (['checking', 'installing'].includes(updateState.state)) {
                void callUpdateApi('status');
                return;
            }
            void callUpdateApi('check');
        }

        function close(shouldRestoreFocus = true) {
            if (updateModal.hidden) return;
            const restoreFocus = shouldRestoreFocus && updateModal.contains(document.activeElement);
            clearTimeout(updatePollTimer);
            updateModal.hidden = true;
            onModalStateChange();
            if (restoreFocus) checkUpdateBtn.focus();
        }

        function init() {
            renderUpdateState();
            const initialEpoch = updateEpoch;
            void request('GET', undefined, '/api/update')
                .then(info => {
                    if (initialEpoch !== updateEpoch) return;
                    updateState = info;
                    renderUpdateState();
                })
                .catch(() => {});
        }

        function cleanup() {
            clearTimeout(updatePollTimer);
            clearTimeout(updateCopyTimer);
        }

        checkUpdateBtn.addEventListener('click', open);
        closeUpdateModalBtn.addEventListener('click', () => close());
        updateModal.addEventListener('click', event => {
            if (event.target === updateModal) close();
        });
        updateActionBtn.addEventListener('click', () => {
            const action = updateState.state === 'installed' ? 'reload' : (updateState.state === 'error' ? 'check' : 'apply');
            void callUpdateApi(action);
        });
        copyGithubLinkBtn.addEventListener('click', async () => {
            const url = safeHttpUrl(updateGithubLink.getAttribute('href'), DEFAULT_REPO_URL);
            let copied = false;
            try {
                await navigator.clipboard.writeText(url);
                copied = true;
            } catch {
                const box = document.createElement('textarea');
                box.value = url;
                box.style.position = 'fixed';
                box.style.opacity = '0';
                document.body.append(box);
                try {
                    box.select();
                    copied = Boolean(document.execCommand('copy'));
                } catch {
                    copied = false;
                } finally {
                    box.remove();
                }
            }
            copyGithubLinkBtn.textContent = copied ? t('copied') : t('copyFailed');
            clearTimeout(updateCopyTimer);
            updateCopyTimer = setTimeout(() => { copyGithubLinkBtn.textContent = t('copyLink'); }, 1500);
        });

        return {
            init,
            open,
            close,
            cleanup,
            refreshLocale: () => renderUpdateState(),
            isOpen: () => !updateModal.hidden,
        };
    }

    const updateController = createUpdateController({
        onBeforeOpen: () => { closeModal(false); closeImageLightbox(false); },
        onModalStateChange: syncModalInert,
    });

    window.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        if (!dragModal.hidden) closeModal();
        else if (!imageLightboxModal.hidden) closeImageLightbox();
        else if (updateController.isOpen()) updateController.close();
    });
    window.addEventListener('pagehide', () => {
        clearTimeout(previewTimer);
        clearTimeout(resizeSyncTimer);
        clearTimeout(resizeFollowUpTimer);
        clearTimeout(focusGroupTimer);
        if (dprMedia && onDprChange) dprMedia.removeEventListener('change', onDprChange);
        stageObserver.disconnect();
        categoryTabs.cleanup();
        updateController.cleanup();
    });

    // --- File Upload, Actions & Server Sync ---

    async function decodeImageToCanvas(file, maxSide, { labelKey = 'labelImage', willReadFrequently = false } = {}) {
        const label = t(labelKey);
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
            throw new Error(t('errFileFormat', { label }));
        }
        if (file.size > 32 * 1024 * 1024) throw new Error(t('errFileTooLarge'));
        let bitmap;
        try {
            bitmap = await createImageBitmap(file);
        } catch {
            throw new Error(t('errFileDecode', { label }));
        }
        try {
            const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
            canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
            const readFreq = typeof willReadFrequently === 'function' ? willReadFrequently(canvas) : willReadFrequently;
            const ctx = canvas.getContext('2d', { willReadFrequently: readFreq });
            if (!ctx) throw new Error(t('errCanvasUnavailable', { label }));
            ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            return { canvas, ctx, bitmap };
        } catch (error) {
            bitmap.close();
            throw error;
        }
    }

    function bindFileUpload(inputEl, { loadingKey, errorKey, handle }) {
        const upload = async file => {
            if (!file || inputEl.disabled) return;
            busy = true;
            render();
            setLocalizedMessage(loadingKey);
            let didChange = false;
            try {
                await handle(file);
                busy = false;
                message('');
                didChange = true;
                changed();
            } catch (error) {
                message(localizeBackendText(error.message) || t(errorKey), true);
            } finally {
                busy = false;
                inputEl.value = '';
                if (!didChange) render();
            }
        };
        inputEl.addEventListener('change', () => upload(inputEl.files[0]));
        if (inputEl !== imageInput) return;
        const dropZone = find('.preview-panel');
        dropZone.addEventListener('dragover', event => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = inputEl.disabled ? 'none' : 'copy';
            dropZone.classList.toggle('drag-over', !inputEl.disabled);
        });
        dropZone.addEventListener('dragleave', event => {
            if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove('drag-over');
        });
        dropZone.addEventListener('drop', event => {
            event.preventDefault();
            dropZone.classList.remove('drag-over');
            void upload(event.dataTransfer.files[0]);
        });
    }

    bindFileUpload(imageInput, {
        loadingKey: 'statusReadingImage',
        errorKey: 'statusReadImageFailed',
        async handle(file) {
            const { canvas, ctx, bitmap } = await decodeImageToCanvas(file, 2560, {
                labelKey: 'labelImage',
                willReadFrequently: c => c.width <= 512 && c.height <= 512,
            });
            try {
                const imageColor = (canvas.width <= 512 && canvas.height <= 512)
                    ? (extractCanvasBorderColor ? extractCanvasBorderColor(ctx, canvas.width, canvas.height) : '')
                    : (detectImageEdgeColor(bitmap, bitmap.width, bitmap.height) || '');
                const nextImage = await canvasToDataUrl(canvas, 'image/webp', .94);
                settings = normalize({
                    ...settings, image: nextImage, imageColor,
                    imageWidth: canvas.width, imageHeight: canvas.height, enabled: true,
                });
                detectedImageFor = settings.image;
                detectedImageColor = imageColor;
            } finally {
                bitmap.close();
            }
        },
    });

    async function renderMonochromeIcon(source, maxSide, fullOpacity) {
        const srcW = source.naturalWidth || source.width;
        const srcH = source.naturalHeight || source.height;
        const ratio = Math.min(1, maxSide / Math.max(srcW, srcH));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(srcW * ratio));
        canvas.height = Math.max(1, Math.round(srcH * ratio));
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error(t('errCanvasUnavailable', { label: t('labelIcon') }));
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        convertToMonochromeMaskRgba(imgData.data, canvas.width, canvas.height, { fullOpacity });
        ctx.putImageData(imgData, 0, 0);
        return canvasToDataUrl(canvas, 'image/webp', 0.92);
    }

    function syncIconLibraryButtons(rebuilt = false) {
        const locked = !ready || busy || saving || iconLibraryBusy;
        if (!rebuilt && iconLibraryRefreshBtn.disabled === locked) return;
        iconLibraryRefreshBtn.disabled = locked;
        for (const button of iconLibraryGrid.querySelectorAll('button')) button.disabled = locked;
    }

    async function readLibraryImage(id) {
        const { dataUrl } = await request('POST', { id }, '/api/icons/read');
        const image = new Image();
        image.src = dataUrl;
        await image.decode();
        return image;
    }

    async function loadThumbnail(img) {
        const source = await readLibraryImage(img.dataset.id);
        if (!img.isConnected) return;
        const scale = Math.min(1, 68 / Math.max(source.naturalWidth, source.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
        canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
        img.src = canvas.toDataURL();
    }

    const thumbnailObserver = new IntersectionObserver(entries => {
        for (const { target, isIntersecting } of entries) {
            if (!isIntersecting || !target.isConnected) continue;
            thumbnailObserver.unobserve(target);
            void loadThumbnail(target).catch(() => {
                target.alt = t('iconReadFailedAlt');
                target.closest('.icon-library-card')?.removeAttribute('data-signature');
            });
        }
    });

    function renderIconLibrary() {
        if (iconLibraryDir) {
            iconLibraryPath.textContent = t('iconLibraryPathPrefix') + iconLibraryDir;
            iconLibraryPath.hidden = false;
        } else {
            iconLibraryPath.hidden = true;
        }
        iconLibraryEmpty.hidden = iconLibraryItems.length > 0;
        const existing = new Map([...iconLibraryGrid.children].map(card => [card.dataset.id, card]));
        const frag = document.createDocumentFragment();
        const delTitle = t('iconLibraryDeleteTitle');
        const useAppText = t('iconLibraryUseApp');
        const useHomeText = t('iconLibraryUseHome');
        for (const item of iconLibraryItems) {
            const previous = existing.get(item.id);
            if (previous && previous.dataset.signature === item.signature) {
                existing.delete(item.id);
                const prevDel = previous.querySelector('.icon-library-del');
                if (prevDel) {
                    prevDel.title = delTitle;
                    prevDel.setAttribute('aria-label', t('iconLibraryDeleteAria', { name: item.name }));
                }
                const prevBtns = previous.querySelectorAll('.icon-library-actions button');
                if (prevBtns[0]) prevBtns[0].textContent = useAppText;
                if (prevBtns[1]) prevBtns[1].textContent = useHomeText;
                frag.append(previous);
                continue;
            }
            const card = document.createElement('div');
            card.className = 'icon-library-card';
            card.dataset.id = item.id;
            card.dataset.signature = item.signature;
            const top = document.createElement('div');
            top.className = 'icon-library-top';
            const thumb = document.createElement('span');
            thumb.className = 'icon-library-thumb';
            const img = document.createElement('img');
            img.dataset.id = item.id;
            thumbnailObserver.observe(img);
            img.alt = item.name;
            img.decoding = 'async';
            thumb.append(img);
            const nameEl = document.createElement('span');
            nameEl.className = 'icon-library-name';
            nameEl.textContent = item.name;
            nameEl.title = item.id;
            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'icon-library-del';
            delBtn.title = delTitle;
            delBtn.setAttribute('aria-label', t('iconLibraryDeleteAria', { name: item.name }));
            delBtn.textContent = '×';
            delBtn.addEventListener('click', () => { void deleteLibraryIcon(item.id); });
            top.append(thumb, nameEl, delBtn);

            const actions = document.createElement('div');
            actions.className = 'icon-library-actions';
            const useAppBtn = document.createElement('button');
            useAppBtn.type = 'button';
            useAppBtn.textContent = useAppText;
            useAppBtn.addEventListener('click', () => { void applyLibraryIcon(item, 'appLogoImage'); });
            const useHomeBtn = document.createElement('button');
            useHomeBtn.type = 'button';
            useHomeBtn.textContent = useHomeText;
            useHomeBtn.addEventListener('click', () => { void applyLibraryIcon(item, 'homeLogoImage'); });
            actions.append(useAppBtn, useHomeBtn);

            card.append(top, actions);
            frag.append(card);
        }
        for (const card of existing.values()) thumbnailObserver.unobserve(card.querySelector('img'));
        iconLibraryGrid.replaceChildren(frag);
        syncIconLibraryButtons(true);
    }

    function applyIconLibraryResponse(res) {
        iconLibraryLoaded = true;
        iconLibraryDir = typeof res?.directory === 'string' ? res.directory : '';
        iconLibraryItems = Array.isArray(res?.icons) ? res.icons : [];
        renderIconLibrary();
    }

    async function loadIconLibrary() {
        if (iconLibraryBusy) return;
        iconLibraryBusy = true;
        syncIconLibraryButtons();
        try {
            applyIconLibraryResponse(await request('GET', undefined, '/api/icons?metadataOnly=1'));
        } catch (error) {
            message(t('statusLoadIconsFailed', { err: localizeBackendText(error.message) }), true);
        } finally {
            iconLibraryBusy = false;
            syncIconLibraryButtons();
        }
    }

    async function applyLibraryIcon(item, targetKey) {
        if (busy || saving || iconLibraryBusy) return;
        busy = true;
        render();
        setLocalizedMessage('statusApplyingIcon');
        let didChange = false;
        try {
            const img = await readLibraryImage(item.id);
            const isApp = targetKey === 'appLogoImage';
            const nextIcon = await renderMonochromeIcon(img, isApp ? 48 : 512, isApp);
            settings = normalize({
                ...settings,
                [targetKey]: nextIcon,
                ...(isApp ? {} : { homeLogoHidden: false }),
                enabled: true,
            });
            busy = false;
            message('');
            didChange = true;
            changed();
        } catch (error) {
            message(localizeBackendText(error.message) || t('statusApplyIconFailed'), true);
        } finally {
            busy = false;
            if (!didChange) render();
        }
    }

    async function deleteLibraryIcon(id) {
        if (iconLibraryBusy || !id) return;
        iconLibraryBusy = true;
        syncIconLibraryButtons();
        try {
            applyIconLibraryResponse(await request('POST', { id, metadataOnly: true }, '/api/icons/delete'));
        } catch (error) {
            message(localizeBackendText(error.message) || t('statusDeleteIconFailed'), true);
        } finally {
            iconLibraryBusy = false;
            syncIconLibraryButtons();
        }
    }

    iconLibraryRefreshBtn.addEventListener('click', () => { void loadIconLibrary(); });

    for (const [inputEl, targetKey, maxSide] of [
        [appLogoInput, 'appLogoImage', 48],
        [homeLogoInput, 'homeLogoImage', 512],
    ]) {
        bindFileUpload(inputEl, {
            loadingKey: 'statusConvertingIcon',
            errorKey: 'statusReadIconFailed',
            async handle(file) {
                const { bitmap } = await decodeImageToCanvas(file, maxSide, {
                    labelKey: 'labelIcon',
                    willReadFrequently: true,
                });
                try {
                    const isApp = targetKey === 'appLogoImage';
                    const nextIcon = await renderMonochromeIcon(bitmap, maxSide, isApp);
                    const archiveIcon = isApp ? await renderMonochromeIcon(bitmap, 512, false) : nextIcon;
                    settings = normalize({ ...settings, [targetKey]: nextIcon, enabled: true });
                    try {
                        applyIconLibraryResponse(await request('POST', { name: file.name, dataUrl: archiveIcon, metadataOnly: true }, '/api/icons'));
                    } catch {}
                } finally {
                    bitmap.close();
                }
            },
        });
    }

    retryLoad.addEventListener('click', () => {
        if (ready || syncInFlight) return;
        setLocalizedMessage('statusReloadingSettings');
        void syncFromServer({ initial: true });
    });

    repairLaunch.addEventListener('click', async () => {
        if (repairingShortcuts) return;
        repairingShortcuts = true;
        render();
        setLocalizedMessage('statusRepairingShortcuts', null, false, false, { sticky: true });
        try {
            const res = await request('POST', {}, '/api/repair-shortcuts');
            const tip = res.asarPatched ? '' : t('statusRepairAsarTip');
            if (res.repaired > 0) {
                setLocalizedMessage('statusRepairDone', { repaired: res.repaired, total: res.total, tip }, false, false, { sticky: true });
            } else if (res.total > 0) {
                setLocalizedMessage('statusRepairReady', { total: res.total, tip }, false, false, { sticky: true });
            } else {
                setLocalizedMessage('statusRepairNone', null, true, false, { sticky: true });
            }
        } catch (error) {
            const err = localizeBackendText(error.message);
            message(t('statusRepairFailed', { err }), true, false, { sticky: true, spec: { key: 'statusRepairFailed', vars: { err }, rawErr: error.message, error: true, runtimeNotice: false, sticky: true } });
        } finally {
            repairingShortcuts = false;
            render();
        }
    });

    discard.addEventListener('click', async () => {
        clearTimeout(previewTimer);
        previewTimer = undefined;
        previewQueued = false;
        keepStatusAfterPreview = false;
        syncQueued = false;
        busy = true;
        saving = true;
        actionRevision = revision;
        render();
        setLocalizedMessage('statusRestoring');
        let synced = false;
        try {
            const result = await enqueue(() => request('POST', {}, '/api/preview/discard'));
            settings = normalize(result.settings);
            recordServerMedia(result);
            hasDraft = result.hasDraft;
            revision++;
            if (result.runtime.error) {
                const err = localizeBackendText(result.runtime.error);
                message(t('statusRestoredWithHint', { err }), false, true, { spec: { key: 'statusRestoredWithHint', vars: { err }, rawErr: result.runtime.error, error: false, runtimeNotice: true, sticky: false } });
            } else {
                setLocalizedMessage('statusRestored', null, false, false);
            }
            synced = true;
        } catch (error) {
            const err = localizeBackendText(error.message);
            message(t('statusRestoreFailed', { err }), true, false, { spec: { key: 'statusRestoreFailed', vars: { err }, rawErr: error.message, error: true, runtimeNotice: false, sticky: false } });
        }
        finally {
            busy = false;
            saving = false;
            render();
            if (synced) broadcastState();
        }
    });

    save.addEventListener('click', async () => {
        const submitted = revision;
        const snapshot = { ...settings };
        const hadPendingPreview = Boolean(previewTimer) || previewQueued;
        clearTimeout(previewTimer);
        previewTimer = undefined;
        previewQueued = false;
        keepStatusAfterPreview = false;
        syncQueued = false;
        saving = true;
        actionRevision = submitted;
        render();
        setLocalizedMessage('statusSaving');
        let synced = false;
        try {
            const result = await enqueue(() => postSettings('/api/settings', snapshot));
            saving = false;
            if (result.compactMismatch) {
                syncQueued = true;
            } else {
                if (submitted === revision) {
                    settings = normalize(result.settings);
                    hasDraft = result.hasDraft;
                }
                synced = true;
            }
            const exact = submitted === revision;
            if (result.runtime.error) {
                const err = localizeBackendText(result.runtime.error);
                const key = exact ? 'statusSavedWithHint' : 'statusSavedMoreEditsWithHint';
                message(t(key, { err }), false, true, { spec: { key, vars: { err }, rawErr: result.runtime.error, error: false, runtimeNotice: true, sticky: false } });
            } else {
                setLocalizedMessage(exact ? 'statusSavedApplied' : 'statusSavedMoreEdits', null, false, false);
            }
            if (submitted !== revision) previewQueued = true;
        } catch (error) {
            message(localizeBackendText(error.message), true);
            if (hasDraft && (hadPendingPreview || submitted !== revision)) {
                previewQueued = true;
                keepStatusAfterPreview = true;
            }
        } finally {
            saving = false;
            render();
            if (synced) broadcastState();
            if (previewQueued && !previewInFlight) {
                previewQueued = false;
                flushPreview();
            } else {
                flushPendingSync();
            }
        }
    });

    async function syncFromServer({ initial = false } = {}) {
        if (syncInFlight) {
            syncQueued = true;
            return;
        }
        syncInFlight = true;
        if (initial) {
            initFailed = false;
            render();
        }
        const startRevision = revision;
        const token = ++syncToken;
        try {
            const result = await request();
            const nextSettings = normalize(result.settings);
            const nextHasDraft = result.hasDraft;
            if (!initial && (token !== syncToken || revision !== startRevision || isInteractionBusy())) {
                if (token === syncToken && revision === startRevision && isInteractionBusy()) {
                    syncQueued = true;
                }
                return;
            }
            const mediaHashChanged = MEDIA_FIELDS.some(({ hashKey }) => serverMedia[hashKey] !== result[hashKey]);
            const stateChanged = initial || !sameValues(settings, nextSettings) || hasDraft !== nextHasDraft || mediaHashChanged;
            settings = nextSettings;
            recordServerMedia(result);
            hasDraft = nextHasDraft;
            ready = true;
            initFailed = false;
            const runtimeError = Boolean(result.runtime.error);
            if (stateChanged) {
                revision++;
                if (hasDraft) {
                    if (runtimeError || !repairNoticeActive) {
                        if (runtimeError) setRuntimeErrorMessage(result.runtime.error, { draftPrefix: true, error: true });
                        else setLocalizedMessage('statusDraft', null, false, false);
                    }
                } else if (runtimeError) {
                    setRuntimeErrorMessage(result.runtime.error, { draftPrefix: false, error: false });
                } else if (!repairNoticeActive) {
                    message('');
                }
            } else if (!initial) {
                if (runtimeError) {
                    if (hasDraft) {
                        setRuntimeErrorMessage(result.runtime.error, { draftPrefix: true, error: true });
                    } else if (hasRuntimeNotice || !status.textContent) {
                        setRuntimeErrorMessage(result.runtime.error, { draftPrefix: false, error: false });
                    }
                } else if (!repairNoticeActive && (hasRuntimeNotice || status.classList.contains('error'))) {
                    if (hasDraft) setLocalizedMessage('statusDraft', null, false, false);
                    else message('');
                }
            }
        } catch (error) {
            if (initial) {
                initFailed = true;
                const err = localizeBackendText(error.message);
                message(t('statusLoadFailed', { err }), true, false, { spec: { key: 'statusLoadFailed', vars: { err }, rawErr: error.message, error: true, runtimeNotice: false, sticky: false } });
            }
        } finally {
            syncInFlight = false;
            render();
            if (syncQueued) {
                syncQueued = false;
                if (ready && !isInteractionBusy()) {
                    void syncFromServer();
                }
            }
        }
    }

    function handleActivation() {
        updateHostTheme();
        applyTheme();
        if (!ready) {
            if (!syncInFlight) void syncFromServer({ initial: true });
            return;
        }
        if (isInteractionBusy()) {
            syncQueued = true;
            return;
        }
        void syncFromServer();
    }
    function scheduleLayoutSync() {
        const nextSig = `${window.innerWidth}x${window.innerHeight}@${window.devicePixelRatio}`;
        if (nextSig === lastViewportSig) return;
        lastViewportSig = nextSig;
        if (!ready || document.hidden) return;
        const prevLayoutKey = hostLayout ? `${hostLayout.width}x${hostLayout.height}` : '';
        clearTimeout(resizeSyncTimer);
        clearTimeout(resizeFollowUpTimer);
        resizeSyncTimer = setTimeout(() => {
            resizeSyncTimer = undefined;
            if (!ready || document.hidden) return;
            if (isInteractionBusy()) {
                syncQueued = true;
                return;
            }
            void syncFromServer().then(() => {
                const curLayoutKey = hostLayout ? `${hostLayout.width}x${hostLayout.height}` : '';
                if (curLayoutKey === prevLayoutKey && ready && !document.hidden) {
                    clearTimeout(resizeFollowUpTimer);
                    resizeFollowUpTimer = setTimeout(() => {
                        resizeFollowUpTimer = undefined;
                        if (!ready || document.hidden) return;
                        if (isInteractionBusy()) {
                            syncQueued = true;
                            return;
                        }
                        void syncFromServer();
                    }, 1600);
                }
            });
        }, 300);
    }

    function watchDevicePixelRatio() {
        if (dprMedia && onDprChange) dprMedia.removeEventListener('change', onDprChange);
        dprMedia = matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
        onDprChange = () => {
            watchDevicePixelRatio();
            scheduleLayoutSync();
        };
        dprMedia.addEventListener('change', onDprChange, { once: true });
    }

    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) handleActivation();
    });
    window.addEventListener('focus', handleActivation);
    window.addEventListener('resize', scheduleLayoutSync, { passive: true });
    watchDevicePixelRatio();

    ensureStageHydrated(previewStage);
    updateHostTheme(initialHostThemeVars);
    render();
    void syncFromServer({ initial: true }).then(() => updateController.init());
    }
})();
