/**
 * MIT Campus Website & Real-Time Admin Analytics Server
 * Serves the static site and provides real-time visitor & inquiry tracking
 * with Server-Sent Events (SSE) live push to the Admin Console.
 */
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const sendMailHandler = require('./api/send-mail');

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'mit2026';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'mit_admin_session';

const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DATA_FILE = path.join(DATA_DIR, 'analytics.json');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp',
    '.ico': 'image/x-icon',
    '.txt': 'text/plain; charset=utf-8'
};

const BLOCKED_PREFIXES = ['/api/', '/data/', '/node_modules/', '/.git/'];
const BLOCKED_EXACT = new Set(['/server.js', '/package.json', '/package-lock.json', '/.gitignore', '/_headers', '/.htaccess', '/README.md']);

const sseClients = new Set();
let storeCache = null;
let writeQueue = Promise.resolve();

/**
 * Formats a Date as YYYY-MM-DD in server local time.
 * @param {Date} date
 * @returns {string}
 */
function toLocalDateKey(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/**
 * Loads or initializes the real-time analytics JSON store (zero dummy data).
 * @returns {Promise<{visits: Array, submissions: Array}>}
 */
async function loadStore() {
    if (storeCache) return storeCache;
    await fsp.mkdir(DATA_DIR, { recursive: true });
    try {
        const raw = await fsp.readFile(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.visits) && Array.isArray(parsed.submissions)) {
            storeCache = parsed;
            return storeCache;
        }
    } catch {
        // Initialize empty store when file does not exist yet
    }
    storeCache = { visits: [], submissions: [] };
    await persistStore(storeCache);
    return storeCache;
}

/**
 * Atomically writes the analytics store to disk via serialized queue.
 * @param {{visits: Array, submissions: Array}} store
 * @returns {Promise<void>}
 */
function persistStore(store) {
    writeQueue = writeQueue.then(async () => {
        await fsp.mkdir(DATA_DIR, { recursive: true });
        const tmpFile = `${DATA_FILE}.tmp`;
        await fsp.writeFile(tmpFile, JSON.stringify(store, null, 2), 'utf8');
        await fsp.rename(tmpFile, DATA_FILE);
    }).catch((err) => {
        console.error('Failed to persist analytics store:', err.message);
    });
    return writeQueue;
}

/**
 * Broadcasts a real-time event to all authenticated SSE Admin Console clients.
 * @param {string} eventName
 * @param {Object} payload
 */
function broadcastEvent(eventName, payload) {
    const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of sseClients) {
        try {
            res.write(frame);
        } catch {
            sseClients.delete(res);
        }
    }
}

/**
 * Sends a JSON HTTP response.
 * @param {http.ServerResponse} res
 * @param {number} status
 * @param {Object} body
 * @param {Object} [extraHeaders]
 */
function sendJson(res, status, body, extraHeaders = {}) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        ...extraHeaders
    });
    res.end(JSON.stringify(body));
}

/**
 * Reads and parses a JSON request body with a strict byte limit.
 * @param {http.IncomingMessage} req
 * @param {number} [maxBytes=32768]
 * @returns {Promise<Object>}
 */
function readJsonBody(req, maxBytes = 32768) {
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > maxBytes) {
                reject(new Error('Payload too large'));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });
        req.on('end', () => {
            try {
                const raw = Buffer.concat(chunks).toString('utf8');
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                reject(new Error('Invalid JSON payload'));
            }
        });
        req.on('error', reject);
    });
}

/**
 * Strips ASCII control chars and angle brackets, enforcing max length.
 * @param {*} value
 * @param {number} maxLen
 * @returns {string}
 */
function cleanText(value, maxLen = 200) {
    return String(value || '')
        .replace(/[\u0000-\u001F\u007F<>]/g, '')
        .trim()
        .slice(0, maxLen);
}

/**
 * Constant-time string equality check.
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
function safeEqual(a, b) {
    const bufA = Buffer.from(String(a));
    const bufB = Buffer.from(String(b));
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Signs an admin session token with HMAC-SHA256.
 * @param {number} expiresAtMs
 * @returns {string}
 */
function signSessionToken(expiresAtMs) {
    const payload = `${ADMIN_USER}.${expiresAtMs}`;
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
    return `${payload}.${sig}`;
}

