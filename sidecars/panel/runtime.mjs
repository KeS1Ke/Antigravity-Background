import { readFile } from 'node:fs/promises';
import { Agent as HttpAgent, request as httpRequest } from 'node:http';
import { join } from 'node:path';
import { installWallpaper, installPluginPanelSurface, RENDERER_VERSION, RENDERER_REVISION } from './renderer.mjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';

const loopback = new Set(['127.0.0.1', 'localhost', '[::1]']);
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX_WS_FRAME_BYTES = 64 * 1024 * 1024;
let cachedInstallWallpaperSource;
let cachedInstallPluginPanelSource;
function compactFunctionSource(source) {
    return source
        .replace(/^[ \t]*\/\/[^\r\n]*\r?\n/gm, '')
        .replace(/^[ \t]+/gm, '')
        .replace(/\r?\n{2,}/g, '\n');
}
function getInstallWallpaperSource() {
    return (cachedInstallWallpaperSource ??= compactFunctionSource(installWallpaper.toString()));
}
function getInstallPluginPanelSource() {
    return (cachedInstallPluginPanelSource ??= compactFunctionSource(installPluginPanelSurface.toString()));
}
const RENDERER_KEY = `${RENDERER_VERSION}:${RENDERER_REVISION}`;
const DISABLED_KEY = RENDERER_KEY + ':disabled';
const PLUGIN_HEARTBEAT_SKIP_MS = 3000;
const NON_HOST_REPROBE_MS = 15000;
const ATTACH_RETRY_DELAYS = [80, 120, 200, 350, 600, 1000, 1500];
const HOST_PROBE_EXPRESSION = '(window === window.top && Boolean(window.electronNative && window.nativeStorage)) ? true : (document.readyState === "complete" ? "SETTLED" : "LOADING")';
function buildPluginEarlyGuardSource(hostColorScheme = 'dark') {
    const scheme = hostColorScheme === 'light' ? 'light' : 'dark';
    return '(() => {' +
        'if (window === window.top) return;' +
        'const apply = () => {' +
        'if (document.documentElement?.dataset?.agUiPanelNative === "true" || window.__antigravityUiPluginSurface) return;' +
        'if (typeof window.__agUiEarlyGuard === "function") return;' +
        'try {' +
        'const s = new CSSStyleSheet();' +
        `s.replaceSync('html:not([data-ag-ui-panel-native="true"]){color-scheme:${scheme}!important;background-color:transparent!important;background-image:none!important}html:not([data-ag-ui-panel-native="true"])>body{background-color:transparent!important;background-image:none!important}');` +
        'document.adoptedStyleSheets = [...document.adoptedStyleSheets, s];' +
        'let timer = 0;' +
        'const guard = () => { clearTimeout(timer); document.adoptedStyleSheets = document.adoptedStyleSheets.filter(x => x !== s); if (window.__agUiEarlyGuard === guard) delete window.__agUiEarlyGuard; };' +
        'timer = setTimeout(guard, 3000);' +
        'window.__agUiEarlyGuard = guard;' +
        '} catch {}' +
        '};' +
        'if (document.documentElement) apply();' +
        'else new MutationObserver((_, o) => { if (document.documentElement) { o.disconnect(); apply(); } }).observe(document, { childList: true });' +
        '})();';
}
const COLLECT_PLUGIN_SLOTS_RAW =
    'const rightBody = document.querySelector(\'[data-side-panel-body]:not([data-has-browser-hole="true"])\');' +
    'const rawEntries = [];' +
    'const seen = new Set();' +
    'const collectRaw = (iframe, slot) => {' +
    'if (!iframe || seen.has(iframe)) return;' +
    'seen.add(iframe);' +
    'const sidecarId = slot?.getAttribute("data-sidecar-id") || "";' +
    'const src = iframe.getAttribute("src") || "";' +
    'if (sidecarId === "antigravity-ui/panel" || /^plugin:\\/\\/antigravity-ui--panel-/i.test(src)) return;' +
    'rawEntries.push({ iframe, slot, sidecarId, src, frameId: iframe.getAttribute("data-ag-ui-frame-id") || "", testId: slot?.getAttribute("data-testid") || "direct", frameKey: slot?.getAttribute("data-frame-key") || "", visible: slot?.getAttribute("data-visible") || "", slotStyle: slot?.getAttribute("style") || "", slotClass: slot?.getAttribute("class") || "" });' +
    '};' +
    'for (const overlay of document.querySelectorAll(".agy-sheet > .pointer-events-none.overflow-clip")) {' +
    'for (const slot of overlay.children) {' +
    'if (slot.tagName !== "DIV" && !slot.hasAttribute("data-testid")) continue;' +
    'for (const iframe of slot.querySelectorAll("iframe")) collectRaw(iframe, slot);' +
    '}' +
    '}' +
    'if (rightBody) { for (const iframe of rightBody.querySelectorAll("iframe")) collectRaw(iframe, null); }';
const PLUGIN_SLOT_SCAN_BODY =
    COLLECT_PLUGIN_SLOTS_RAW +
    'const agRenderer = window.__antigravityUiRenderer;' +
    'const rawSig = (agRenderer?.layoutVersion ?? -1) + "|" + (rightBody ? "1:" + (rightBody.getAttribute("style") || "") : "0") + "\\n" + rawEntries.map(e => e.testId + "|" + e.sidecarId + "|" + e.frameKey + "|" + e.src + "|" + e.visible + "|" + e.frameId + "|" + e.slotStyle + "|" + e.slotClass).join("\\n");' +
    'if (agRenderer && agRenderer.slotScanCache && agRenderer.slotScanCache.rawSig === rawSig) return agRenderer.slotScanCache.result;' +
    'let rightRect;' +
    'const getRightRect = () => { if (rightRect !== undefined) return rightRect; const r = rightBody ? rightBody.getBoundingClientRect() : null; rightRect = (r && r.width > 0 && r.height > 0) ? r : null; return rightRect; };' +
    'const known = []; const unknownFlags = []; const allFlags = []; const sigs = [];' +
    'for (const e of rawEntries) {' +
    'let isRightPanel = true;' +
    'if (e.slot && e.visible === "true") {' +
    'const r = e.slot.getBoundingClientRect();' +
    'if (r.width > 0 && r.height > 0) {' +
    'const rr = getRightRect();' +
    'if (!rr) { isRightPanel = false; }' +
    'else {' +
    'const cx = r.left + r.width / 2; const cy = r.top + r.height / 2;' +
    'isRightPanel = cx >= rr.left - 8 && cx <= rr.right + 8 && cy >= rr.top - 8 && cy <= rr.bottom + 8;' +
    '}' +
    '}' +
    '}' +
    'allFlags.push(isRightPanel);' +
    'if (e.frameId) known.push([e.frameId, isRightPanel]); else unknownFlags.push(isRightPanel);' +
    'sigs.push(e.testId + "|" + e.sidecarId + "|" + e.frameKey + "|" + e.src + "|" + e.visible + "|" + (isRightPanel ? "1" : "0"));' +
    '}' +
    'const scanResult = { sig: sigs.join("\\n"), known, unknownFlags, allFlags };' +
    'if (agRenderer) agRenderer.slotScanCache = { rawSig, result: scanResult };' +
    'return scanResult;';
const PLUGIN_SLOT_SCAN_EXPRESSION = '(() => {' + PLUGIN_SLOT_SCAN_BODY + '})()';
const PLUGIN_SLOT_UNKNOWN_ELEMENTS_EXPRESSION = '(() => {' + COLLECT_PLUGIN_SLOTS_RAW + 'return rawEntries.filter(e => !e.frameId).map(e => e.iframe); })()';
const PLUGIN_SLOT_ELEMENTS_EXPRESSION = '(() => {' + COLLECT_PLUGIN_SLOTS_RAW + 'return rawEntries.map(e => e.iframe); })()';
// Only renew the exact same lease. Navigation or a new owner/generation must
// take the full path, where shouldIgnoreLease arbitrates before disposal.
function disabledTouchExpression({ owner, generation }, plugin) {
    const guard = plugin
        ? 'if(window===window.top)return {value:false};if(document.documentElement?.dataset?.agUiPanelNative==="true")return {value:"NATIVE"};'
        : 'if(window!==window.top||!window.electronNative||!window.nativeStorage)return {value:false};';
    return '(()=>{' + guard +
        'const active=window.' + (plugin ? '__antigravityUiPluginSurface' : '__antigravityUiRenderer') + ';' +
        `if(!active?.empty||active.version!==${RENDERER_VERSION}||active.revision!==${RENDERER_REVISION}` +
        `||active.generation!==${JSON.stringify(generation)}||active.owner!==${JSON.stringify(owner)})return {value:"NEED_FULL"};` +
        'active.touch();return {value:"' + (plugin ? 'DISPOSED' : 'OK') + '"}})()';
}
const FAST_TOUCH_PREFIX =
    '(async (owner, generation, scanSlots) => {' +
    'const fail = value => ({ value, layout: null, hostColorScheme: null, pluginSlotScan: null });' +
    'if (window !== window.top || !window.electronNative || !window.nativeStorage) return fail(false);' +
    'const active = window.__antigravityUiRenderer;' +
    `if (!active || active.version !== ${RENDERER_VERSION} || active.revision !== ${RENDERER_REVISION} || active.empty) return fail("NEED_FULL");` +
    'const ag = Number.isFinite(active.generation) ? active.generation : 0;' +
    'const ig = Number.isFinite(generation) ? generation : 0;' +
    'if (ag !== ig ? ag > ig : String(active.owner ?? "") > String(owner ?? "")) return fail("IGNORED");' +
    'if (String(active.owner ?? "") !== String(owner ?? "")) return fail("NEED_UPDATE");' +
    'active.owner = owner; active.generation = generation;' +
    'active.touch(); await active.syncTitlebar();' +
    'const ok = window.__antigravityUiRenderer === active;' +
    'return { value: ok ? "OK" : "IGNORED", layout: ok ? (active.layout ?? null) : null, hostColorScheme: ok ? (active.hostColorScheme ?? "dark") : null, pluginSlotScan: (ok && scanSlots) ? (() => {' + PLUGIN_SLOT_SCAN_BODY + '})() : null };' +
    '})(';
