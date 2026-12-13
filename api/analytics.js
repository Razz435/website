/**
 * Vercel Serverless Analytics Endpoint (/api/analytics)
 * Uses Vercel KV / Upstash Redis REST API when KV_REST_API_URL & KV_REST_API_TOKEN
 * (or UPSTASH_REDIS_REST_URL & UPSTASH_REDIS_REST_TOKEN) are configured.
 * Returns { configured: false, mode: 'browser' } cleanly when no DB is attached.
 */
'use strict';

const crypto = require('node:crypto');

const VISITS_KEY = 'mit:visits:v1';
const SUBS_KEY = 'mit:submissions:v1';
const SESSION_COOKIE = 'mit_admin_session';

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS = process.env.ADMIN_PASS || 'mit2026';
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.createHmac('sha256', 'mit-campus-fallback').update(`${ADMIN_USER}:${ADMIN_PASS}`).digest('hex');

/**
 * Resolves Upstash/Vercel KV REST credentials if configured.
 * @returns {{url: string, token: string}|null}
 */
function getRedisConfig() {
    const url = (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '').trim().replace(/\/+$/, '');
    const token = (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '').trim();
    if (!url || !token) return null;
    return { url, token };
}

/**
 * Executes a Redis REST pipeline/command against Upstash/Vercel KV.
 * @param {{url: string, token: string}} cfg
 * @param {Array<string>} commandArgs
 * @returns {Promise<*>}
 */
async function redisCmd(cfg, commandArgs) {
    const res = await fetch(cfg.url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${cfg.token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(commandArgs)
    });
    if (!res.ok) {
        throw new Error(`Redis REST error (${res.status})`);
    }
    const data = await res.json();
    return data.result;
}

/**
 * Cleans user-supplied text safely.
 * @param {*} value
 * @param {number} maxLen
 * @returns {string}
 */
function cleanText(value, maxLen = 240) {
    return String(value || '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '')
        .trim()
        .slice(0, maxLen);
}

/**
 * Formats a Date as YYYY-MM-DD in Nepal Time (NPT).
 * @param {Date} date
 * @returns {string}
 */
function toNptDateKey(date) {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kathmandu',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(date);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
}

/**
 * Constant-time string comparison.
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
 * Signs an admin session cookie token.
 * @param {number} expMs
 * @returns {string}
 */
function signToken(expMs) {
    const payload = `${ADMIN_USER}.${expMs}`;
    const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
    return `${payload}.${sig}`;
}

/**
 * Verifies the admin session cookie.
 * @param {import('http').IncomingMessage} req
 * @returns {boolean}
 */
function isAuthed(req) {
    const cookieHeader = req.headers.cookie || '';
    const match = cookieHeader.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
    if (!match) return false;
    const token = decodeURIComponent(match.slice(SESSION_COOKIE.length + 1));
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [user, expStr, sig] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Date.now() > exp || !safeEqual(user, ADMIN_USER)) return false;
    const expected = crypto.createHmac('sha256', SESSION_SECRET).update(`${user}.${expStr}`).digest('hex');
    return safeEqual(sig, expected);
}

/**
 * Parses JSON body safely.
 * @param {import('http').IncomingMessage & { body?: any }} req
 * @returns {Promise<Object>}
 */
async function parseBody(req) {
    if (req.body && typeof req.body === 'object') return req.body;
    if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {};
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (c) => {
            size += c.length;
            if (size > 32768) {
                reject(new Error('Payload too large'));
                req.destroy();
                return;
            }
            chunks.push(c);
        });
        req.on('end', () => {
            try {
                const raw = Buffer.concat(chunks).toString('utf8');
                resolve(raw ? JSON.parse(raw) : {});
            } catch {
                reject(new Error('Invalid JSON'));
            }
        });
        req.on('error', reject);
    });
}

function sendJson(res, status, data, headers = {}) {
    res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...headers
    });
    res.end(JSON.stringify(data));
}

