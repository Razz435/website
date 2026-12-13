/**
 * Vercel Serverless Function: POST /api/send-mail
 * Sends Contact, Online Admission, and Newsletter form submissions directly
 * via Gmail SMTP using GMAIL_USER and GMAIL_APP_PASSWORD environment variables.
 */
'use strict';

const nodemailer = require('nodemailer');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const SPAM_URL_REGEX = /(https?:\/\/|www\.)/i;

/**
 * Strips unsafe ASCII control characters (preserving tabs/newlines) and trims.
 * @param {*} value
 * @param {number} [maxLen=1000]
 * @returns {string}
 */
function sanitizeText(value, maxLen = 1000) {
    return String(value || '')
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '')
        .trim()
        .slice(0, maxLen);
}

/**
 * Escapes HTML entities for safe email HTML rendering.
 * @param {string} value
 * @returns {string}
 */
function escapeHtml(value) {
    return String(value || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Normalizes Vercel req.body whether already parsed as an object or raw JSON string.
 * @param {import('http').IncomingMessage & { body?: any }} req
 * @returns {Promise<Object>}
 */
async function parseBody(req) {
    if (req.body && typeof req.body === 'object') {
        return req.body;
    }
    if (typeof req.body === 'string') {
        return req.body ? JSON.parse(req.body) : {};
    }
    return new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        req.on('data', (chunk) => {
            size += chunk.length;
            if (size > 32768) {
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
                reject(new Error('Invalid JSON request body'));
            }
        });
        req.on('error', reject);
    });
}

/**
 * Vercel HTTP handler.
 * @param {import('http').IncomingMessage & { body?: any }} req
 * @param {import('http').ServerResponse} res
 */