const FAST_EVAL_PREFIX =
    '(async (p, scanSlots) => {' +
    'const fail = value => ({ value, layout: null, hostColorScheme: null, pluginSlotScan: null });' +
    'if (window !== window.top || !window.electronNative || !window.nativeStorage) return fail(false);' +
    'const active = window.__antigravityUiRenderer;' +
    'if (!active) return fail(((p.css && p.image === undefined && p.imageHash) || (p.branding?.appLogoImage === undefined && p.branding?.appLogoHash) || (p.branding?.homeLogoImage === undefined && !p.branding?.homeLogoHidden && p.branding?.homeLogoHash)) ? "NEED_IMAGE" : "NEED_FULL");' +
    `if (active.version !== ${RENDERER_VERSION} || active.revision !== ${RENDERER_REVISION} || active.empty) return fail("NEED_FULL");` +
    'const ag = Number.isFinite(active.generation) ? active.generation : 0;' +
    'const ig = Number.isFinite(p.generation) ? p.generation : 0;' +
    'if (ag !== ig ? ag > ig : String(active.owner ?? "") > String(p.owner ?? "")) return fail("IGNORED");' +
    'if (p.css && p.image === undefined && p.imageHash && active.imageHash !== p.imageHash) return fail("NEED_IMAGE");' +
    'if (p.branding?.appLogoImage === undefined && p.branding?.appLogoHash && active.appLogoHash !== p.branding.appLogoHash) return fail("NEED_IMAGE");' +
    'if (p.branding?.homeLogoImage === undefined && !p.branding?.homeLogoHidden && p.branding?.homeLogoHash && active.homeLogoHash !== p.branding.homeLogoHash) return fail("NEED_IMAGE");' +
    'active.owner = p.owner; active.generation = p.generation;' +
    'active.update(p); await active.syncTitlebar();' +
    'const ok = window.__antigravityUiRenderer === active;' +
    'return { value: ok ? "OK" : "IGNORED", layout: ok ? (active.layout ?? null) : null, hostColorScheme: ok ? (active.hostColorScheme ?? "dark") : null, pluginSlotScan: (ok && scanSlots) ? (() => {' + PLUGIN_SLOT_SCAN_BODY + '})() : null };' +
    '})(';
const FAST_PLUGIN_EVAL_PREFIX =
    '(async (p) => {' +
    'if (window === window.top) return { value: false, colorScheme: null };' +
    'if (document.documentElement?.dataset?.agUiPanelNative === "true") return { value: "NATIVE", colorScheme: null };' +
    'const active = window.__antigravityUiPluginSurface;' +
    'if (!active) return { value: "NEED_FULL", colorScheme: null };' +
    `if (active.version !== ${RENDERER_VERSION} || active.revision !== ${RENDERER_REVISION} || active.empty) return { value: "NEED_FULL", colorScheme: null };` +
    'const ag = Number.isFinite(active.generation) ? active.generation : 0;' +
    'const ig = Number.isFinite(p.generation) ? p.generation : 0;' +
    'if (ag !== ig ? ag > ig : String(active.owner ?? "") > String(p.owner ?? "")) return { value: "IGNORED", colorScheme: null };' +
    'active.owner = p.owner; active.generation = p.generation;' +
    'active.update(p);' +
    'return { value: window.__antigravityUiPluginSurface === active ? "OK" : "IGNORED", colorScheme: window.__antigravityUiPluginSurface === active ? (active.colorScheme ?? null) : null };' +
    '})(';

function missingPortError(message, cause) {
    const error = new Error(message, cause ? { cause } : undefined);
    error.code = 'MISSING_DEVTOOLS_PORT';
    return error;
}

function fetchLoopbackJson(port, pathname, timeoutMs = 2000, agent = false) {
    return new Promise((resolve, reject) => {
        let settled = false;
        const finish = (error, value) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (error) reject(error);
            else resolve(value);
        };
        const req = httpRequest({
            host: '127.0.0.1',
            port,
            path: pathname,
            method: 'GET',
            agent,
            ...(agent ? {} : { headers: { Connection: 'close' } }),
        }, res => {
            const status = res.statusCode || 0;
            if (status < 200 || status >= 300) {
                res.resume();
                finish(Object.assign(new Error('HTTP ' + status), { kind: 'http', status }));
                return;
            }
            const chunks = [];
            res.on('data', chunk => chunks.push(chunk));
            res.on('end', () => {
                try {
                    finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8')));
                } catch (cause) {
                    finish(Object.assign(new Error('Invalid JSON'), { kind: 'json', cause }));
                }
            });
            res.on('error', cause => finish(Object.assign(new Error('Response error'), { kind: 'network', cause })));
        });
        const timer = setTimeout(() => {
            const cause = new Error('Timeout');
            req.destroy(cause);
            finish(Object.assign(new Error('Timeout'), { kind: 'network', cause }));
        }, timeoutMs);
        req.on('error', cause => finish(Object.assign(new Error('Request error'), { kind: 'network', cause })));
        req.end();
    });
}

function encodeWsFrame(opcode, payload) {
    const len = payload.length;
    const headerLen = 6 + (len < 126 ? 0 : len <= 65535 ? 2 : 8);
    const frame = Buffer.allocUnsafe(headerLen + len);
    frame[0] = 0x80 | (opcode & 0x0f);
    let offset = 2;
    if (len < 126) {
        frame[1] = 0x80 | len;
    } else if (len <= 65535) {
        frame[1] = 0x80 | 126;
        frame.writeUInt16BE(len, 2);
        offset = 4;
    } else {
        frame[1] = 0x80 | 127;
        frame.writeBigUInt64BE(BigInt(len), 2);
        offset = 10;
    }
    const mask = randomBytes(4);
    mask.copy(frame, offset);
    offset += 4;
    const mask32 = mask.readUInt32LE(0);
    const limit4 = len & ~3;
    let i = 0;
    for (; i < limit4; i += 4) {
        frame.writeUInt32LE((payload.readUInt32LE(i) ^ mask32) >>> 0, offset + i);
    }
    for (; i < len; i++) frame[offset + i] = payload[i] ^ mask[i & 3];
    return frame;
}

export class Connection {
    constructor(url) {
        this.url = url;
        this.pending = new Map();
        this.nextId = 0;
        this.socket = null;
        this.openingReq = null;
        this.readyState = 0;
        this.chunks = [];
        this.bufferedBytes = 0;
        this.fragments = null;
        this.fragmentBytes = 0;
        this.lastImageHash = undefined;
        this.lastAppLogoHash = undefined;
        this.lastHomeLogoHash = undefined;
        this.lastLayout = null;
        this.hostColorScheme = 'dark';
        this.installedKey = undefined;
        this.nonHost = false;
        this.nonHostSettled = false;
        this.nonHostUrl = '';
        this.nonHostCheckedAt = 0;
        this.hostVerified = false;
        this.lastHostPayloadSig = undefined;
        this.lastSidebarSig = undefined;
        this.pluginSlotSignature = '';
        this.rightPanelFrameIds = new Set();
        this.nonRightPanelFrameIds = new Set();
        this.iframeSchemeByFrameId = new Map();
        this.lastPluginPayloadSig = undefined;
        this.lastPluginSyncedAt = 0;
        this.lastPluginColorScheme = null;
        this.lastPluginDisabledAt = 0;
        this.lastPluginSlotScan = null;
        this.earlyScriptId = '';
        this.earlyScriptScheme = '';
        this.schemeBindingRegistered = false;
        this.eventListeners = new Set();
        this.onClose = null;
        this.attachedIframeSessions = new Map();
        this.attachedIframeBySessionId = new Map();
        this.hostEventsSetup = false;
        this.hostEventsPromise = null;
        this.initializingAutoAttach = false;
    }

    onEvent(listener) {
        this.eventListeners.add(listener);
        return () => this.eventListeners.delete(listener);
    }

    _notifyClose() {
        const cb = this.onClose;
        this.onClose = null;
        if (cb) {
            try { cb(); } catch {}
        }
    }

    _resetBuffers() {
        this.chunks = [];
        this.bufferedBytes = 0;
        this.fragments = null;
        this.fragmentBytes = 0;
    }

    _rejectAllPending(message) {
        if (this.pending.size === 0) return;
        for (const operation of this.pending.values()) {
            clearTimeout(operation.timer);
            operation.reject(new Error(message));
        }
        this.pending.clear();
    }

    _handleMessage(text) {
        let reply;
        try {
            reply = JSON.parse(text);
        } catch {
            return;
        }
        if (reply?.id === undefined) {
            if (reply?.method && this.eventListeners.size > 0) {
                for (const listener of this.eventListeners) {
                    try { listener(reply); } catch {}
                }
            }
            return;
        }
        const operation = this.pending.get(reply.id);
        if (!operation) return;
        this.pending.delete(reply.id);
        clearTimeout(operation.timer);
        if (reply.error) {
            const detail = reply.error.message ? `${reply.error.code} (${reply.error.message})` : reply.error.code;
            operation.reject(new Error('界面命令失败：' + detail));
        } else {
            operation.resolve(reply.result);
        }
    }