module.exports = async function handler(req, res) {
    const reqUrl = new URL(req.url || '/', 'https://localhost');
    const action = reqUrl.searchParams.get('action') || '';
    const cfg = getRedisConfig();

    if (req.method === 'GET' && action === 'status') {
        sendJson(res, 200, {
            configured: Boolean(cfg),
            mode: cfg ? 'cloud' : 'browser'
        });
        return;
    }

    if (!cfg) {
        sendJson(res, 200, { configured: false, mode: 'browser' });
        return;
    }

    if (req.method === 'GET' && action === 'session') {
        sendJson(res, 200, { authenticated: isAuthed(req), mode: 'cloud' });
        return;
    }

    if (req.method === 'POST') {
        let body;
        try {
            body = await parseBody(req);
        } catch (err) {
            sendJson(res, 400, { error: err.message });
            return;
        }

        const postAction = body.action || action;

        if (postAction === 'login') {
            const u = String(body.username || '').trim();
            const p = String(body.password || '');
            if (!safeEqual(u, ADMIN_USER) || !safeEqual(p, ADMIN_PASS)) {
                sendJson(res, 401, { error: 'Invalid administrator ID or password.' });
                return;
            }
            const ttl = body.remember ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
            const token = signToken(Date.now() + ttl);
            const maxAge = body.remember ? `; Max-Age=${Math.floor(ttl / 1000)}` : '';
            sendJson(res, 200, { ok: true, mode: 'cloud' }, {
                'Set-Cookie': `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Secure; Path=/${maxAge}`
            });
            return;
        }

        if (postAction === 'logout') {
            sendJson(res, 200, { ok: true }, {
                'Set-Cookie': `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Secure; Path=/; Max-Age=0`
            });
            return;
        }

        if (postAction === 'visit') {
            const now = new Date();
            const dateStr = toNptDateKey(now);
            const allowedPages = new Set(['Home', 'Instructors', 'Gallery']);
            const visit = {
                id: `v_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
                visitorId: cleanText(body.visitorId, 64) || `vis_${crypto.randomBytes(6).toString('hex')}`,
                page: allowedPages.has(body.page) ? body.page : 'Home',
                date: dateStr,
                month: dateStr.slice(0, 7),
                timestamp: now.toISOString(),
                device: ['Desktop', 'Mobile', 'Tablet'].includes(body.device) ? body.device : 'Desktop',
                browser: cleanText(body.browser, 32) || 'Other',
                referrer: cleanText(body.referrer, 100) || 'Direct'
            };
            await redisCmd(cfg, ['LPUSH', VISITS_KEY, JSON.stringify(visit)]);
            await redisCmd(cfg, ['LTRIM', VISITS_KEY, '0', '9999']);
            sendJson(res, 201, { ok: true, id: visit.id });
            return;
        }

        if (postAction === 'submission') {
            const allowedTypes = new Set(['Contact', 'Admission', 'Newsletter']);
            const entry = {
                id: `sub_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
                type: allowedTypes.has(body.type) ? body.type : 'Contact',
                name: cleanText(body.name, 80) || 'Student',
                email: cleanText(body.email, 120),
                phone: cleanText(body.phone, 24) || '—',
                program: cleanText(body.program, 80) || 'General Inquiry',
                message: cleanText(body.message, 1000) || 'Submitted via MIT Campus website.',
                status: 'New',
                delivery: cleanText(body.delivery, 40) || 'Delivered',
                notes: cleanText(body.notes, 600),
                createdAt: new Date().toISOString()
            };
            await redisCmd(cfg, ['LPUSH', SUBS_KEY, JSON.stringify(entry)]);
            sendJson(res, 201, { ok: true, submission: entry });
            return;
        }
    }

    if (!isAuthed(req)) {
        sendJson(res, 401, { error: 'Unauthorized' });
        return;
    }

    if (req.method === 'GET') {
        const rawVisits = (await redisCmd(cfg, ['LRANGE', VISITS_KEY, '0', '4999'])) || [];
        const rawSubs = (await redisCmd(cfg, ['LRANGE', SUBS_KEY, '0', '999'])) || [];
        const visits = rawVisits.map((s) => JSON.parse(s)).reverse();
        const submissions = rawSubs.map((s) => JSON.parse(s));
        sendJson(res, 200, { configured: true, mode: 'cloud', visits, submissions });
        return;
    }

    if (req.method === 'PATCH' || req.method === 'DELETE') {
        let body = {};
        if (req.method === 'PATCH') {
            try {
                body = await parseBody(req);
            } catch (err) {
                sendJson(res, 400, { error: err.message });
                return;
            }
        }
        const id = reqUrl.searchParams.get('id') || body.id || '';
        const rawSubs = (await redisCmd(cfg, ['LRANGE', SUBS_KEY, '0', '999'])) || [];
        const list = rawSubs.map((s) => JSON.parse(s));

        const nextList = req.method === 'DELETE'
            ? list.filter((s) => s.id !== id)
            : list.map((s) => {
                if (s.id !== id) return s;
                if (body.status && ['New', 'Contacted', 'Enrolled'].includes(body.status)) s.status = body.status;
                if (typeof body.notes === 'string') s.notes = cleanText(body.notes, 600);
                return s;
            });

        await redisCmd(cfg, ['DEL', SUBS_KEY]);
        if (nextList.length) {
            await redisCmd(cfg, ['RPUSH', SUBS_KEY, ...nextList.map((s) => JSON.stringify(s))]);
        }
        sendJson(res, 200, { ok: true });
        return;
    }

    sendJson(res, 405, { error: 'Method not allowed' });
};
