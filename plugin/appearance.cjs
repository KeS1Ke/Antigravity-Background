(() => {
    const controls = {
        x: { label: '水平位置', min: 0, max: 100, value: 78, unit: '%' },
        y: { label: '垂直位置', min: 0, max: 100, value: 50, unit: '%' },
        scale: { label: '缩放', min: 20, max: 220, value: 100, unit: '%' },
        blur: { label: '模糊', min: 0, max: 30, value: 0, unit: ' px' },
        opacity: { label: '不透明度', min: 0, max: 100, value: 35, unit: '%' },
        brightness: { label: '亮度', min: 30, max: 140, value: 100, unit: '%' },
        fade: { label: '左侧渐隐', min: 0, max: 95, value: 38, unit: '%' },
    };

    const activeSurfaces = ['leftSidebar', 'sidebar', 'composer', 'bubble', 'selectedRow', 'overview'];
    const layeredSurfaces = ['composer', 'bubble', 'selectedRow'];
    const surfaceControls = Object.fromEntries(activeSurfaces.flatMap(prefix => [
        [prefix + 'Opacity', { label: '底色不透明度', min: 0, max: 100, value: 100, unit: '%' }],
        [prefix + 'Blur', { label: '背景模糊', min: 0, max: 30, value: 0, unit: ' px' }],
    ]));
    const brandingControls = {
        homeLogoSize: { label: '图标尺寸', min: 48, max: 240, value: 112, unit: ' px' },
        homeLogoOpacity: { label: '水印不透明度', min: 5, max: 100, value: 20, unit: '%' },
    };
    const maximumImageLength = 10 * 1024 * 1024;
    const maximumIconImageLength = 2 * 1024 * 1024;
    const maxDimension = 2560;
    const colorKeys = [
        'composerOuterColor', 'composerInnerColor',
        'bubbleOuterColor', 'bubbleInnerColor',
        'selectedRowOuterColor', 'selectedRowInnerColor',
        'overviewOuterColor', 'overviewInnerColor',
    ];
    const boundSuffixes = ['Cover', 'Layered', 'Opacity', 'Blur', 'OuterColor', 'InnerColor'];
    const surfaceKeys = [
        'leftSidebarCover', 'leftSidebarOpacity', 'leftSidebarBlur',
        'sidebarCover', 'sidebarOpacity', 'sidebarBlur',
        ...layeredSurfaces.flatMap(prefix => boundSuffixes.map(suffix => prefix + suffix)),
        'overviewCover', 'overviewOpacity', 'overviewBlur', 'overviewOuterColor', 'overviewInnerColor',
    ];
    const DATA_IMAGE_RE = /^data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;
    // Retain the current wallpaper and its undo candidate independently of the two logos.
    function createMediaCache() {
        const wallpapers = new Map();
        const icons = new Map();
        return (value, isIcon, compute) => {
            const cache = isIcon ? icons : wallpapers;
            const result = cache.get(value) ?? compute(value);
            if (result) {
                cache.delete(value);
                cache.set(value, result);
                if (cache.size > (isIcon ? 6 : 2)) cache.delete(cache.keys().next().value);
            }
            return result;
        };
    }
    const verifiedImage = createMediaCache();
    const testImage = value => DATA_IMAGE_RE.test(value);
    const isVerifiedDataImage = (value, isIcon = false) => {
        if (!value) return true;
        return verifiedImage(value, isIcon, testImage);
    };
    const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
    const CSS_VAR_RE = /^var\(--[a-z0-9-]+\)$/i;
    const CSS_DATA_URL_RE = /^url\("data:image\/(?:webp|png|jpeg);base64,[A-Za-z0-9+/]+={0,2}"\)$/;

    function minScale(mode) {
        return mode === 'tile' ? controls.scale.min : 100;
    }

    function clampDimensions(rawWidth, rawHeight, fallbackWidth, fallbackHeight) {
        const valid = value => Number.isInteger(value) && value > 0;
        let imageWidth = valid(rawWidth) ? rawWidth : fallbackWidth;
        let imageHeight = valid(rawHeight) ? rawHeight : fallbackHeight;
        const longest = Math.max(imageWidth, imageHeight);
        if (longest > maxDimension) {
            const ratio = maxDimension / longest;
            imageWidth = Math.max(1, Math.round(imageWidth * ratio));
            imageHeight = Math.max(1, Math.round(imageHeight * ratio));
        }
        return { imageWidth, imageHeight };
    }

    function normalize(input = {}) {
        if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('背景设置无效。');
        const syncDialogSurfaces = input.syncDialogSurfaces !== false;
        const options = Object.fromEntries(Object.entries({ ...controls, ...surfaceControls, ...brandingControls }).map(([key, { min, max, value }]) => {
            const raw = input[key] !== undefined
                ? input[key]
                : (key.startsWith('composer') ? input['bubble' + key.slice('composer'.length)] : undefined);
            return [key, Number.isFinite(raw) ? Math.min(max, Math.max(min, Math.round(raw))) : value];
        }));
        const image = input.image ?? '';
        if (typeof image !== 'string' || image.length > maximumImageLength || !isVerifiedDataImage(image)) {
            throw new Error('背景图片无效或压缩后仍过大。');
        }
        const appLogoImage = input.appLogoImage ?? '';
        if (typeof appLogoImage !== 'string' || appLogoImage.length > maximumIconImageLength || !isVerifiedDataImage(appLogoImage, true)) {
            throw new Error('左上角自定义图标无效或体积过大。');
        }
        const homeLogoImage = input.homeLogoImage ?? '';
        if (typeof homeLogoImage !== 'string' || homeLogoImage.length > maximumIconImageLength || !isVerifiedDataImage(homeLogoImage, true)) {
            throw new Error('欢迎页自定义图标无效或体积过大。');
        }
        let imageColor = '';
        if (input.imageColor !== undefined) {
            const rawImageColor = input.imageColor ?? '';
            if (typeof rawImageColor !== 'string' || (rawImageColor !== '' && !HEX_COLOR_RE.test(rawImageColor))) {
                throw new Error('壁纸背景颜色须为六位十六进制颜色。');
            }
            imageColor = image ? rawImageColor.toLowerCase() : '';
        }
        const mode = input.mode ?? 'fit';
        const theme = input.theme ?? 'system';
        const language = input.language ?? 'zh-CN';
        if (!['fill', 'stretch', 'fit', 'tile'].includes(mode)) throw new Error('图片布局无效。');
        if (!['system', 'light', 'dark'].includes(theme)) throw new Error('界面主题无效。');
        if (!['zh-CN', 'en'].includes(language)) throw new Error('界面语言无效。');
        const sidebarCover = typeof input.sidebarCover === 'boolean' ? input.sidebarCover : input.sidebarTransparent !== true;
        const composerCover = typeof input.composerCover === 'boolean'
            ? input.composerCover
            : (typeof input.bubbleCover === 'boolean' ? input.bubbleCover : true);
        const composerLayered = typeof input.composerLayered === 'boolean'
            ? input.composerLayered
            : (typeof input.bubbleLayered === 'boolean' ? input.bubbleLayered : true);
        const selectedRowCover = typeof input.selectedRowCover === 'boolean' ? input.selectedRowCover : true;
        const selectedRowLayered = typeof input.selectedRowLayered === 'boolean' ? input.selectedRowLayered : true;
        const colors = {};
        for (const key of colorKeys) {
            if (input[key] !== undefined) {
                const color = input[key] ?? '';
                if (typeof color !== 'string' || (color !== '' && !HEX_COLOR_RE.test(color))) {
                    throw new Error('表面颜色须为六位十六进制颜色。');
                }
                colors[key] = color.toLowerCase();
                continue;
            }
            const legacy = key.startsWith('composer')
                ? input['bubble' + key.slice('composer'.length)]
                : undefined;
            colors[key] = typeof legacy === 'string' && HEX_COLOR_RE.test(legacy) ? legacy.toLowerCase() : '';
        }
        const { imageWidth, imageHeight } = clampDimensions(input.imageWidth, input.imageHeight, 512, 512);
        const normalized = {
            ...options, ...colors, image, imageColor, mode, theme, language, enabled: input.enabled !== false,
            syncDialogSurfaces,
            leftSidebarCover: input.leftSidebarCover !== false,
            sidebarCover,
            composerCover,
            composerLayered,
            selectedRowCover,
            selectedRowLayered,
            overviewCover: input.overviewCover !== false,
            imageWidth,
            imageHeight,
            appLogoImage,
            homeLogoImage,
            homeLogoHidden: input.homeLogoHidden === true,
            homeLogoMask: input.homeLogoMask !== false,
        };
        for (const suffix of boundSuffixes) {
            const value = normalized['composer' + suffix];
            normalized['bubble' + suffix] = value;
            if (syncDialogSurfaces) {
                normalized['selectedRow' + suffix] = value;
            }
        }
        return normalized;
    }

    const defaults = Object.freeze(normalize({}));

    /** Extracts surface appearance settings sent to the host renderer. */
    function surfaceConfig(settings) {
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error('背景设置无效。');
        return Object.fromEntries(surfaceKeys.map(key => [key, settings[key] ?? defaults[key]]));
    }

    /** Extracts monochrome brand icon settings sent to the host renderer. */
    function brandingConfig(settings) {
        if (!settings || typeof settings !== 'object' || Array.isArray(settings)) throw new Error('背景设置无效。');
        return {
            appLogoImage: settings.appLogoImage ?? defaults.appLogoImage,
            homeLogoImage: settings.homeLogoImage ?? defaults.homeLogoImage,
            homeLogoHidden: settings.homeLogoHidden ?? defaults.homeLogoHidden,
            homeLogoSize: settings.homeLogoSize ?? defaults.homeLogoSize,
            homeLogoOpacity: settings.homeLogoOpacity ?? defaults.homeLogoOpacity,
            homeLogoMask: settings.homeLogoMask ?? defaults.homeLogoMask,
        };
    }

    function isSafeImageSource(source) {
        if (typeof source !== 'string' || source.length === 0) return false;
        if (CSS_VAR_RE.test(source)) return true;
        return source.length <= maximumImageLength + 7 && CSS_DATA_URL_RE.test(source);
    }

    function wallpaperStyle(input, imageSource) {
        const base = normalize(input);
        if (!base.enabled || !base.image || base.opacity === 0) return '';
        const source = imageSource === undefined ? 'url("' + base.image + '")' : imageSource;
        if (imageSource !== undefined && !isSafeImageSource(source)) {
            throw new Error('背景图片来源无效。');
        }
        const effectiveScale = Math.max(minScale(base.mode), base.scale);
        const scaleFactor = effectiveScale / 100;
        const fallbackAspect = Number((base.imageWidth / base.imageHeight).toFixed(6));
        const imageAspect = `var(--ag-ui-image-aspect, ${fallbackAspect})`;
        const containWidth = `min(100cqw, 100cqh * ${imageAspect})`;
        const coverWidth = `max(100cqw, 100cqh * ${imageAspect})`;
        const balancedWidth = `(50cqw + 50cqh * ${imageAspect})`;
        const backgroundSize = {
            fill: effectiveScale === 100 ? 'cover' : `calc(${coverWidth} * ${scaleFactor}) auto`,
            stretch: effectiveScale === 100 ? '100% 100%' : `${effectiveScale}% ${effectiveScale}%`,
            fit: effectiveScale === 100 ? 'contain' : `calc(${containWidth} * ${scaleFactor}) auto`,
            tile: `calc(${balancedWidth} * ${scaleFactor}) auto`,
        }[base.mode];
        const filterParts = [];
        if (base.blur > 0) filterParts.push(`blur(calc(${base.blur} * min(100cqw, 100cqh * 16 / 9) / 1920))`);
        if (base.brightness !== 100) filterParts.push(`brightness(${base.brightness}%)`);
        const filterRule = filterParts.length > 0 ? `filter: ${filterParts.join(' ')};` : '';
        const fadeMask = base.fade > 0 ? `mask-image: linear-gradient(to right, transparent, black ${base.fade}%);` : '';
        const tileBg = base.mode === 'tile' && base.imageColor
            ? `background-color: ${base.imageColor};`
            : '';
        // A full-width transparent canvas makes the fade and scale independent of viewport pixel density.
        return `
            position: absolute;
            inset: 0;
            z-index: 1000;
            pointer-events: none;
            background-image: ${source};
            background-repeat: no-repeat;
            background-position: ${base.x}% ${base.y}%;
            background-size: ${backgroundSize};
            ${tileBg}
            opacity: ${base.opacity / 100};
            ${filterRule}
            ${fadeMask}
        `;
    }

    /** Extracts the dominant opaque edge color (#rrggbb) from border RGBA strips, or '' if transparent. */
    function extractBorderColor(strips) {
        let total = 0;
        const opaque = [];
        const buckets = new Map();
        for (const data of strips || []) {
            if (!data) continue;
            for (let i = 0; i + 3 < data.length; i += 4) {
                total++;
                if (data[i + 3] < 128) continue;
                const r = data[i];
                const g = data[i + 1];
                const b = data[i + 2];
                opaque.push(r, g, b);
                const qr = r >> 4;
                const qg = g >> 4;
                const qb = b >> 4;
                const key = (qr << 8) | (qg << 4) | qb;
                let bucket = buckets.get(key);
                if (!bucket) {
                    bucket = { count: 0, sumR: 0, sumG: 0, sumB: 0, qr, qg, qb };
                    buckets.set(key, bucket);
                }
                bucket.count++;
                bucket.sumR += r;
                bucket.sumG += g;
                bucket.sumB += b;
            }
        }
        const opaqueCount = opaque.length / 3;
        if (total === 0 || opaqueCount === 0 || opaqueCount * 4 < total) return '';

        let bestBucket = null;
        let bestScore = -1;
        for (const bucket of buckets.values()) {
            let score = 0;
            for (let dr = -1; dr <= 1; dr++) {
                const nr = bucket.qr + dr;
                if (nr < 0 || nr > 15) continue;
                for (let dg = -1; dg <= 1; dg++) {
                    const ng = bucket.qg + dg;
                    if (ng < 0 || ng > 15) continue;
                    for (let db = -1; db <= 1; db++) {
                        const nb = bucket.qb + db;
                        if (nb < 0 || nb > 15) continue;
                        const neighbor = buckets.get((nr << 8) | (ng << 4) | nb);
                        if (neighbor) score += neighbor.count;
                    }
                }
            }
            if (score > bestScore || (score === bestScore && bucket.count > bestBucket.count)) {
                bestScore = score;
                bestBucket = bucket;
            }
        }
        const centerR = bestBucket.sumR / bestBucket.count;
        const centerG = bestBucket.sumG / bestBucket.count;
        const centerB = bestBucket.sumB / bestBucket.count;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let matchCount = 0;
        for (let i = 0; i < opaque.length; i += 3) {
            const r = opaque[i];
            const g = opaque[i + 1];
            const b = opaque[i + 2];
            if (Math.abs(r - centerR) <= 20 && Math.abs(g - centerG) <= 20 && Math.abs(b - centerB) <= 20) {
                sumR += r;
                sumG += g;
                sumB += b;
                matchCount++;
            }
        }
        const toHex = n => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0');
        const finalR = matchCount ? sumR / matchCount : centerR;
        const finalG = matchCount ? sumG / matchCount : centerG;
        const finalB = matchCount ? sumB / matchCount : centerB;
        return '#' + toHex(finalR) + toHex(finalG) + toHex(finalB);
    }

    /** Samples the perimeter of a 2D canvas context and returns its dominant background color. */
    function extractCanvasBorderColor(ctx, width, height) {
        if (!ctx || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return '';
        const w = Math.floor(width);
        const h = Math.floor(height);
        const minSide = Math.min(w, h);
        const inset = minSide >= 16 ? Math.max(1, Math.round(minSide * 0.004)) : 0;
        const xLeft = inset;
        const xRight = w - 1 - inset;
        const yTop = inset;
        const yBottom = h - 1 - inset;
        const rowWidth = xRight - xLeft + 1;
        try {
            const strips = [ctx.getImageData(xLeft, yTop, rowWidth, 1).data];
            if (yBottom > yTop) strips.push(ctx.getImageData(xLeft, yBottom, rowWidth, 1).data);
            const midHeight = yBottom - yTop - 1;
            if (midHeight > 0) {
                strips.push(ctx.getImageData(xLeft, yTop + 1, 1, midHeight).data);
                if (xRight > xLeft) strips.push(ctx.getImageData(xRight, yTop + 1, 1, midHeight).data);
            }
            return extractBorderColor(strips);
        } catch {
            return '';
        }
    }

    /** Converts an RGBA pixel buffer in-place into a white monochrome alpha mask. */
    function convertToMonochromeMaskRgba(rgba, width, height, options = {}) {
        if (!rgba || !Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
            return rgba;
        }
        const total = Math.min(width * height, Math.floor(rgba.length / 4));
        if (total <= 0) return rgba;
        const fullOpacity = Boolean(options && options.fullOpacity === true);
        let transparentCount = 0;
        for (let i = 0; i < total; i++) {
            if (rgba[i * 4 + 3] < 128) transparentCount++;
        }
        const hasAlphaBackground = transparentCount * 100 >= total * 8;
        if (hasAlphaBackground) {
            for (let i = 0; i < total; i++) {
                const offset = i * 4;
                const rawAlpha = rgba[offset + 3];
                let alpha = rawAlpha < 8 ? 0 : rawAlpha;
                if (fullOpacity && alpha > 0) {
                    alpha = alpha >= 72 ? 255 : Math.min(255, Math.round(((alpha - 8) / 64) * 255));
                }
                rgba[offset] = 255;
                rgba[offset + 1] = 255;
                rgba[offset + 2] = 255;
                rgba[offset + 3] = alpha;
            }
            return rgba;
        }
        let borderLumSum = 0;
        let borderCount = 0;
        const sampleBorder = (x, y) => {
            const offset = (y * width + x) * 4;
            if (offset + 3 >= rgba.length) return;
            borderLumSum += 0.2126 * rgba[offset] + 0.7152 * rgba[offset + 1] + 0.0722 * rgba[offset + 2];
            borderCount++;
        };
        for (let x = 0; x < width; x++) {
            sampleBorder(x, 0);
            if (height > 1) sampleBorder(x, height - 1);
        }
        for (let y = 1; y < height - 1; y++) {
            sampleBorder(0, y);
            if (width > 1) sampleBorder(width - 1, y);
        }
        const darkBackground = borderCount === 0 || (borderLumSum / borderCount) < 128;
        const low = fullOpacity ? 16 : 24;
        const high = fullOpacity ? 80 : 232;
        const span = high - low;
        for (let i = 0; i < total; i++) {
            const offset = i * 4;
            const lum = 0.2126 * rgba[offset] + 0.7152 * rgba[offset + 1] + 0.0722 * rgba[offset + 2];
            const signal = darkBackground ? lum : (255 - lum);
            let alpha;
            if (signal <= low) alpha = 0;
            else if (signal >= high) alpha = 255;
            else alpha = Math.round(((signal - low) / span) * 255);
            rgba[offset] = 255;
            rgba[offset + 1] = 255;
            rgba[offset + 2] = 255;
            rgba[offset + 3] = alpha;
        }
        return rgba;
    }

    const appearance = {
        createMediaCache,
        controls,
        surfaceControls,
        brandingControls,
        defaults,
        minScale,
        normalize,
        surfaceConfig,
        brandingConfig,
        wallpaperStyle,
        extractBorderColor,
        extractCanvasBorderColor,
        convertToMonochromeMaskRgba,
    };
    if (typeof module === 'object' && module && module.exports) module.exports = appearance;
    else globalThis.wallpaperAppearance = appearance;
})();