    _onData(chunk) {
        if (!chunk?.length || this.readyState !== 1) return;
        this.chunks.push(chunk);
        this.bufferedBytes += chunk.length;
        while (this.readyState === 1 && this.bufferedBytes >= 2) {
            if (this.chunks.length > 1 && this.chunks[0].length < 14) {
                this.chunks = [Buffer.concat(this.chunks, this.bufferedBytes)];
            }
            const head = this.chunks[0];
            const fin = (head[0] & 0x80) !== 0;
            const opcode = head[0] & 0x0f;
            const masked = (head[1] & 0x80) !== 0;
            let payloadLen = head[1] & 0x7f;
            let headerLen = 2;
            if (payloadLen === 126) {
                if (this.bufferedBytes < 4) return;
                payloadLen = head.readUInt16BE(2);
                headerLen = 4;
            } else if (payloadLen === 127) {
                if (this.bufferedBytes < 10) return;
                const bigLen = head.readBigUInt64BE(2);
                if (bigLen > BigInt(MAX_WS_FRAME_BYTES)) { this.close(); return; }
                payloadLen = Number(bigLen);
                headerLen = 10;
            }
            if (payloadLen > MAX_WS_FRAME_BYTES) { this.close(); return; }
            if (masked) headerLen += 4;
            const frameLen = headerLen + payloadLen;
            if (this.bufferedBytes < frameLen) return;

            const buf = this.chunks.length === 1 ? this.chunks[0] : Buffer.concat(this.chunks, this.bufferedBytes);
            let payload = buf.subarray(headerLen, frameLen);
            if (masked) {
                const mask = buf.subarray(headerLen - 4, headerLen);
                const unmasked = Buffer.allocUnsafe(payloadLen);
                for (let i = 0; i < payloadLen; i++) unmasked[i] = payload[i] ^ mask[i & 3];
                payload = unmasked;
            }
            if (frameLen === buf.length) {
                this.chunks = [];
                this.bufferedBytes = 0;
            } else {
                const rest = buf.subarray(frameLen);
                this.chunks = [rest];
                this.bufferedBytes = rest.length;
            }

            if (opcode === 0x8) {
                if (this.socket && !this.socket.destroyed) {
                    try { this.socket.write(encodeWsFrame(0x8, Buffer.alloc(0))); } catch {}
                }
                this.close();
                return;
            }
            if (opcode === 0x9) {
                if (this.socket && !this.socket.destroyed) {
                    try { this.socket.write(encodeWsFrame(0xa, payload.length <= 125 ? payload : payload.subarray(0, 125))); } catch {}
                }
                continue;
            }
            if (opcode === 0xa) continue;

            if (opcode === 0x1 || opcode === 0x2) {
                if (fin) {
                    this.fragments = null;
                    this.fragmentBytes = 0;
                    this._handleMessage(payload.toString('utf8'));
                } else {
                    this.fragments = [Buffer.from(payload)];
                    this.fragmentBytes = payload.length;
                }
            } else if (opcode === 0x0 && this.fragments) {
                if (this.fragmentBytes + payload.length > MAX_WS_FRAME_BYTES) { this.close(); return; }
                this.fragments.push(Buffer.from(payload));
                this.fragmentBytes += payload.length;
                if (fin) {
                    const merged = Buffer.concat(this.fragments, this.fragmentBytes);
                    this.fragments = null;
                    this.fragmentBytes = 0;
                    this._handleMessage(merged.toString('utf8'));
                }
            }
        }
    }

    async open() {
        let parsed;
        try {
            parsed = new URL(this.url);
        } catch {
            throw new Error('界面连接失败。');
        }
        if (parsed.protocol !== 'ws:') throw new Error('界面连接失败。');
        const key = randomBytes(16).toString('base64');
        const expectedAccept = createHash('sha1').update(key + WS_GUID).digest('base64');

        await new Promise((resolve, reject) => {
            let settled = false;
            const req = httpRequest({
                host: parsed.hostname.replace(/^\[|\]$/g, ''),
                port: Number(parsed.port) || 80,
                path: (parsed.pathname || '/') + (parsed.search || ''),
                agent: false,
                headers: {
                    Host: parsed.host,
                    Connection: 'Upgrade',
                    Upgrade: 'websocket',
                    'Sec-WebSocket-Key': key,
                    'Sec-WebSocket-Version': '13',
                },
            });
            this.openingReq = req;
            const fail = message => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                if (this.openingReq === req) this.openingReq = null;
                this.readyState = 2;
                req.destroy();
                reject(new Error(message));
            };
            const timer = setTimeout(() => fail('界面连接超时。'), 3000);
            req.once('upgrade', (res, socket, head) => {
                if (settled || this.readyState === 2) { socket.destroy(); return; }
                if (res.headers['sec-websocket-accept'] !== expectedAccept) {
                    socket.destroy();
                    fail('界面连接失败。');
                    return;
                }
                settled = true;
                clearTimeout(timer);
                if (this.openingReq === req) this.openingReq = null;
                socket.setNoDelay(true);
                this.socket = socket;
                this.readyState = 1;
                socket.on('data', data => this._onData(data));
                socket.on('close', () => {
                    this.readyState = 2;
                    this._resetBuffers();
                    this._rejectAllPending('界面连接已断开。');
                    this._notifyClose();
                });
                socket.on('error', () => socket.destroy());
                resolve();
                if (head?.length) this._onData(head);
            });
            req.once('response', res => { res.resume(); fail('界面连接失败。'); });
            req.once('error', () => fail('界面连接失败。'));
            req.once('close', () => fail('界面连接已断开。'));
            req.end();
        });
    }

    _sendCommand(method, params = {}, sessionId = undefined) {
        return new Promise((resolve, reject) => {
            if (this.readyState !== 1 || !this.socket || this.socket.destroyed) {
                return reject(new Error('界面连接已断开。'));
            }
            const id = ++this.nextId;
            const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('界面命令超时。')); }, 3000);
            this.pending.set(id, { resolve, reject, timer });
            try {
                const payload = sessionId ? { id, sessionId, method, params } : { id, method, params };
                this.socket.write(encodeWsFrame(0x1, Buffer.from(JSON.stringify(payload), 'utf8')));
            } catch (error) {
                this.pending.delete(id);
                clearTimeout(timer);
                reject(error);
            }
        });
    }

    command(method, params = {}) {
        return this._sendCommand(method, params);
    }

    close() {
        if (this.readyState === 2) return;
        this.readyState = 2;
        this._resetBuffers();
        this._rejectAllPending('界面连接已断开。');
        this._notifyClose();
        if (this.openingReq) {
            this.openingReq.destroy();
            this.openingReq = null;
        }
        if (this.socket && !this.socket.destroyed) this.socket.destroy();
    }
}

class FlattenedSession {
    constructor(parent, sessionId, targetId, url = '') {
        this.parent = parent;
        this.sessionId = sessionId;
        this.targetId = targetId;
        this.url = url;
        this.closed = false;
        this.installedKey = undefined;
        this.lastPluginPayloadSig = undefined;
        this.lastPluginSyncedAt = 0;
        this.lastPluginColorScheme = null;
        this.lastPluginDisabledAt = 0;
        this.earlyScriptId = '';
        this.earlyScriptScheme = '';
        this.schemeBindingRegistered = false;
    }

    get readyState() {
        return this.closed ? 2 : this.parent.readyState;
    }

    command(method, params = {}) {
        if (this.closed) return Promise.reject(new Error('界面连接已断开。'));
        return this.parent._sendCommand(method, params, this.sessionId);
    }

    close() {
        this.closed = true;
    }
}

export function validTarget(target, inspectorPort, hostPort) {
    try {
        const page = new URL(target.url);
        const socket = new URL(target.webSocketDebuggerUrl);
        return target.type === 'page' && loopback.has(page.hostname) &&
            ['https:', 'http:'].includes(page.protocol) && Boolean(page.port) &&
            (hostPort === undefined || page.protocol === 'https:' || page.port === hostPort) &&
            socket.protocol === 'ws:' && loopback.has(socket.hostname) &&
            Number(socket.port) === inspectorPort;
    } catch {
        return false;
    }
}

export function validIframeTarget(target, inspectorPort, hostIds) {
    try {
        if (target?.type !== 'iframe' || !target.id || !target.parentId || !hostIds.has(target.parentId)) {
            return false;
        }
        if (typeof target.url === 'string' && /^plugin:\/\/antigravity-ui--panel-/i.test(target.url)) {
            return false;
        }
        const socket = new URL(target.webSocketDebuggerUrl);
        return socket.protocol === 'ws:' && loopback.has(socket.hostname) &&
            Number(socket.port) === inspectorPort;
    } catch {
        return false;
    }
}

function computeSidebarPayload(surfaces) {
    const opts = surfaces && typeof surfaces === 'object' && !Array.isArray(surfaces) ? surfaces : {};
    const cover = opts.sidebarCover !== false;
    const rawOpacity = opts.sidebarOpacity;
    const opacity = typeof rawOpacity === 'number' && Number.isFinite(rawOpacity)
        ? Math.min(100, Math.max(0, Math.round(rawOpacity)))
        : 100;
    const rawBlur = opts.sidebarBlur;
    const blur = typeof rawBlur === 'number' && Number.isFinite(rawBlur)
        ? Math.min(30, Math.max(0, Math.round(rawBlur)))
        : 0;
    return {
        cover,
        alpha: cover ? opacity : 0,
        blur: cover && blur > 0 ? blur : 0,
    };
}

function computeHostPayloadSig(payload) {
    if (!payload?.enabled) return '';
    const b = payload.branding && typeof payload.branding === 'object' ? payload.branding : null;
    const brandPart = b
        ? `${b.appLogoHash || ''}|${b.homeLogoHash || ''}|${b.homeLogoHidden ? 1 : 0}|${b.homeLogoSize ?? ''}|${b.homeLogoOpacity ?? ''}|${b.homeLogoMask !== false ? 1 : 0}`
        : '';
    return `${payload.css || ''}\0${payload.imageHash || ''}\0${JSON.stringify(payload.surfaces || {})}\0${brandPart}`;
}

