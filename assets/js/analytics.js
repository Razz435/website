/**
 * Real-Time Visitor Analytics & Inquiry Client
 * Records genuine page views and student form submissions via the Node.js API
 * with Server-Sent Events (SSE) live updates and a clean zero-dummy-data fallback.
 */
(function (app) {
    'use strict';

    const STORAGE_KEY = 'mit_campus_realtime_v1';
    const LEGACY_KEYS = ['mit_campus_analytics_v1', 'mit_campus_analytics_v2'];
    const VISITOR_KEY = 'mit_campus_visitor_id';
    const SESSION_KEY = 'mit_campus_session_id';
    const AUTH_SESSION_KEY = 'mit_admin_console_authed';
    const AUTH_LOCAL_KEY = 'mit_admin_console_remember';
    const CHANNEL_NAME = 'mit_campus_realtime_bus';

    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

    /**
     * Removes legacy seeded/dummy storage keys once so only real data is shown.
     */
    function purgeLegacyDummyData() {
        try {
            LEGACY_KEYS.forEach((k) => localStorage.removeItem(k));
        } catch {
            // Ignore storage access errors
        }
    }

    /**
     * Formats a Date as YYYY-MM-DD in local time.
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
     * Generates a compact unique identifier.
     * @param {string} prefix
     * @returns {string}
     */
    function makeId(prefix) {
        return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    }

    /**
     * Detects device category from user agent and viewport width.
     * @returns {'Desktop'|'Mobile'|'Tablet'}
     */
    function detectDevice() {
        const ua = navigator.userAgent || '';
        if (/iPad|Tablet|PlayBook/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) {
            return 'Tablet';
        }
        if (/Mobi|Android|iPhone|iPod/i.test(ua) || window.innerWidth <= 640) {
            return 'Mobile';
        }
        return 'Desktop';
    }

    /**
     * Detects browser family from user agent.
     * @returns {'Chrome'|'Edge'|'Firefox'|'Safari'|'Other'}
     */
    function detectBrowser() {
        const ua = navigator.userAgent || '';
        if (/Edg\//i.test(ua)) return 'Edge';
        if (/Firefox\//i.test(ua)) return 'Firefox';
        if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome';
        if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
        return 'Other';
    }

    /**
     * Categorizes document.referrer into readable traffic sources.
     * @returns {string}
     */
    function detectReferrer() {
        const ref = document.referrer || '';
        if (!ref) return 'Direct';
        try {
            const host = new URL(ref).hostname.toLowerCase();
            if (host === window.location.hostname.toLowerCase()) return 'Internal';
            if (host.includes('google')) return 'Google Search';
            if (host.includes('facebook') || host.includes('fb.')) return 'Facebook';
            if (host.includes('instagram')) return 'Instagram';
            if (host.includes('youtube')) return 'YouTube';
            return host;
        } catch {
            return 'Direct';
        }
    }

    /**
     * Resolves the current HTML page into a friendly label.
     * @returns {'Home'|'Instructors'|'Gallery'|null}
     */
    function resolvePageName() {
        const file = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
        if (file === 'admin.html') return null;
        if (file === 'team.html') return 'Instructors';
        if (file === 'gallery.html') return 'Gallery';
        return 'Home';
    }

    /**
     * Reads real-only local store (starts empty, zero dummy records).
     * @returns {{visits: Array, submissions: Array}}
     */
    function readLocalStore() {
        purgeLegacyDummyData();
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.visits) && Array.isArray(parsed.submissions)) {
                    return parsed;
                }
            }
        } catch {
            // Fall back to empty store
        }
        return { visits: [], submissions: [] };
    }

    /**
     * Writes real-only local store and notifies other open browser tabs.
     * @param {{visits: Array, submissions: Array}} store
     */
    function writeLocalStore(store) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
            channel?.postMessage({ type: 'local-update' });
        } catch {
            // Ignore storage quota errors
        }
    }

    /**
     * Gets or creates a persistent browser visitor identifier.
     * @returns {string}
     */
    function getOrCreateVisitorId() {
        try {
            let id = localStorage.getItem(VISITOR_KEY);
            if (!id) {
                id = makeId('vis');
                localStorage.setItem(VISITOR_KEY, id);
            }
            return id;
        } catch {
            return makeId('vis');
        }
    }

    let backendCheckPromise = null;

    /**
     * Checks whether the local Node.js real-time backend is available.
     * Skips network probing on static hosts like Vercel to avoid 404 console errors.
     * @returns {Promise<boolean>}
     */
    function hasBackendApi() {
        if (window.location.protocol === 'file:') return Promise.resolve(false);
        const host = window.location.hostname.toLowerCase();
        if (host !== 'localhost' && host !== '127.0.0.1') {
            return Promise.resolve(false);
        }
        if (!backendCheckPromise) {
            backendCheckPromise = fetch('/api/health', { cache: 'no-store' })
                .then((res) => (res.ok ? res.json() : null))
                .then((data) => Boolean(data && data.ok))
                .catch(() => false);
        }
        return backendCheckPromise;
    }

    /**
     * Records a real page view to the backend API (and local store fallback).
     */
    async function recordPageView() {
        const page = resolvePageName();
        if (!page) return;

        const sessionMarker = `${SESSION_KEY}_${page}`;
        try {
            if (sessionStorage.getItem(sessionMarker)) return;
            sessionStorage.setItem(sessionMarker, '1');
        } catch {
            // Continue if sessionStorage is restricted
        }

        const payload = {
            visitorId: getOrCreateVisitorId(),
            page,
            device: detectDevice(),
            browser: detectBrowser(),
            referrer: detectReferrer()
        };

        if (await hasBackendApi()) {
            try {
                const res = await fetch('/api/visits', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                    keepalive: true
                });
                if (res.ok) return;
            } catch {
                // Fall back to local browser tracking if static server
            }
        }

        const now = new Date();
        const dateStr = toLocalDateKey(now);
        const store = readLocalStore();
        store.visits.push({
            id: makeId('v'),
            ...payload,
            date: dateStr,
            month: dateStr.slice(0, 7),
            timestamp: now.toISOString()
        });
        writeLocalStore(store);
    }

    /**
     * Records a real student Contact, Admission, or Newsletter submission.
     * @param {Object} entry
     * @returns {Promise<Object|null>}
     */
    app.recordAnalyticsSubmission = async function (entry) {
        const payload = {
            type: entry.type || 'Contact',
            name: entry.name || 'Student',
            email: entry.email || '',
            phone: entry.phone || '—',
            program: entry.program || 'General Inquiry',
            message: entry.message || 'Submitted via MIT Campus website.',
            delivery: entry.delivery || 'Saved',
            notes: entry.notes || ''
        };

        if (await hasBackendApi()) {
            try {
                const res = await fetch('/api/submissions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                if (res.ok) {
                    const data = await res.json();
                    return data.submission || null;
                }
            } catch {
                // Fall back to local browser store when static
            }
        }

        const store = readLocalStore();
        const localItem = {
            id: makeId('sub'),
            ...payload,
            status: 'New',
            createdAt: new Date().toISOString()
        };
        store.submissions.unshift(localItem);
        writeLocalStore(store);
        return localItem;
    };

    app.analytics = {
        async checkSession() {
            const backend = await hasBackendApi();
            if (backend) {
                try {
                    const res = await fetch('/api/admin/session', { cache: 'no-store' });
                    const data = await res.json();
                    return { authenticated: Boolean(data.authenticated), mode: 'server' };
                } catch {
                    return { authenticated: false, mode: 'server' };
                }
            }
            const localAuthed = sessionStorage.getItem(AUTH_SESSION_KEY) === '1'
                || localStorage.getItem(AUTH_LOCAL_KEY) === '1';
            return { authenticated: localAuthed, mode: 'browser' };
        },

        async login(username, password, remember) {
            const backend = await hasBackendApi();
            if (backend) {
                const res = await fetch('/api/admin/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password, remember })
                });
                const data = await res.json();
                if (!res.ok) {
                    throw new Error(data.error || 'Invalid administrator ID or password.');
                }
                return { mode: 'server' };
            }

            if (username.trim() === 'admin' && password === 'mit2026') {
                sessionStorage.setItem(AUTH_SESSION_KEY, '1');
                if (remember) localStorage.setItem(AUTH_LOCAL_KEY, '1');
                else localStorage.removeItem(AUTH_LOCAL_KEY);
                return { mode: 'browser' };
            }
            throw new Error('Invalid administrator ID or password.');
        },

        async logout() {
            sessionStorage.removeItem(AUTH_SESSION_KEY);
            localStorage.removeItem(AUTH_LOCAL_KEY);
            if (window.location.protocol !== 'file:') {
                try {
                    await fetch('/api/admin/logout', { method: 'POST' });
                } catch {
                    // Ignore when static
                }
            }
        },

        async fetchData() {
            const backend = await hasBackendApi();
            if (backend) {
                const res = await fetch('/api/admin/analytics', { cache: 'no-store' });
                if (res.status === 401) {
                    throw new Error('UNAUTHORIZED');
                }
                if (!res.ok) {
                    throw new Error('Failed to load real-time analytics.');
                }
                const data = await res.json();
                return { ...data, mode: 'server' };
            }
            return { ...readLocalStore(), mode: 'browser' };
        },

        async updateSubmission(id, updates) {
            const backend = await hasBackendApi();
            if (backend) {
                const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(updates)
                });
                if (!res.ok) throw new Error('Failed to update submission.');
                return;
            }
            const store = readLocalStore();
            const target = store.submissions.find((s) => s.id === id);
            if (target) {
                if (updates.status && ['New', 'Contacted', 'Enrolled'].includes(updates.status)) {
                    target.status = updates.status;
                }
                if (typeof updates.notes === 'string') {
                    target.notes = updates.notes.trim();
                }
                writeLocalStore(store);
            }
        },

        async deleteSubmission(id) {
            const backend = await hasBackendApi();
            if (backend) {
                const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}`, {
                    method: 'DELETE'
                });
                if (!res.ok) throw new Error('Failed to delete submission.');
                return;
            }
            const store = readLocalStore();
            store.submissions = store.submissions.filter((s) => s.id !== id);
            writeLocalStore(store);
        },

        subscribeRealtime(mode, onUpdate) {
            const cleanups = [];

            if (mode === 'server' && typeof EventSource !== 'undefined') {
                const es = new EventSource('/api/admin/stream');
                es.addEventListener('update', () => onUpdate('server'));
                cleanups.push(() => es.close());
            }

            if (channel) {
                const onMsg = () => onUpdate('browser');
                channel.addEventListener('message', onMsg);
                cleanups.push(() => channel.removeEventListener('message', onMsg));
            }

            const onStorage = (e) => {
                if (e.key === STORAGE_KEY) onUpdate('browser');
            };
            window.addEventListener('storage', onStorage);
            cleanups.push(() => window.removeEventListener('storage', onStorage));

            return () => cleanups.forEach((fn) => fn());
        }
    };

    purgeLegacyDummyData();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', recordPageView);
    } else {
        recordPageView();
    }
})(window.MITApp = window.MITApp || {});