module.exports = async function handler(req, res) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');

    const gmailUser = (process.env.GMAIL_USER || '').trim();
    const gmailPass = (process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '').trim();
    const mailTo = (process.env.MAIL_TO || gmailUser || 'rrsah2001@gmail.com').trim();

    if (req.method === 'GET') {
        const reqUrl = new URL(req.url || '/', 'https://localhost');
        if (reqUrl.searchParams.get('verify') === '1') {
            if (!gmailUser || !gmailPass) {
                res.statusCode = 503;
                res.end(JSON.stringify({ ok: false, code: 'SMTP_NOT_CONFIGURED', message: 'GMAIL_USER or GMAIL_APP_PASSWORD is missing.' }));
                return;
            }
            try {
                const transporter = nodemailer.createTransport({
                    service: 'gmail',
                    auth: { user: gmailUser, pass: gmailPass }
                });
                await transporter.verify();
                res.statusCode = 200;
                res.end(JSON.stringify({ ok: true, smtp: 'verified' }));
            } catch (err) {
                res.statusCode = 502;
                res.end(JSON.stringify({
                    ok: false,
                    code: err && err.code ? String(err.code) : 'SMTP_ERROR',
                    responseCode: err && err.responseCode ? err.responseCode : null,
                    message: err && err.code === 'EAUTH'
                        ? 'Gmail rejected login (EAUTH): check GMAIL_USER and ensure GMAIL_APP_PASSWORD is a 16-character Google App Password.'
                        : (err && err.message ? String(err.message) : 'SMTP verification failed.')
                }));
            }
            return;
        }
        res.statusCode = 405;
        res.end(JSON.stringify({ success: false, message: 'Method not allowed.' }));
        return;
    }

    if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ success: false, message: 'Method not allowed.' }));
        return;
    }

    if (!gmailUser || !gmailPass) {
        res.statusCode = 503;
        res.end(JSON.stringify({
            success: false,
            code: 'SMTP_NOT_CONFIGURED',
            message: 'Email server not configured yet: add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel Environment Variables and redeploy.'
        }));
        return;
    }

    let body;
    try {
        body = await parseBody(req);
    } catch (err) {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, message: err.message || 'Invalid request payload.' }));
        return;
    }

    // Honeypot check
    if (String(body._honey || '').trim() !== '') {
        res.statusCode = 200;
        res.end(JSON.stringify({ success: true, message: 'Received.' }));
        return;
    }

    const type = sanitizeText(body.type || 'Contact', 32);
    const name = sanitizeText(body.name || body.student_name || '', 80);
    const email = sanitizeText(body.email || '', 120);
    const phone = sanitizeText(body.phone || '', 24);
    const program = sanitizeText(body.program || '', 80);
    const message = sanitizeText(body.message || '', 1000);
    const pageUrl = sanitizeText(body.pageUrl || '', 240);
    const subject = sanitizeText(body.subject || `New ${type} Submission – MIT Campus`, 140);

    if (email && !EMAIL_REGEX.test(email)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, message: 'Please enter a valid email address.' }));
        return;
    }

    if (phone) {
        const digits = phone.replace(/\D/g, '');
        if (digits.length < 7 || digits.length > 15) {
            res.statusCode = 400;
            res.end(JSON.stringify({ success: false, message: 'Please enter a valid phone number (7–15 digits).' }));
            return;
        }
    }

    if (SPAM_URL_REGEX.test(name) || SPAM_URL_REGEX.test(message)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, message: 'Links are not allowed in text fields.' }));
        return;
    }

    if (type === 'Contact' && (!name || !email || !phone || !message)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, message: 'Please fill in Name, Email, Phone, and Message.' }));
        return;
    }

    if (type === 'Admission' && (!name || !phone || !program)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, message: 'Please fill in Student Name, Phone, and Program.' }));
        return;
    }

    if (type === 'Newsletter' && !email) {
        res.statusCode = 400;
        res.end(JSON.stringify({ success: false, message: 'Please enter your email address.' }));
        return;
    }

    const rows = [
        ['Form Type', type],
        ['Name', name || 'Newsletter Subscriber'],
        ['Email', email || '—'],
        ['Phone', phone || '—'],
        ['Program / Class', program || '—'],
        ['Message', message || '—'],
        ['Source Page', pageUrl || 'MIT Campus Website'],
        ['Submitted At', new Date().toLocaleString('en-US', { timeZone: 'Asia/Kathmandu', dateStyle: 'medium', timeStyle: 'short' }) + ' (NPT)']
    ];

    const textBody = rows.map(([k, v]) => `${k}: ${v}`).join('\n');
    const htmlRows = rows.map(([k, v]) => (
        `<tr>`
        + `<td style="padding:10px 14px;border-bottom:1px solid #ECF1F9;font-weight:600;color:#0F2239;width:160px;background:#F7FAFF;">${escapeHtml(k)}</td>`
        + `<td style="padding:10px 14px;border-bottom:1px solid #ECF1F9;color:#2D3A4B;white-space:pre-wrap;">${escapeHtml(v)}</td>`
        + `</tr>`
    )).join('');

    const htmlBody = `
        <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #DCE4F0;border-radius:10px;overflow:hidden;">
            <div style="background:#0F2239;color:#FFFFFF;padding:18px 22px;">
                <h2 style="margin:0;font-size:18px;">Mithila Institute of Technology (MIT Campus)</h2>
                <p style="margin:4px 0 0;font-size:13px;color:#B8CEFF;">${escapeHtml(subject)}</p>
            </div>
            <table style="width:100%;border-collapse:collapse;font-size:14px;">${htmlRows}</table>
        </div>
    `;

    try {
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: gmailUser,
                pass: gmailPass
            }
        });

        await transporter.sendMail({
            from: `"MIT Campus Website" <${gmailUser}>`,
            to: mailTo,
            replyTo: email || undefined,
            subject,
            text: textBody,
            html: htmlBody
        });

        res.statusCode = 200;
        res.end(JSON.stringify({ success: true, message: 'Email delivered successfully.' }));
    } catch (err) {
        console.error('Gmail SMTP send failed:', err && err.message ? err.message : err);
        const isAuth = err && (err.code === 'EAUTH' || err.responseCode === 535);
        res.statusCode = 502;
        res.end(JSON.stringify({
            success: false,
            code: err && err.code ? String(err.code) : 'SMTP_ERROR',
            message: isAuth
                ? 'Gmail login rejected (535): verify GMAIL_USER and use a 16-character Google App Password for GMAIL_APP_PASSWORD.'
                : 'Unable to deliver email via Gmail SMTP. Check Vercel function logs and environment variables.'
        }));
    }
};