export class WallpaperRuntime {
    constructor(profile, style, enabled, hostPort) {
        this.profile = profile;
        this.style = style;
        this.enabled = enabled;
        this.hostPort = hostPort;
        this.httpAgent = new HttpAgent({ keepAlive: true, maxSockets: 2 });
        this.cachedInspectorPort = 0;
        this.connections = new Map();
        this.pluginConnections = new Map();
        this.hostTargetByUrl = new Map();
        this.targetUrlByWsUrl = new Map();
        this.exactHostPortUrls = new Set();
        this.iframeTargetsByParent = new Map();
        this.lastLayout = null;
        this.health = { windows: 0, error: '等待 Antigravity 界面连接。' };
        this.stopped = false;
        this.owner = randomUUID();
        this.generation = Date.now();
        this.dirty = false;
        this.pendingDiscover = false;
        this.pendingActivate = false;
        this.lastDiscoveryAt = 0;
        this.lastDesired = null;
        this.quickSyncTimers = new Map();
        this.quickSyncInFlight = new Map();
        this.quickSyncPending = new Set();
        this.timer = undefined;
        this.timerToken = 0;
    }

    isDirty() {
        return this.dirty;
    }

    stopTimer() {
        this.timerToken++;
        if (this.timer !== undefined) {
            clearTimeout(this.timer);
            this.timer = undefined;
        }
    }

    start(tick = () => this.update(false, true)) {
        this.stopTimer();
        const token = ++this.timerToken;
        let retryStep = 0;
        const scheduleNext = () => {
            if (this.stopped || token !== this.timerToken) return;
            let delayMs;
            if (this.health.windows > 0) {
                retryStep = 0;
                delayMs = 1500;
            } else {
                delayMs = ATTACH_RETRY_DELAYS[Math.min(retryStep, ATTACH_RETRY_DELAYS.length - 1)];
                if (retryStep < ATTACH_RETRY_DELAYS.length - 1) retryStep++;
            }
            this.timer = setTimeout(() => {
                this.timer = undefined;
                if (this.stopped || token !== this.timerToken) return;
                runTick();
            }, delayMs);
        };
        const runTick = () => {
            Promise.resolve()
                .then(() => tick())
                .catch(() => {})
                .finally(() => { scheduleNext(); });
        };
        runTick();
    }

    update(activate = false, discover = !activate) {
        if (this.stopped) return Promise.resolve();
        if (activate) this.generation = Math.max(Date.now(), this.generation + 1);
        this.dirty = true;
        this.pendingDiscover ||= discover;
        this.pendingActivate ||= activate;
        this.operation ??= this.drain();
        return this.operation;
    }

    async drain() {
        try {
            while (this.dirty && !this.stopped) {
                this.dirty = false;
                const discover = this.pendingDiscover;
                const activate = this.pendingActivate;
                this.pendingDiscover = false;
                this.pendingActivate = false;
                await this.apply({ discover, activate });
            }
        } finally {
            this.operation = undefined;
        }
    }

    async discoverTargets() {
        let port = 0;
        let list;
        if (this.cachedInspectorPort > 0 && this.connections.size > 0) {
            try {
                const candidate = await fetchLoopbackJson(this.cachedInspectorPort, '/json/list', 2000, this.httpAgent);
                if (Array.isArray(candidate)) {
                    port = this.cachedInspectorPort;
                    list = candidate;
                } else {
                    this.cachedInspectorPort = 0;
                }
            } catch {
                this.cachedInspectorPort = 0;
            }
        }
        if (!list) {
            this.cachedInspectorPort = 0;
            let file;
            try {
                file = await readFile(join(this.profile, 'DevToolsActivePort'), 'utf8');
            } catch (error) {
                if (error.code === 'ENOENT') {
                    throw missingPortError('未检测到 Antigravity 本地调试端口，背景暂未附加（可能未使用快捷方式启动，或客户端更新覆盖了自启开关）。', error);
                }
                throw error;
            }
            const firstLine = file.replace(/^\uFEFF/, '').split(/\r?\n/)[0]?.trim() || '';
            port = Number(firstLine);
            if (!firstLine || !Number.isInteger(port) || port < 1 || port > 65535) {
                throw missingPortError('Antigravity 本地调试端口文件无效，背景暂未附加（请尝试修复快捷方式并重启客户端）。');
            }
            try {
                list = await fetchLoopbackJson(port, '/json/list', 2000, this.httpAgent);
            } catch (error) {
                if (error?.kind === 'http') {
                    throw missingPortError('Antigravity 本地调试端口响应异常（可能端口已失效或被占用），请尝试修复快捷方式并重启客户端。');
                }
                if (error?.kind === 'json') {
                    throw missingPortError('Antigravity 本地调试端口返回格式无效，请尝试修复快捷方式并重启客户端。', error.cause || error);
                }
                throw missingPortError('无法连接到 Antigravity 本地调试端口（可能存在残留端口文件或未使用快捷方式启动），请尝试修复快捷方式并重启客户端。', error.cause || error);
            }
            if (!Array.isArray(list)) {
                throw missingPortError('Antigravity 本地调试端口返回列表无效，请尝试修复快捷方式并重启客户端。');
            }
            this.cachedInspectorPort = port;
        }
        const targets = list.filter(target => validTarget(target, port, this.hostPort));
        const live = new Set(targets.map(target => target.webSocketDebuggerUrl));
        const hostIds = new Set();
        this.hostTargetByUrl.clear();
        this.targetUrlByWsUrl.clear();
        this.exactHostPortUrls.clear();
        for (const target of targets) {
            this.targetUrlByWsUrl.set(target.webSocketDebuggerUrl, target.url || '');
            if (target.id) {
                hostIds.add(target.id);
                this.hostTargetByUrl.set(target.webSocketDebuggerUrl, target.id);
            }
            if (this.hostPort) {
                try {
                    if (new URL(target.url).port === this.hostPort) {
                        this.exactHostPortUrls.add(target.webSocketDebuggerUrl);
                    }
                } catch {}
            }
        }
        const iframeTargets = list.filter(target => validIframeTarget(target, port, hostIds));
        const liveIframeIds = new Set();
        this.iframeTargetsByParent.clear();
        for (const target of iframeTargets) {
            liveIframeIds.add(target.id);
            let group = this.iframeTargetsByParent.get(target.parentId);
            if (!group) {
                group = new Map();
                this.iframeTargetsByParent.set(target.parentId, group);
            }
            group.set(target.id, {
                id: target.id,
                url: target.url,
                wsUrl: target.webSocketDebuggerUrl,
            });
        }
        for (const [key, connection] of this.connections) {
            if (!live.has(key)) { connection.close(); this.connections.delete(key); continue; }
            const parentId = this.hostTargetByUrl.get(key);
            if (parentId && connection.attachedIframeSessions.size > 0) {
                let group = this.iframeTargetsByParent.get(parentId);
                for (const [targetId, attached] of connection.attachedIframeSessions) {
                    liveIframeIds.add(targetId);
                    if (!group) {
                        group = new Map();
                        this.iframeTargetsByParent.set(parentId, group);
                    }
                    if (!group.has(targetId)) {
                        group.set(targetId, {
                            id: targetId,
                            url: attached.url,
                            wsUrl: '',
                        });
                    }
                }
            }
        }
        for (const [targetId, connection] of this.pluginConnections) {
            if (!liveIframeIds.has(targetId)) { connection.close(); this.pluginConnections.delete(targetId); }
        }
        this.lastDiscoveryAt = Date.now();
        return live;
    }

    async readDesired() {
        while (true) {
            const generation = this.generation;
            const enabled = await this.enabled();
            const style = enabled
                ? await this.style()
                : { enabled: false, css: '', image: '', imageHash: '', surfaces: {}, branding: {} };
            if (generation === this.generation || this.stopped) {
                return { ...style, owner: this.owner, generation };
            }
        }
    }

    resetHostPluginState(connection) {
        connection.iframeSchemeByFrameId.clear();
        connection.pluginSlotSignature = '';
        connection.rightPanelFrameIds.clear();
        connection.nonRightPanelFrameIds.clear();
        connection.lastPluginSlotScan = null;
        connection.lastSidebarSig = undefined;
    }

    clearHostCaches(connection) {
        connection.lastHostPayloadSig = undefined;
        connection.lastImageHash = undefined;
        connection.lastAppLogoHash = undefined;
        connection.lastHomeLogoHash = undefined;
    }

    markHostVerified(connection) {
        connection.nonHost = false;
        connection.nonHostSettled = false;
        connection.nonHostUrl = '';
        connection.nonHostCheckedAt = 0;
        connection.hostVerified = true;
    }

    markNonHost(connection, settled, clearInstalled = false) {
        connection.nonHost = true;
        connection.nonHostSettled = settled;
        connection.nonHostUrl = this.targetUrlByWsUrl.get(connection.url) || '';
        connection.nonHostCheckedAt = Date.now();
        connection.hostVerified = false;
        if (clearInstalled) connection.installedKey = undefined;
        this.clearHostCaches(connection);
    }