/**
 * Extracts and verifies the admin session cookie from a request.
 * @param {http.IncomingMessage} req
 * @returns {boolean}
 */
function isAuthenticated(req) {
    const cookieHeader = req.headers.cookie || '';
    const cookies = cookieHeader.split(';').map((c) => c.trim());
    const match = cookies.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
    if (!match) return false;
    const token = decodeURIComponent(match.slice(SESSION_COOKIE.length + 1));
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [user, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Date.now() > exp || !safeEqual(user, ADMIN_USER)) return false;
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(`${user}.${expStr}`).digest('hex');
    return safeEqual(sig, expectedSig);
}

/**
 * Serves a static workspace file safely.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 * @param {string} pathname
 */
async function serveStatic(req, res, pathname) {
    const normalized = pathname === '/' ? '/index.html' : pathname;
    if (BLOCKED_EXACT.has(normalized) || BLOCKED_PREFIXES.some((p) => normalized.startsWith(p))) {
        sendJson(res, 403, { error: 'Forbidden' });
        return;
    }

    const safeRel = path.normalize(normalized).replace(/^(\.\.[/\\])+/, '');
    const filePath = path.join(ROOT_DIR, safeRel);
    if (!filePath.startsWith(ROOT_DIR)) {
        sendJson(res, 403, { error: 'Forbidden' });
        return;
    }

    try {
        const stat = await fsp.stat(filePath);
        if (!stat.isFile()) {
            sendJson(res, 404, { error: 'Not found' });
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
            'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
            'Content-Length': stat.size,
            'X-Content-Type-Options': 'nosniff',
            'X-Frame-Options': 'DENY',
            'Referrer-Policy': 'strict-origin-when-cross-origin'
        });
        fs.createReadStream(filePath).pipe(res);
    } catch {
        sendJson(res, 404, { error: 'Not found' });
    }
}

/**
 * Main HTTP request router.
 * @param {http.IncomingMessage} req
 * @param {http.ServerResponse} res
 */
