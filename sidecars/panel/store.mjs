import { open, writeFile, mkdir, rename, rm, stat, lstat, readdir, readFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import appearance from '../../plugin/appearance.cjs';

const ICON_DATA_URL_RE = /^data:image\/(webp|png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/;
const ICON_MIME_BY_EXT = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const ICON_EXT_BY_SUBTYPE = { png: 'png', webp: 'webp', jpeg: 'jpg' };
const MAX_ICON_FILE_BYTES = 2 * 1024 * 1024;
const MAX_ICON_LIBRARY_ITEMS = 48;

function sanitizeIconStem(rawName) {
    const base = typeof rawName === 'string' ? rawName.replace(/\.[^./\\]+$/, '') : '';
    const cleaned = base
        .replace(/[<>:"/\\|?*\x00-\x1f]+/g, '-')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^[.\-\s]+|[.\-\s]+$/g, '')
        .slice(0, 32);
    return cleaned || 'icon';
}

function displayIconName(filename) {
    const stem = filename.replace(/\.[^.]+$/, '');
    return stem.replace(/-[0-9a-f]{12}$/i, '') || stem;
}

const RETRYABLE_RENAME_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);

async function renameWithRetry(from, to, attempts = 5) {
    for (let attempt = 1; ; attempt++) {
        try {
            await rename(from, to);
            return;
        } catch (error) {
            if (attempt >= attempts || !RETRYABLE_RENAME_CODES.has(error?.code)) throw error;
            await new Promise(done => setTimeout(done, 25 * attempt));
        }
    }
}

function signatureOf(source, info) {
    return `${source}:${info.mtimeMs}:${info.ctimeMs}:${info.size}:${info.ino}`;
}

function isSameWrite(written, published) {
    return published && published.ino === written.ino && published.dev === written.dev &&
        published.birthtimeMs === written.birthtimeMs && published.mtimeMs === written.mtimeMs &&
        published.size === written.size;
}

export class InvalidSettingsError extends Error {}

export class SettingsStore {
    constructor(directory, legacyProfile) {
        this.directory = directory;
        this.iconsDir = join(directory, 'icons');
        this.path = join(directory, 'settings.json');
        this.legacyPath = join(legacyProfile, 'antigravity-ui-wallpaper.json');
        this.queue = Promise.resolve();
        this.iconQueue = Promise.resolve();
        this.settings = appearance.normalize();
        this.signature = undefined;
        this.failedSignature = undefined;
        this.failedError = undefined;
    }

    async _inspect() {
        for (const [source, file] of [['main', this.path], ['legacy', this.legacyPath]]) {
            try {
                const info = await stat(file);
                return signatureOf(source, info);
            } catch (error) {
                if (error.code !== 'ENOENT') throw error;
            }
        }
        return 'default';
    }

    async _load() {
        for (const [source, file] of [['main', this.path], ['legacy', this.legacyPath]]) {
            let handle;
            try {
                handle = await open(file, 'r');
                const info = await handle.stat();
                const signature = signatureOf(source, info);
                const raw = await handle.readFile('utf8');
                try {
                    this.settings = appearance.normalize(JSON.parse(raw.replace(/^\uFEFF/, '')));
                } catch (error) {
                    const invalid = new InvalidSettingsError('背景设置文件已损坏，请保存当前设置以修复。', { cause: error });
                    this.failedSignature = signature;
                    this.failedError = invalid;
                    throw invalid;
                }
                this.signature = signature;
                this.failedSignature = undefined;
                this.failedError = undefined;
                return this.settings;
            } catch (error) {
                if (error.code !== 'ENOENT') throw error;
            } finally {
                await handle?.close();
            }
        }
        this.settings = appearance.normalize();
        this.signature = 'default';
        this.failedSignature = undefined;
        this.failedError = undefined;
        return this.settings;
    }

    reloadIfChanged() {
        const operation = this.queue.then(async () => {
            if (this.signature === undefined && this.failedSignature === undefined) {
                await this._load();
                return true;
            }
            const current = await this._inspect();
            if (current === this.signature) return false;
            if (current === this.failedSignature && this.failedError) throw this.failedError;
            await this._load();
            return true;
        });
        this.queue = operation.catch(() => {});
        return operation;
    }

    save(input) {
        const operation = this.queue.then(async () => {
            const settings = appearance.normalize(input);
            await mkdir(this.directory, { recursive: true });
            const temporary = this.path + '.' + randomUUID() + '.tmp';
            try {
                await writeFile(temporary, JSON.stringify(settings), { flag: 'wx' });
                const written = await stat(temporary);
                await renameWithRetry(temporary, this.path);
                // Another Sidecar may have replaced the shared path after our rename.
                const published = await stat(this.path).catch(error => {
                    if (error.code !== 'ENOENT') throw error;
                    return undefined;
                });
                this.signature = isSameWrite(written, published) ? signatureOf('main', published) : undefined;
                this.failedSignature = undefined;
                this.failedError = undefined;
                this.settings = settings;
            } finally {
                await rm(temporary, { force: true }).catch(() => {});
            }
            const iconToBackup = settings.homeLogoImage || settings.appLogoImage;
            if (iconToBackup) {
                await this.saveIcon(iconToBackup, settings.homeLogoImage ? 'home-logo' : 'app-logo').catch(() => {});
            }
            return settings;
        });
        this.queue = operation.catch(() => {});
        return operation;
    }

    ensureIconsDir() {
        return mkdir(this.iconsDir, { recursive: true });
    }

    iconPath(id) {
        if (typeof id !== 'string' || !id || id.startsWith('.') || id !== basename(id) || /[\\/:\0]/.test(id) ||
            !ICON_MIME_BY_EXT[extname(id).toLowerCase()]) throw new Error('图标文件名无效。');
        const root = resolve(this.iconsDir);
        const target = resolve(root, id);
        if (!target.startsWith(root + '\\') && !target.startsWith(root + '/')) throw new Error('图标路径越界。');
        return target;
    }

    async readIcon(id) {
        const path = this.iconPath(id);
        const info = await lstat(path);
        if (!info.isFile() || info.size <= 0 || info.size > MAX_ICON_FILE_BYTES) throw new Error('图标文件无效。');
        const buffer = await readFile(path);
        return { dataUrl: `data:${ICON_MIME_BY_EXT[extname(id).toLowerCase()]};base64,${buffer.toString('base64')}` };
    }

    listIcons({ metadataOnly = false } = {}) {
        const operation = this.iconQueue.then(async () => {
            await this.ensureIconsDir();
            const entries = await readdir(this.iconsDir, { withFileTypes: true });
            const items = [];
            for (const entry of entries) {
                if (!entry.isFile() || entry.name.startsWith('.') || entry.name.endsWith('.tmp')) continue;
                const ext = extname(entry.name).toLowerCase();
                const mime = ICON_MIME_BY_EXT[ext];
                if (!mime) continue;
                const fullPath = join(this.iconsDir, entry.name);
                try {
                    const info = await lstat(fullPath);
                    if (!info.isFile() || info.size <= 0 || info.size > MAX_ICON_FILE_BYTES) continue;
                    items.push({
                        id: entry.name,
                        name: displayIconName(entry.name),
                        size: info.size,
                        mtimeMs: Math.round(info.mtimeMs),
                        signature: signatureOf('icon', info),
                    });
                } catch (error) {
                    if (error.code !== 'ENOENT') throw error;
                }
            }
            items.sort((a, b) => b.mtimeMs - a.mtimeMs || a.id.localeCompare(b.id));
            const icons = items.slice(0, MAX_ICON_LIBRARY_ITEMS);
            if (!metadataOnly) {
                for (const item of icons) Object.assign(item, await this.readIcon(item.id));
            }
            return { directory: this.iconsDir, icons };
        });
        this.iconQueue = operation.catch(() => {});
        return operation;
    }

    saveIcon(dataUrl, rawName = '') {
        const operation = this.iconQueue.then(async () => {
            if (typeof dataUrl !== 'string' || !dataUrl || dataUrl.length > MAX_ICON_FILE_BYTES) {
                throw new Error('图标数据无效或体积过大。');
            }
            const match = ICON_DATA_URL_RE.exec(dataUrl);
            if (!match) throw new Error('图标格式无效，仅支持 PNG / JPG / WebP。');
            const subtype = match[1];
            const buffer = Buffer.from(match[2], 'base64');
            if (!buffer.length || buffer.length > MAX_ICON_FILE_BYTES) {
                throw new Error('图标文件体积无效。');
            }
            const hash12 = createHash('sha256').update(buffer).digest('hex').slice(0, 12);
            await this.ensureIconsDir();
            const existingEntries = await readdir(this.iconsDir, { withFileTypes: true });
            for (const entry of existingEntries) {
                if (!entry.isFile() || entry.name.startsWith('.') || entry.name.endsWith('.tmp')) continue;
                const ext = extname(entry.name).toLowerCase();
                const mime = ICON_MIME_BY_EXT[ext];
                if (!mime) continue;
                const fullPath = join(this.iconsDir, entry.name);
                try {
                    const info = await stat(fullPath);
                    if (info.size !== buffer.length) continue;
                    const existingBuf = await readFile(fullPath);
                    if (existingBuf.equals(buffer)) {
                        return {
                            id: entry.name,
                            name: displayIconName(entry.name),
                            dataUrl: `data:${mime};base64,${existingBuf.toString('base64')}`,
                            size: info.size,
                            mtimeMs: Math.round(info.mtimeMs),
                        };
                    }
                } catch {}
            }
            const ext = ICON_EXT_BY_SUBTYPE[subtype] || 'png';
            const stem = sanitizeIconStem(rawName);
            const filename = `${stem}-${hash12}.${ext}`;
            const targetPath = join(this.iconsDir, filename);
            const temporary = targetPath + '.' + randomUUID() + '.tmp';
            try {
                await writeFile(temporary, buffer, { flag: 'wx' });
                await renameWithRetry(temporary, targetPath);
            } finally {
                await rm(temporary, { force: true }).catch(() => {});
            }
            const info = await stat(targetPath);
            return {
                id: filename,
                name: stem,
                dataUrl: `data:image/${subtype};base64,${buffer.toString('base64')}`,
                size: info.size,
                mtimeMs: Math.round(info.mtimeMs),
            };
        });
        this.iconQueue = operation.catch(() => {});
        return operation;
    }

    deleteIcon(id) {
        const operation = this.iconQueue.then(async () => {
            const target = this.iconPath(id);
            try {
                await rm(target, { force: false });
                return true;
            } catch (error) {
                if (error?.code === 'ENOENT') return false;
                throw error;
            }
        });
        this.iconQueue = operation.catch(() => {});
        return operation;
    }
}