    async evaluate(connection, payload, { scanSlots = false, touchOnly = false } = {}) {
        connection.lastPluginSlotScan = null;
        const runEval = async expression => {
            const res = await connection.command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
            if (res.exceptionDetails) {
                connection.installedKey = undefined;
                connection.lastHostPayloadSig = undefined;
                this.resetHostPluginState(connection);
                const detail = res.exceptionDetails.exception?.description || res.exceptionDetails.text || '';
                throw new Error(detail ? '背景样式无法应用到界面：' + detail : '背景样式无法应用到界面。');
            }
            const outcome = res.result?.value;
            const hasWrappedValue = Boolean(outcome && typeof outcome === 'object' && Object.hasOwn(outcome, 'value'));
            return { outcome, hasWrappedValue, value: hasWrappedValue ? outcome.value : outcome };
        };
        const applyOutcomeMeta = outcome => {
            connection.lastLayout = outcome?.layout ?? null;
            if (outcome?.hostColorScheme === 'dark' || outcome?.hostColorScheme === 'light') {
                connection.hostColorScheme = outcome.hostColorScheme;
            }
            connection.lastPluginSlotScan = outcome?.pluginSlotScan ?? null;
        };
        const clearFailedEval = value => {
            connection.installedKey = undefined;
            connection.lastHostPayloadSig = undefined;
            connection.lastLayout = null;
            if (value === false) this.resetHostPluginState(connection);
        };
        if (!payload.enabled && connection.installedKey === DISABLED_KEY) {
            const { value } = await runEval(disabledTouchExpression(payload, false));
            if (value === 'OK') return value;
            clearFailedEval(value);
            if (value !== 'NEED_FULL') return value;
        }
        if (touchOnly && connection.installedKey === RENDERER_KEY && payload.enabled) {
            const { outcome, value } = await runEval(
                FAST_TOUCH_PREFIX + JSON.stringify(payload.owner) + ',' + JSON.stringify(payload.generation) + ',' + (scanSlots ? 'true' : 'false') + ')'
            );
            if (value === 'OK' || value === true) {
                applyOutcomeMeta(outcome);
                return value;
            }
            if (value !== 'NEED_UPDATE' && value !== 'NEED_FULL') {
                clearFailedEval(value);
                return value;
            }
            connection.lastHostPayloadSig = undefined;
            if (value === 'NEED_FULL') {
                connection.installedKey = undefined;
                if ((payload.css && payload.image === undefined && payload.imageHash) ||
                    (payload.branding?.appLogoImage === undefined && payload.branding?.appLogoHash) ||
                    (payload.branding?.homeLogoImage === undefined && !payload.branding?.homeLogoHidden && payload.branding?.homeLogoHash)) {
                    return 'NEED_IMAGE';
                }
            }
        }
        const serializedPayload = JSON.stringify(payload);
        if (connection.installedKey === RENDERER_KEY && payload.enabled) {
            const { outcome, value } = await runEval(
                FAST_EVAL_PREFIX + serializedPayload + ',' + (scanSlots ? 'true' : 'false') + ')'
            );
            if (value !== 'NEED_FULL') {
                if (value === 'OK' || value === true) applyOutcomeMeta(outcome);
                else clearFailedEval(value);
                return value;
            }
            connection.installedKey = undefined;
            connection.lastHostPayloadSig = undefined;
        }
        const scanExpr = scanSlots ? '(ok ? (() => {' + PLUGIN_SLOT_SCAN_BODY + '})() : null)' : 'null';
        const { outcome, hasWrappedValue, value } = await runEval(
            '(async () => { const value = await (' + getInstallWallpaperSource() + ')(' + serializedPayload + '); const ok = value === true || value === "OK"; return { value, layout: ok ? (window.__antigravityUiRenderer?.layout ?? null) : null, hostColorScheme: ok ? (window.__antigravityUiRenderer?.hostColorScheme ?? "dark") : null, pluginSlotScan: ' + scanExpr + ' }; })()'
        );
        this.resetHostPluginState(connection);
        if (hasWrappedValue) {
            applyOutcomeMeta(outcome);
            connection.installedKey = (value === true || value === 'OK')
                ? (payload.enabled ? RENDERER_KEY : DISABLED_KEY) : undefined;
            if (!connection.installedKey) connection.lastHostPayloadSig = undefined;
            return value;
        }
        clearFailedEval(undefined);
        return outcome;
    }

    async send(connection, payload, { scanSlots = false, hostPayloadSig = '', activate = false } = {}) {
        const skipInitialProbe = !connection.hostVerified && !connection.nonHost &&
            Boolean(this.hostPort) && this.exactHostPortUrls.has(connection.url);
        if (!skipInitialProbe && (!connection.hostVerified || connection.nonHost)) {
            const probe = await connection.command('Runtime.evaluate', {
                expression: HOST_PROBE_EXPRESSION,
                returnByValue: true,
            });
            if (this.stopped) return {};
            if (probe.exceptionDetails || probe.result?.value !== true) {
                this.markNonHost(connection, !probe.exceptionDetails && probe.result?.value === 'SETTLED', true);
                return { nonHost: true };
            }
            this.markHostVerified(connection);
        }
        const needImage = Boolean(payload.enabled && payload.css);
        const omitImage = !needImage || (payload.imageHash && connection.lastImageHash === payload.imageHash);
        const branding = payload.branding && typeof payload.branding === 'object' ? payload.branding : null;
        const needAppLogo = Boolean(payload.enabled && branding?.appLogoHash);
        const needHomeLogo = Boolean(payload.enabled && !branding?.homeLogoHidden && branding?.homeLogoHash);
        const omitAppLogo = !needAppLogo || connection.lastAppLogoHash === branding.appLogoHash;
        const omitHomeLogo = !needHomeLogo || connection.lastHomeLogoHash === branding.homeLogoHash;
        const omitAnyLogo = Boolean(branding && (omitAppLogo || omitHomeLogo));
        const wirePayload = (omitImage || omitAnyLogo)
            ? {
                ...payload,
                ...(omitImage ? { image: undefined } : {}),
                ...(omitAnyLogo ? {
                    branding: {
                        ...branding,
                        ...(omitAppLogo ? { appLogoImage: undefined } : {}),
                        ...(omitHomeLogo ? { homeLogoImage: undefined } : {}),
                    },
                } : {}),
            }
            : payload;
        const canTouchOnly = Boolean(
            !activate &&
            payload.enabled &&
            hostPayloadSig &&
            connection.installedKey === RENDERER_KEY &&
            connection.lastHostPayloadSig === hostPayloadSig
        );
        let value = await this.evaluate(
            connection,
            wirePayload,
            { scanSlots, touchOnly: canTouchOnly }
        );
        if (this.stopped) return {};
        if (value === 'NEED_IMAGE') {
            value = await this.evaluate(connection, payload, { scanSlots });
        }
        if (this.stopped) return {};
        if (value === 'IGNORED') {
            connection.nonHost = false;
            this.clearHostCaches(connection);
            return { ignored: true };
        }
        if (value !== true && value !== 'OK') {
            if (value === false) {
                this.markNonHost(connection, false);
                return { nonHost: true };
            }
            return {};
        }
        this.markHostVerified(connection);
        connection.lastHostPayloadSig = payload.enabled ? hostPayloadSig : undefined;
        connection.lastImageHash = needImage ? payload.imageHash : '';
        connection.lastAppLogoHash = needAppLogo ? branding.appLogoHash : '';
        connection.lastHomeLogoHash = needHomeLogo ? branding.homeLogoHash : '';
        if (!payload.enabled) return { applied: true, layout: null };
        return { applied: true, layout: connection.lastLayout ?? null };
    }

    async describePluginSlotElements(hostConn, expression, flags, nextRightIds, nextNonRightIds) {
        const elemsRes = await hostConn.command('Runtime.evaluate', {
            expression,
            returnByValue: false,
        });
        const arrayObjId = elemsRes.result?.objectId;
        if (!arrayObjId) return flags.length === 0;
        try {
            const props = await hostConn.command('Runtime.getProperties', {
                objectId: arrayObjId,
                ownProperties: true,
            });
            const itemProps = (props.result || []).filter(p => /^\d+$/.test(p.name) && p.value?.objectId);
            if (itemProps.length !== flags.length) {
                await Promise.all(itemProps.map(prop =>
                    hostConn.command('Runtime.releaseObject', { objectId: prop.value.objectId }).catch(() => {})
                ));
                return false;
            }
            await Promise.all(itemProps.map(async prop => {
                const index = Number(prop.name);
                const itemObjId = prop.value.objectId;
                try {
                    const desc = await hostConn.command('DOM.describeNode', { objectId: itemObjId });
                    const frameId = desc?.node?.frameId;
                    if (frameId) {
                        if (flags[index] !== false) nextRightIds.add(frameId);
                        else nextNonRightIds.add(frameId);
                        await hostConn.command('Runtime.callFunctionOn', {
                            objectId: itemObjId,
                            functionDeclaration: 'function(id) { if (this.getAttribute("data-ag-ui-frame-id") !== id) this.setAttribute("data-ag-ui-frame-id", id); }',
                            arguments: [{ value: frameId }],
                        }).catch(() => {});
                    }
                } catch {} finally {
                    await hostConn.command('Runtime.releaseObject', { objectId: itemObjId }).catch(() => {});
                }
            }));
            return true;
        } finally {
            hostConn.command('Runtime.releaseObject', { objectId: arrayObjId }).catch(() => {});
        }
    }

    async resolveHostRightPanelFrames(hostConn, childTargets, { skipSlotScan = false } = {}) {
        let scan = hostConn.lastPluginSlotScan;
        hostConn.lastPluginSlotScan = null;
        let allKnown = true;
        for (const targetId of childTargets.keys()) {
            if (!hostConn.rightPanelFrameIds.has(targetId) && !hostConn.nonRightPanelFrameIds.has(targetId)) {
                allKnown = false;
                break;
            }
        }
        if (!scan && skipSlotScan && hostConn.pluginSlotSignature && allKnown) {
            return hostConn.rightPanelFrameIds;
        }
        if (!scan) {
            const scanRes = await hostConn.command('Runtime.evaluate', {
                expression: PLUGIN_SLOT_SCAN_EXPRESSION,
                returnByValue: true,
            });
            if (scanRes.exceptionDetails) return hostConn.rightPanelFrameIds;
            scan = scanRes.result?.value;
        }
        const nextSig = typeof scan?.sig === 'string' ? scan.sig : '';
        const knownEntries = Array.isArray(scan?.known) ? scan.known : [];
        const unknownFlags = Array.isArray(scan?.unknownFlags) ? scan.unknownFlags : [];
        const allFlags = Array.isArray(scan?.allFlags) ? scan.allFlags : [];
        if (nextSig === hostConn.pluginSlotSignature && allKnown && unknownFlags.length === 0) {
            return hostConn.rightPanelFrameIds;
        }

        const nextRightIds = new Set();
        const nextNonRightIds = new Set();
        let scanConsistent = true;
        if (nextSig) {
            let hasStaleKnownId = false;
            for (const [frameId, isRightPanel] of knownEntries) {
                if (typeof frameId !== 'string' || !frameId) continue;
                if (!childTargets.has(frameId)) hasStaleKnownId = true;
                if (isRightPanel !== false) nextRightIds.add(frameId);
                else nextNonRightIds.add(frameId);
            }
            if (!allKnown && hasStaleKnownId) {
                nextRightIds.clear();
                nextNonRightIds.clear();
                scanConsistent = await this.describePluginSlotElements(
                    hostConn,
                    PLUGIN_SLOT_ELEMENTS_EXPRESSION,
                    allFlags,
                    nextRightIds,
                    nextNonRightIds,
                );
            } else if (unknownFlags.length > 0) {
                scanConsistent = await this.describePluginSlotElements(
                    hostConn,
                    PLUGIN_SLOT_UNKNOWN_ELEMENTS_EXPRESSION,
                    unknownFlags,
                    nextRightIds,
                    nextNonRightIds,
                );
            }
        }
        if (!scanConsistent) {
            hostConn.pluginSlotSignature = '';
            return hostConn.rightPanelFrameIds;
        }
        for (const targetId of childTargets.keys()) {
            if (!nextRightIds.has(targetId)) nextNonRightIds.add(targetId);
        }
        hostConn.pluginSlotSignature = nextSig;
        hostConn.rightPanelFrameIds = nextRightIds;
        hostConn.nonRightPanelFrameIds = nextNonRightIds;
        return nextRightIds;
    }