async function handleRequest(req, res) {
    const reqUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, { ok: true, mode: 'realtime-server' });
        return;
    }

    if (pathname === '/api/send-mail') {
        await sendMailHandler(req, res);
        return;
    }

    if (pathname === '/api/visits' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const allowedPages = new Set(['Home', 'Instructors', 'Gallery']);
            const page = allowedPages.has(body.page) ? body.page : 'Home';
            const now = new Date();
            const dateStr = toLocalDateKey(now);
            const visit = {
                id: `v_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
                visitorId: cleanText(body.visitorId, 64) || `vis_${crypto.randomBytes(6).toString('hex')}`,
                page,
                date: dateStr,
                month: dateStr.slice(0, 7),
                timestamp: now.toISOString(),
                device: ['Desktop', 'Mobile', 'Tablet'].includes(body.device) ? body.device : 'Desktop',
                browser: cleanText(body.browser, 32) || 'Other',
                referrer: cleanText(body.referrer, 100) || 'Direct'
            };

            const store = await loadStore();
            store.visits.push(visit);
            await persistStore(store);
            broadcastEvent('update', { kind: 'visit', visit });
            sendJson(res, 201, { ok: true, id: visit.id });
        } catch (err) {
            sendJson(res, 400, { error: err.message || 'Invalid visit payload' });
        }
        return;
    }

    if (pathname === '/api/submissions' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const allowedTypes = new Set(['Contact', 'Admission', 'Newsletter']);
            const type = allowedTypes.has(body.type) ? body.type : 'Contact';
            const name = cleanText(body.name, 80) || 'Student';
            const email = cleanText(body.email, 120);
            const phone = cleanText(body.phone, 24) || '—';
            const program = cleanText(body.program, 80) || 'General Inquiry';
            const message = cleanText(body.message, 1000) || 'Submitted via MIT Campus website.';
            const delivery = cleanText(body.delivery, 40) || 'Saved to Server';

            const entry = {
                id: `sub_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
                type,
                name,
                email,
                phone,
                program,
                message,
                status: 'New',
                delivery,
                notes: cleanText(body.notes, 600),
                createdAt: new Date().toISOString()
            };

            const store = await loadStore();
            store.submissions.unshift(entry);
            await persistStore(store);
            broadcastEvent('update', { kind: 'submission', submission: entry });
            sendJson(res, 201, { ok: true, submission: entry });
        } catch (err) {
            sendJson(res, 400, { error: err.message || 'Invalid submission payload' });
        }
        return;
    }

    if (pathname === '/api/admin/login' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const u = String(body.username || '').trim();
            const p = String(body.password || '');
            if (!safeEqual(u, ADMIN_USER) || !safeEqual(p, ADMIN_PASS)) {
                sendJson(res, 401, { error: 'Invalid administrator ID or password.' });
                return;
            }
            const ttlMs = body.remember ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
            const token = signSessionToken(Date.now() + ttlMs);
            const maxAge = body.remember ? `; Max-Age=${Math.floor(ttlMs / 1000)}` : '';
            sendJson(res, 200, { ok: true }, {
                'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/${maxAge}`
            });
        } catch (err) {
            sendJson(res, 400, { error: err.message || 'Invalid login payload' });
        }
        return;
    }

    if (pathname === '/api/admin/logout' && req.method === 'POST') {
        sendJson(res, 200, { ok: true }, {
            'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`
        });
        return;
    }

    if (pathname === '/api/admin/session' && req.method === 'GET') {
        sendJson(res, 200, { authenticated: isAuthenticated(req) });
        return;
    }

    if (pathname === '/api/admin/analytics' && req.method === 'GET') {
        if (!isAuthenticated(req)) {
            sendJson(res, 401, { error: 'Unauthorized' });
            return;
        }
        const store = await loadStore();
        sendJson(res, 200, store);
        return;
    }

    if (pathname === '/api/admin/stream' && req.method === 'GET') {
        if (!isAuthenticated(req)) {
            sendJson(res, 401, { error: 'Unauthorized' });
            return;
        }
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no'
        });
        res.write('event: connected\ndata: {"ok":true}\n\n');
        sseClients.add(res);
        req.on('close', () => {
            sseClients.delete(res);
        });
        return;
    }

    if (pathname.startsWith('/api/admin/submissions/') && (req.method === 'PATCH' || req.method === 'DELETE')) {
        if (!isAuthenticated(req)) {
            sendJson(res, 401, { error: 'Unauthorized' });
            return;
        }
        const id = decodeURIComponent(pathname.slice('/api/admin/submissions/'.length));
        const store = await loadStore();

        if (req.method === 'DELETE') {
            const before = store.submissions.length;
            store.submissions = store.submissions.filter((s) => s.id !== id);
            if (store.submissions.length === before) {
                sendJson(res, 404, { error: 'Submission not found' });
                return;
            }
            await persistStore(store);
            broadcastEvent('update', { kind: 'delete', id });
            sendJson(res, 200, { ok: true });
            return;
        }

        try {
            const body = await readJsonBody(req);
            const target = store.submissions.find((s) => s.id === id);
            if (!target) {
                sendJson(res, 404, { error: 'Submission not found' });
                return;
            }
            if (body.status && ['New', 'Contacted', 'Enrolled'].includes(body.status)) {
                target.status = body.status;
            }
            if (typeof body.notes === 'string') {
                target.notes = cleanText(body.notes, 600);
            }
            await persistStore(store);
            broadcastEvent('update', { kind: 'patch', submission: target });
            sendJson(res, 200, { ok: true, submission: target });
        } catch (err) {
            sendJson(res, 400, { error: err.message || 'Invalid update payload' });
        }
        return;
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
        await serveStatic(req, res, pathname);
        return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
}

setInterval(() => {
    for (const res of sseClients) {
        try {
            res.write(': heartbeat\n\n');
        } catch {
            sseClients.delete(res);
        }
    }
}, 25000).unref();

const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
        console.error('Unhandled request error:', err);
        if (!res.headersSent) sendJson(res, 500, { error: 'Internal server error' });
    });
});

loadStore().then(() => {
    server.listen(PORT, HOST, () => {
        console.log(`MIT Campus server running at http://localhost:${PORT}`);
        console.log(`Admin Console: http://localhost:${PORT}/admin.html`);
    });
});