    async evaluatePluginPanel(connection, payload) {
        const serializedPayload = JSON.stringify(payload);
        const wantActive = Boolean(payload.enabled && payload.sidebar?.alpha < 100);
        if (connection.installedKey === (wantActive ? RENDERER_KEY : DISABLED_KEY)) {
            const fastResult = await connection.command('Runtime.evaluate', {
                expression: wantActive ? FAST_PLUGIN_EVAL_PREFIX + serializedPayload + ')' : disabledTouchExpression(payload, true),
                returnByValue: true,
                awaitPromise: true,
            });
            if (!fastResult.exceptionDetails) {
                const fastOutcome = fastResult.result?.value;
                const fastValue = fastOutcome && typeof fastOutcome === 'object' ? fastOutcome.value : fastOutcome;
                if (fastValue !== 'NEED_FULL') {
                    if (fastValue !== (wantActive ? 'OK' : 'DISPOSED') && fastValue !== 'NATIVE') connection.installedKey = undefined;
                    return fastOutcome && typeof fastOutcome === 'object'
                        ? fastOutcome
                        : { value: fastValue, colorScheme: null };
                }
            }
            connection.installedKey = undefined;
        }
        const result = await connection.command('Runtime.evaluate', {
            expression: '(' + getInstallPluginPanelSource() + ')(' + serializedPayload + ')',
            returnByValue: true,
            awaitPromise: true,
        });
        if (result.exceptionDetails) {
            connection.installedKey = undefined;
            throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text || '插件面板注入失败');
        }
        const outcome = result.result?.value;
        const value = outcome && typeof outcome === 'object' ? outcome.value : outcome;
        connection.installedKey = (value === (wantActive ? 'OK' : 'DISPOSED') || value === 'NATIVE')
            ? (wantActive ? RENDERER_KEY : DISABLED_KEY) : undefined;
        return outcome && typeof outcome === 'object' ? outcome : { value, colorScheme: null };
    }

    async syncHostIframeSchemes(hostConn, entries) {
        const updates = [];
        for (const [frameId, scheme] of entries) {
            const normalized = (scheme === 'dark' || scheme === 'light') ? scheme : '';
            if ((hostConn.iframeSchemeByFrameId.get(frameId) || '') === normalized) continue;
            updates.push([frameId, normalized]);
        }
        if (updates.length === 0) return;
        const res = await hostConn.command('Runtime.evaluate', {
            expression: `((list) => {
                const applied = [];
                for (const [id, next] of list) {
                    const el = document.querySelector('iframe[data-ag-ui-frame-id=' + JSON.stringify(id) + ']');
                    if (!el) continue;
                    if (next) el.setAttribute('data-ag-ui-iframe-scheme', next);
                    else el.removeAttribute('data-ag-ui-iframe-scheme');
                    applied.push([id, next]);
                }
                return applied;
            })(${JSON.stringify(updates)})`,
            returnByValue: true,
        }).catch(() => null);
        const applied = (!res?.exceptionDetails && Array.isArray(res?.result?.value)) ? res.result.value : [];
        for (const [frameId, next] of applied) {
            if (next) hostConn.iframeSchemeByFrameId.set(frameId, next);
            else hostConn.iframeSchemeByFrameId.delete(frameId);
        }
    }

    async ensureEarlyGuard(connection, hostColorScheme = 'dark') {
        const scheme = hostColorScheme === 'light' ? 'light' : 'dark';
        if (!connection) return;
        if (connection.earlyScriptId && connection.earlyScriptScheme === scheme) return;
        if (connection.earlyScriptId) await this.removeEarlyGuard(connection);
        const res = await connection.command('Page.addScriptToEvaluateOnNewDocument', {
            source: buildPluginEarlyGuardSource(scheme),
        }).catch(() => null);
        if (res?.identifier && connection.readyState === 1) {
            connection.earlyScriptId = res.identifier;
            connection.earlyScriptScheme = scheme;
        }
    }

    async removeEarlyGuard(connection) {
        if (!connection?.earlyScriptId) return;
        const identifier = connection.earlyScriptId;
        connection.earlyScriptId = '';
        connection.earlyScriptScheme = '';
        await connection.command('Page.removeScriptToEvaluateOnNewDocument', { identifier }).catch(() => {});
    }

    async ensurePluginSchemeBinding(connection, hostConn, targetId) {
        if (!connection || connection.schemeBindingRegistered) return;
        connection.schemeBindingRegistered = true;
        if (!(connection instanceof FlattenedSession)) {
            connection.onEvent(msg => {
                if (msg?.method === 'Runtime.bindingCalled' && msg.params?.name === '__agUiPluginScheme') {
                    this.handlePluginSchemeChange(hostConn, targetId, msg.params.payload);
                }
            });
        }
        await connection.command('Runtime.addBinding', { name: '__agUiPluginScheme' }).catch(() => {
            connection.schemeBindingRegistered = false;
        });
    }

    handlePluginSchemeChange(hostConn, targetId, rawScheme) {
        if (this.stopped || !hostConn || hostConn.readyState !== 1 || !targetId) return;
        if (!hostConn.rightPanelFrameIds.has(targetId)) return;
        const nextScheme = (rawScheme === 'dark' || rawScheme === 'light') ? rawScheme : '';
        if (!nextScheme) return;
        const pluginConn = this.pluginConnections.get(targetId);
        if (pluginConn) pluginConn.lastPluginColorScheme = nextScheme;
        const hostColorScheme = hostConn.hostColorScheme === 'light' ? 'light' : 'dark';
        const desiredScheme = nextScheme !== hostColorScheme ? nextScheme : '';
        void this.syncHostIframeSchemes(hostConn, [[targetId, desiredScheme]]).catch(() => {});
    }

    cleanupHostSessions(hostKey, hostConn) {
        const timer = this.quickSyncTimers.get(hostKey);
        if (timer !== undefined) {
            clearTimeout(timer);
            this.quickSyncTimers.delete(hostKey);
        }
        this.quickSyncPending.delete(hostKey);
        for (const targetId of hostConn.attachedIframeSessions.keys()) {
            const existing = this.pluginConnections.get(targetId);
            if (existing && existing.parent === hostConn) {
                existing.close();
                this.pluginConnections.delete(targetId);
            }
        }
        hostConn.attachedIframeSessions.clear();
        hostConn.attachedIframeBySessionId.clear();
    }

    setupHostEvents(hostKey, hostConn) {
        if (hostConn.hostEventsSetup) return Promise.resolve();
        if (hostConn.hostEventsPromise) return hostConn.hostEventsPromise;
        hostConn.onEvent(msg => this.handleHostEvent(hostKey, hostConn, msg));
        hostConn.onClose = () => this.cleanupHostSessions(hostKey, hostConn);
        hostConn.initializingAutoAttach = true;
        const promise = (async () => {
            try {
                await Promise.all([
                    hostConn._sendCommand('Target.setAutoAttach', {
                        autoAttach: true,
                        waitForDebuggerOnStart: false,
                        flatten: true,
                        filter: [{ type: 'iframe', exclude: false }],
                    }).catch(() => hostConn._sendCommand('Target.setAutoAttach', {
                        autoAttach: true,
                        waitForDebuggerOnStart: false,
                        flatten: true,
                    }).catch(() => {})),
                    hostConn._sendCommand('Runtime.addBinding', {
                        name: '__agUiHostSignal',
                    }).catch(() => {}),
                ]);
            } finally {
                hostConn.initializingAutoAttach = false;
                hostConn.hostEventsSetup = true;
                hostConn.hostEventsPromise = null;
            }
        })();
        hostConn.hostEventsPromise = promise;
        return promise;
    }

    handleHostEvent(hostKey, hostConn, msg) {
        if (this.stopped || hostConn.readyState !== 1) return;
        const method = msg?.method;
        const params = msg?.params;
        if (!method || !params) return;

        if (method === 'Target.attachedToTarget') {
            const { sessionId, targetInfo, waitingForDebugger } = params;
            if (waitingForDebugger && sessionId) {
                hostConn._sendCommand('Runtime.runIfWaitingForDebugger', {}, sessionId).catch(() => {});
            }
            const targetId = targetInfo?.targetId;
            const url = typeof targetInfo?.url === 'string' ? targetInfo.url : '';
            if (!sessionId || targetInfo?.type !== 'iframe' || !targetId) return;
            if (/^plugin:\/\/antigravity-ui--panel-/i.test(url)) return;
            hostConn.attachedIframeSessions.set(targetId, { sessionId, targetId, url });
            hostConn.attachedIframeBySessionId.set(sessionId, targetId);
            const parentId = this.hostTargetByUrl.get(hostKey);
            if (parentId) {
                let group = this.iframeTargetsByParent.get(parentId);
                if (!group) {
                    group = new Map();
                    this.iframeTargetsByParent.set(parentId, group);
                }
                const prev = group.get(targetId);
                group.set(targetId, { id: targetId, url: url || prev?.url || '', wsUrl: prev?.wsUrl || '' });
            }
            if (!hostConn.initializingAutoAttach) {
                hostConn.pluginSlotSignature = '';
                this.scheduleQuickPluginSync(hostKey);
            }
            return;
        }

        if (method === 'Target.detachedFromTarget') {
            const sessionId = params.sessionId;
            const targetId = params.targetId || (sessionId ? hostConn.attachedIframeBySessionId.get(sessionId) : '');
            if (sessionId) hostConn.attachedIframeBySessionId.delete(sessionId);
            if (!targetId) return;
            const attached = hostConn.attachedIframeSessions.get(targetId);
            if (!sessionId || !attached || attached.sessionId === sessionId) {
                hostConn.attachedIframeSessions.delete(targetId);
                const parentId = this.hostTargetByUrl.get(hostKey);
                if (parentId) this.iframeTargetsByParent.get(parentId)?.delete(targetId);
                const existing = this.pluginConnections.get(targetId);
                if (existing && (!sessionId || existing.sessionId === sessionId)) {
                    existing.close();
                    this.pluginConnections.delete(targetId);
                }
                hostConn.rightPanelFrameIds.delete(targetId);
                hostConn.nonRightPanelFrameIds.delete(targetId);
                hostConn.iframeSchemeByFrameId.delete(targetId);
            }
            return;
        }

        if (method === 'Target.targetInfoChanged') {
            const targetInfo = params.targetInfo;
            const targetId = targetInfo?.targetId;
            if (targetInfo?.type !== 'iframe' || !targetId) return;
            const attached = hostConn.attachedIframeSessions.get(targetId);
            if (!attached) return;
            const nextUrl = typeof targetInfo.url === 'string' ? targetInfo.url : '';
            if (/^plugin:\/\/antigravity-ui--panel-/i.test(nextUrl)) {
                hostConn.attachedIframeSessions.delete(targetId);
                hostConn.attachedIframeBySessionId.delete(attached.sessionId);
                return;
            }
            const urlChanged = Boolean(nextUrl && nextUrl !== attached.url);
            if (nextUrl) attached.url = nextUrl;
            const parentId = this.hostTargetByUrl.get(hostKey);
            const entry = parentId ? this.iframeTargetsByParent.get(parentId)?.get(targetId) : null;
            if (entry && nextUrl) entry.url = nextUrl;
            if (urlChanged && !hostConn.initializingAutoAttach) {
                const existing = this.pluginConnections.get(targetId);
                if (existing) {
                    existing.installedKey = undefined;
                    existing.lastPluginPayloadSig = undefined;
                    existing.lastPluginSyncedAt = 0;
                }
                this.scheduleQuickPluginSync(hostKey);
            }
            return;
        }

        if (method === 'Runtime.bindingCalled') {
            if (params.name === '__agUiHostSignal' && !msg.sessionId) {
                this.scheduleQuickPluginSync(hostKey);
            } else if (params.name === '__agUiPluginScheme' && msg.sessionId) {
                const targetId = hostConn.attachedIframeBySessionId.get(msg.sessionId);
                if (targetId) this.handlePluginSchemeChange(hostConn, targetId, params.payload);
            }
        }
    }

    scheduleQuickPluginSync(hostKey) {
        if (this.stopped || !this.lastDesired) return;
        const sidebar = computeSidebarPayload(this.lastDesired.surfaces);
        if (!this.lastDesired.enabled || sidebar.alpha >= 100) return;
        if (this.quickSyncInFlight.has(hostKey)) {
            this.quickSyncPending.add(hostKey);
            return;
        }
        if (this.quickSyncTimers.has(hostKey)) return;
        const timer = setTimeout(() => {
            this.quickSyncTimers.delete(hostKey);
            if (this.stopped || !this.lastDesired) return;
            const hostConn = this.connections.get(hostKey);
            if (!hostConn || hostConn.nonHost || !hostConn.hostVerified || hostConn.readyState !== 1) return;
            const run = (async () => {
                try {
                    const desired = this.lastDesired;
                    if (!desired || this.stopped) return;
                    const currentSidebar = computeSidebarPayload(desired.surfaces);
                    if (!desired.enabled || currentSidebar.alpha >= 100) return;
                    await this.syncPluginPanels(desired, new Set([hostKey]), false, { skipSlotScan: false });
                } catch {} finally {
                    this.quickSyncInFlight.delete(hostKey);
                    if (this.quickSyncPending.delete(hostKey) && !this.stopped) {
                        this.scheduleQuickPluginSync(hostKey);
                    }
                }
            })();
            this.quickSyncInFlight.set(hostKey, run);
        }, 0);
        this.quickSyncTimers.set(hostKey, timer);
    }

    async syncPluginPanels(desired, hostKeys, force = false, { skipSlotScan = false } = {}) {
        const sidebar = computeSidebarPayload(desired.surfaces);
        const wantActive = Boolean(desired.enabled && sidebar.alpha < 100);
        await Promise.allSettled([...hostKeys].map(async hostKey => {
            const hostConn = this.connections.get(hostKey);
            if (!hostConn || hostConn.nonHost || !hostConn.hostVerified) return;
            const parentId = this.hostTargetByUrl.get(hostKey);
            if (!parentId) return;
            const childTargets = this.iframeTargetsByParent.get(parentId);
            if (!childTargets || childTargets.size === 0) {
                hostConn.iframeSchemeByFrameId.clear();
                return;
            }
            for (const cachedFrameId of hostConn.iframeSchemeByFrameId.keys()) {
                if (!childTargets.has(cachedFrameId)) hostConn.iframeSchemeByFrameId.delete(cachedFrameId);
            }

            const hostColorScheme = hostConn.hostColorScheme === 'light' ? 'light' : 'dark';
            const pluginPayload = {
                enabled: Boolean(desired.enabled),
                owner: desired.owner,
                generation: desired.generation,
                sidebar,
                hostColorScheme,
            };
            const payloadSig = `${pluginPayload.enabled ? 1 : 0}:${sidebar.cover ? 1 : 0}:${sidebar.alpha}:${sidebar.blur}:${hostColorScheme}`;
            const schemeEntries = [];

            if (!wantActive) {
                const now = Date.now();
                const disablePayload = {
                    enabled: false,
                    owner: desired.owner,
                    generation: desired.generation,
                    sidebar,
                    hostColorScheme,
                };
                await Promise.allSettled([...childTargets.values()].map(async target => {
                    const existing = this.pluginConnections.get(target.id);
                    if (existing) {
                        const shouldThrottle = !desired.enabled && !force && existing.lastPluginDisabledAt &&
                            (now - existing.lastPluginDisabledAt < PLUGIN_HEARTBEAT_SKIP_MS);
                        if (!shouldThrottle) {
                            try {
                                await this.removeEarlyGuard(existing);
                                await this.evaluatePluginPanel(existing, disablePayload);
                                existing.lastPluginPayloadSig = undefined;
                                existing.lastPluginSyncedAt = 0;
                                existing.lastPluginColorScheme = null;
                                existing.lastPluginDisabledAt = Date.now();
                            } catch {
                                existing.close();
                                this.pluginConnections.delete(target.id);
                            }
                        }
                        if (desired.enabled && this.pluginConnections.get(target.id) === existing) {
                            existing.close();
                            this.pluginConnections.delete(target.id);
                        }
                    }
                    schemeEntries.push([target.id, '']);
                }));
                if (!this.stopped) await this.syncHostIframeSchemes(hostConn, schemeEntries);
                return;
            }

            let rightPanelFrameIds;
            try {
                rightPanelFrameIds = await this.resolveHostRightPanelFrames(hostConn, childTargets, { skipSlotScan });
            } catch {
                return;
            }
            if (this.stopped) return;

            const now = Date.now();
            await Promise.allSettled([...childTargets.values()].map(async target => {
                if (!rightPanelFrameIds.has(target.id)) {
                    const existing = this.pluginConnections.get(target.id);
                    if (existing) {
                        try {
                            await this.removeEarlyGuard(existing);
                            await this.evaluatePluginPanel(existing, {
                                enabled: false,
                                owner: desired.owner,
                                generation: desired.generation,
                                sidebar,
                                hostColorScheme,
                            });
                        } catch {}
                        existing.close();
                        this.pluginConnections.delete(target.id);
                    }
                    schemeEntries.push([target.id, '']);
                    return;
                }

                const attached = hostConn.attachedIframeSessions.get(target.id);
                let pluginConn = this.pluginConnections.get(target.id);
                if (pluginConn && pluginConn instanceof FlattenedSession && (!attached || pluginConn.sessionId !== attached.sessionId || pluginConn.parent !== hostConn)) {
                    pluginConn.close();
                    this.pluginConnections.delete(target.id);
                    pluginConn = undefined;
                }
                if (!force &&
                    pluginConn &&
                    pluginConn.installedKey === RENDERER_KEY &&
                    pluginConn.lastPluginPayloadSig === payloadSig &&
                    now - pluginConn.lastPluginSyncedAt < PLUGIN_HEARTBEAT_SKIP_MS) {
                    const cachedScheme = (pluginConn.lastPluginColorScheme && pluginConn.lastPluginColorScheme !== hostColorScheme)
                        ? pluginConn.lastPluginColorScheme
                        : '';
                    schemeEntries.push([target.id, cachedScheme]);
                    return;
                }
                try {
                    if (!pluginConn) {
                        if (attached) {
                            pluginConn = new FlattenedSession(hostConn, attached.sessionId, target.id, target.url || attached.url);
                        } else if (target.wsUrl) {
                            pluginConn = new Connection(target.wsUrl);
                            await pluginConn.open();
                            if (this.stopped) {
                                pluginConn.close();
                                return;
                            }
                        } else {
                            return;
                        }
                        this.pluginConnections.set(target.id, pluginConn);
                    }
                    await Promise.all([
                        this.ensureEarlyGuard(pluginConn, hostColorScheme),
                        this.ensurePluginSchemeBinding(pluginConn, hostConn, target.id),
                    ]);
                    if (this.stopped) return;
                    const outcome = await this.evaluatePluginPanel(pluginConn, pluginPayload);
                    if (this.stopped) return;
                    if (outcome?.value === 'NATIVE') {
                        await this.removeEarlyGuard(pluginConn);
                    }
                    if (outcome?.value === 'OK' || outcome?.value === 'NATIVE') {
                        pluginConn.lastPluginPayloadSig = payloadSig;
                        pluginConn.lastPluginSyncedAt = Date.now();
                        pluginConn.lastPluginColorScheme = outcome?.value === 'OK' ? (outcome.colorScheme ?? null) : null;
                        pluginConn.lastPluginDisabledAt = 0;
                    } else {
                        pluginConn.lastPluginPayloadSig = undefined;
                        pluginConn.lastPluginSyncedAt = 0;
                        pluginConn.lastPluginColorScheme = null;
                    }
                    const desiredScheme = (outcome?.value === 'OK' && outcome.colorScheme && outcome.colorScheme !== hostColorScheme)
                        ? outcome.colorScheme
                        : '';
                    schemeEntries.push([target.id, desiredScheme]);
                } catch {
                    pluginConn?.close();
                    this.pluginConnections.delete(target.id);
                }
            }));
            if (!this.stopped) await this.syncHostIframeSchemes(hostConn, schemeEntries);
        }));
    }

    async apply({ discover = false, activate = false } = {}) {
        try {
            const didDiscover = discover || this.connections.size === 0 || (Date.now() - this.lastDiscoveryAt >= 250);
            let initialKeys;
            let desired;
            if (didDiscover) {
                const [live, initialDesired] = await Promise.all([
                    this.discoverTargets(),
                    this.readDesired(),
                ]);
                if (this.stopped) return;
                initialKeys = [...live];
                desired = initialDesired.generation === this.generation ? initialDesired : await this.readDesired();
            } else {
                initialKeys = [...this.connections.keys()];
                desired = await this.readDesired();
            }
            if (this.stopped) return;
            const succeeded = new Set();
            const appliedHosts = new Set();
            const errors = new Map();
            let applied = 0;
            let ignored = 0;
            let hadFailure = false;
            let nextLayout;
            const applyKeys = async (keys, probeNonHost, forceReprobeNonHost = false) => {
                const hostPayloadSig = computeHostPayloadSig(desired);
                const sidebar = computeSidebarPayload(desired.surfaces);
                const wantPluginActive = Boolean(desired.enabled && sidebar.alpha < 100);
                const sidebarSig = `${desired.enabled ? 1 : 0}:${sidebar.cover ? 1 : 0}:${sidebar.alpha}:${sidebar.blur}`;
                const pending = [];
                for (const key of [...keys].sort()) {
                    if (succeeded.has(key)) continue;
                    pending.push(key);
                }
                const layouts = new Array(pending.length).fill(null);
                const now = Date.now();
                await Promise.all(pending.map(async (key, index) => {
                    let connection = this.connections.get(key);
                    if (connection?.nonHost) {
                        const targetUrl = this.targetUrlByWsUrl.get(key) || '';
                        const urlChanged = Boolean(targetUrl && targetUrl !== connection.nonHostUrl);
                        const canCooldown = this.health.windows > 0 && connection.nonHostSettled;
                        const expired = !canCooldown || (now - connection.nonHostCheckedAt >= NON_HOST_REPROBE_MS);
                        if (!forceReprobeNonHost && !urlChanged && (!probeNonHost || !expired)) {
                            succeeded.add(key);
                            return;
                        }
                    }
                    try {
                        if (!connection) {
                            connection = new Connection(key);
                            await connection.open();
                            if (this.stopped) {
                                connection.close();
                                return;
                            }
                            this.connections.set(key, connection);
                        }
                        const parentId = this.hostTargetByUrl.get(key);
                        const childTargets = parentId ? this.iframeTargetsByParent.get(parentId) : null;
                        const hasChildTargets = Boolean(childTargets && childTargets.size > 0);
                        let allChildTargetsKnown = hasChildTargets;
                        if (hasChildTargets) {
                            for (const targetId of childTargets.keys()) {
                                if (!connection.rightPanelFrameIds.has(targetId) && !connection.nonRightPanelFrameIds.has(targetId)) {
                                    allChildTargetsKnown = false;
                                    break;
                                }
                            }
                        }
                        const skipDragSlotScan = Boolean(
                            !discover &&
                            activate &&
                            connection.installedKey === RENDERER_KEY &&
                            connection.pluginSlotSignature &&
                            allChildTargetsKnown &&
                            connection.lastSidebarSig === sidebarSig
                        );
                        const scanSlots = Boolean(wantPluginActive && hasChildTargets && !skipDragSlotScan);
                        const outcome = await this.send(connection, desired, { scanSlots, hostPayloadSig, activate });
                        if (outcome.applied) {
                            connection.lastSidebarSig = sidebarSig;
                            applied++;
                            appliedHosts.add(key);
                            layouts[index] = outcome.layout;
                            succeeded.add(key);
                            errors.delete(key);
                        } else if (outcome.ignored) {
                            ignored++;
                            succeeded.add(key);
                            errors.delete(key);
                        } else if (outcome.nonHost) {
                            succeeded.add(key);
                            errors.delete(key);
                        }
                    } catch (error) {
                        connection?.close();
                        this.connections.delete(key);
                        hadFailure = true;
                        errors.set(key, error);
                    }
                }));
                nextLayout ??= layouts.find(Boolean);
            };
            await applyKeys(initialKeys, didDiscover, Boolean(activate && discover));
            if (this.stopped) return;
            if (!didDiscover && (hadFailure || this.connections.size === 0)) {
                const live = await this.discoverTargets();
                if (this.stopped) return;
                if (desired.generation !== this.generation) desired = await this.readDesired();
                if (this.stopped) return;
                await applyKeys([...live], true);
                if (this.stopped) return;
            }
            if (!desired.enabled) this.lastLayout = null;
            else if (nextLayout) this.lastLayout = nextLayout;
            const lastError = [...errors.values()].at(-1);
            const ok = Boolean(applied || (ignored && !lastError));
            this.health = {
                windows: applied,
                error: ok ? '' : (lastError?.message || '等待 Antigravity 主窗口。'),
                ...(!ok && lastError?.code ? { errorCode: lastError.code } : {}),
                ...(this.lastLayout ? { layout: this.lastLayout } : {}),
            };
            if (appliedHosts.size > 0) {
                this.lastDesired = desired;
                await Promise.allSettled([...appliedHosts].map(hostKey => {
                    const hostConn = this.connections.get(hostKey);
                    return hostConn && !hostConn.nonHost && hostConn.hostVerified
                        ? this.setupHostEvents(hostKey, hostConn)
                        : Promise.resolve();
                }));
                if (this.stopped) return;
                const forcePluginSync = Boolean(activate && discover);
                const skipSlotScan = Boolean(!discover && activate);
                await this.syncPluginPanels(desired, appliedHosts, forcePluginSync, { skipSlotScan });
                if (this.stopped) return;
            } else {
                this.lastDesired = desired;
            }
        } catch (error) {
            if (this.stopped) return;
            this.health = {
                windows: 0,
                error: error.message,
                ...(error.code ? { errorCode: error.code } : {}),
                ...(this.lastLayout ? { layout: this.lastLayout } : {}),
            };
        }
    }

    async stop() {
        this.stopped = true;
        this.stopTimer();
        for (const timer of this.quickSyncTimers.values()) clearTimeout(timer);
        this.quickSyncTimers.clear();
        this.quickSyncPending.clear();
        if (this.operation) {
            await Promise.race([
                this.operation.catch(() => {}),
                new Promise(resolve => setTimeout(resolve, 1200)),
            ]);
        }
        if (this.quickSyncInFlight.size > 0) {
            await Promise.race([
                Promise.allSettled([...this.quickSyncInFlight.values()]),
                new Promise(resolve => setTimeout(resolve, 600)),
            ]);
        }
        const expression = '(' + getInstallWallpaperSource() + ')(' +
            JSON.stringify({ enabled: false, owner: this.owner, generation: this.generation }) + ')';
        const pluginExpression = '(' + getInstallPluginPanelSource() + ')(' +
            JSON.stringify({ enabled: false, owner: this.owner, generation: this.generation }) + ')';
        // Send plugin disable evaluations before closing parent host connections (flattened sessions reuse them).
        await Promise.allSettled([
            ...[...this.pluginConnections.values()].map(async connection => {
                await Promise.race([
                    (async () => {
                        await this.removeEarlyGuard(connection);
                        await connection.command('Runtime.evaluate', { expression: pluginExpression, awaitPromise: true });
                    })(),
                    new Promise(resolve => setTimeout(resolve, 1500)),
                ]).catch(() => {});
            }),
            ...[...this.connections.values()].map(async connection => {
                if (!connection.nonHost) {
                    await Promise.race([
                        connection.command('Runtime.evaluate', { expression, awaitPromise: true }),
                        new Promise(resolve => setTimeout(resolve, 1500)),
                    ]).catch(() => {});
                }
            }),
        ]);
        for (const connection of this.pluginConnections.values()) connection.close();
        for (const connection of this.connections.values()) connection.close();
        this.connections.clear();
        this.pluginConnections.clear();
        this.cachedInspectorPort = 0;
        this.httpAgent.destroy();
    }
}
