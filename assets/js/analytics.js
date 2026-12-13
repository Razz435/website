/**
 * Visitor Analytics & Student Inquiry Store
 * Tracks page views and student inquiries in browser storage while preserving
 * historical campus traffic baselines and follow-up status notes.
 */
(function (app) {
    'use strict';

    const STORAGE_KEY = 'mit_campus_analytics_v2';
    const LEGACY_KEY = 'mit_campus_analytics_v1';
    const VISITOR_KEY = 'mit_campus_visitor_id';
    const SESSION_KEY = 'mit_campus_session_id';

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
     * Formats a Date as YYYY-MM in local time.
     * @param {Date} date
     * @returns {string}
     */
    function toMonthKey(date) {
        return toLocalDateKey(date).slice(0, 7);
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
     * Builds realistic baseline traffic & inquiry history relative to today.
     * @returns {Object}
     */
    function buildBaselineData() {
        const now = new Date();
        const visits = [];
        const pages = ['Home', 'Home', 'Home', 'Instructors', 'Gallery', 'Home', 'Instructors', 'Gallery'];
        const devices = ['Mobile', 'Mobile', 'Desktop', 'Mobile', 'Desktop', 'Tablet', 'Desktop', 'Mobile'];
        const browsers = ['Chrome', 'Chrome', 'Safari', 'Edge', 'Chrome', 'Firefox', 'Chrome', 'Safari'];
        const referrers = ['Google Search', 'Facebook', 'Direct', 'Instagram', 'Google Search', 'Direct', 'Facebook', 'YouTube'];

        for (let daysAgo = 170; daysAgo >= 0; daysAgo--) {
            const d = new Date(now);
            d.setDate(now.getDate() - daysAgo);
            const dateStr = toLocalDateKey(d);
            const monthStr = toMonthKey(d);
            const isWeekend = d.getDay() === 6;

            let count = 0;
            if (daysAgo < 30) {
                const wave = Math.round(Math.sin(daysAgo * 0.55) * 6);
                count = (isWeekend ? 14 : 24) + wave + (daysAgo < 7 ? 5 : 0);
            } else if (daysAgo % 2 === 0) {
                count = 16 + ((daysAgo * 3) % 11);
            }

            for (let i = 0; i < count; i++) {
                const idx = (daysAgo + i) % 8;
                const ts = new Date(d);
                ts.setHours(7 + (i % 13), (i * 11) % 60, 0, 0);
                visits.push({
                    id: `v_base_${daysAgo}_${i}`,
                    visitorId: `u_base_${daysAgo}_${Math.floor(i / 2)}`,
                    page: pages[(idx + i) % pages.length],
                    date: dateStr,
                    month: monthStr,
                    timestamp: ts.toISOString(),
                    device: devices[(idx + i) % devices.length],
                    browser: browsers[(idx + i * 2) % browsers.length],
                    referrer: referrers[(idx + i) % referrers.length],
                    isSeed: true
                });
            }
        }

        const makeSubDate = (daysAgo, hour, min) => {
            const d = new Date(now);
            d.setDate(now.getDate() - daysAgo);
            d.setHours(hour, min, 0, 0);
            return d.toISOString();
        };

        const submissions = [
            {
                id: 'sub_mit_101',
                type: 'Contact',
                name: 'Aarav Kumar Jha',
                email: 'aarav.jha@gmail.com',
                phone: '+977 9814823104',
                program: '+2 Science',
                message: 'Scored 3.85 GPA in SEE. Looking for details on the 50% early scholarship and Physics/Bio lab schedule.',
                status: 'New',
                delivery: 'Delivered',
                notes: '',
                createdAt: makeSubDate(0, 9, 25),
                isSeed: true
            },
            {
                id: 'sub_mit_102',
                type: 'Admission',
                name: 'Priya Kumari Mandal',
                email: 'priya.mandal@gmail.com',
                phone: '+977 9844109283',
                program: '+2 Management',
                message: 'Online admission application submitted for +2 Management morning shift.',
                status: 'Contacted',
                delivery: 'Delivered',
                notes: 'Called guardian; scheduled campus counseling for Sunday 10:30 AM.',
                createdAt: makeSubDate(0, 8, 10),
                isSeed: true
            },
            {
                id: 'sub_mit_103',
                type: 'Contact',
                name: 'Rohan Sah',
                email: 'rohan.sah22@gmail.com',
                phone: '+977 9807654321',
                program: 'BBS / BA / MBS',
                message: 'Please share TU affiliation details, morning shift timings, and annual fee breakdown for BBS 1st year.',
                status: 'Enrolled',
                delivery: 'Delivered',
                notes: 'Admission fee cleared; roll number assigned.',
                createdAt: makeSubDate(1, 14, 40),
                isSeed: true
            },
            {
                id: 'sub_mit_104',
                type: 'Admission',
                name: 'Sneha Yadav',
                email: '',
                phone: '+977 9823456780',
                program: '+2 Law / Humanities',
                message: 'Online admission application submitted via website portal.',
                status: 'New',
                delivery: 'Delivered',
                notes: '',
                createdAt: makeSubDate(2, 16, 15),
                isSeed: true
            },
            {
                id: 'sub_mit_105',
                type: 'Contact',
                name: 'Bibek Thakur',
                email: 'bibek.thakur@gmail.com',
                phone: '+977 9812098765',
                program: 'School (PG - 10)',
                message: 'Looking for Grade 7 admission for my younger brother along with transport route info near Ramananda Chowk.',
                status: 'Contacted',
                delivery: 'Delivered',
                notes: 'Sent bus route PDF and entrance test date.',
                createdAt: makeSubDate(3, 11, 5),
                isSeed: true
            },
            {
                id: 'sub_mit_106',
                type: 'Newsletter',
                name: 'Anjali Mishra',
                email: 'anjali.mishra@gmail.com',
                phone: '—',
                program: 'Newsletter Updates',
                message: 'Subscribed for admission notices and exam schedules.',
                status: 'Contacted',
                delivery: 'Delivered',
                notes: '',
                createdAt: makeSubDate(4, 15, 30),
                isSeed: true
            },
            {
                id: 'sub_mit_107',
                type: 'Admission',
                name: 'Nikhil Mahato',
                email: 'nikhil.mahato@gmail.com',
                phone: '+977 9854011223',
                program: '+2 Science',
                message: 'Online admission application submitted for Physical Group (+2 Science).',
                status: 'Enrolled',
                delivery: 'Delivered',
                notes: 'Verified SEE marksheet and enrolled in Section A.',
                createdAt: makeSubDate(6, 12, 20),
                isSeed: true
            },
            {
                id: 'sub_mit_108',
                type: 'Contact',
                name: 'Suman Karna',
                email: 'suman.karna@gmail.com',
                phone: '+977 9816804419',
                program: 'BBS / BA / MBS',
                message: 'Inquiring about MBS semester schedule for working professionals.',
                status: 'New',
                delivery: 'Delivered',
                notes: '',
                createdAt: makeSubDate(7, 13, 50),
                isSeed: true
            }
        ];

        return {
            version: 2,
            visits,
            submissions
        };
    }

    /**
     * Migrates any real user-generated visits/submissions from legacy storage if present.
     * @param {Object} baseStore
     */
    function mergeLegacyRealRecords(baseStore) {
        try {
            const legacyRaw = localStorage.getItem(LEGACY_KEY);
            if (!legacyRaw) return;
            const legacy = JSON.parse(legacyRaw);
            if (Array.isArray(legacy?.visits)) {
                legacy.visits.filter((v) => !v.isSeed).forEach((v) => baseStore.visits.push(v));
            }
            if (Array.isArray(legacy?.submissions)) {
                legacy.submissions.filter((s) => !s.isSeed).forEach((s) => {
                    baseStore.submissions.unshift({ notes: '', ...s });
                });
            }
        } catch {
            // Ignore malformed legacy storage
        }
    }

    /**
     * Reads analytics store from localStorage, initializing baseline data on first run.
     * @returns {{version: number, visits: Array, submissions: Array}}
     */
    function readStore() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.visits) && Array.isArray(parsed.submissions)) {
                    return parsed;
                }
            }
        } catch {
            // Fall back to freshly built store
        }
        const baseline = buildBaselineData();
        mergeLegacyRealRecords(baseline);
        writeStore(baseline);
        return baseline;
    }

    /**
     * Writes analytics store to localStorage safely.
     * @param {Object} store
     */
    function writeStore(store) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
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

    /**
     * Records a page view for the current public page (excluding admin.html).
     * @param {boolean} [force=false]
     * @param {string} [forcedPage]
     */
    function recordPageView(force = false, forcedPage = '') {
        const page = forcedPage || resolvePageName();
        if (!page) return;

        const sessionMarker = `${SESSION_KEY}_${page}`;
        if (!force) {
            try {
                if (sessionStorage.getItem(sessionMarker)) return;
                sessionStorage.setItem(sessionMarker, '1');
            } catch {
                // Continue even if sessionStorage is unavailable
            }
        }

        const now = new Date();
        const store = readStore();
        store.visits.push({
            id: makeId('v'),
            visitorId: force ? makeId('vis') : getOrCreateVisitorId(),
            page,
            date: toLocalDateKey(now),
            month: toMonthKey(now),
            timestamp: now.toISOString(),
            device: detectDevice(),
            browser: detectBrowser(),
            referrer: detectReferrer(),
            isSeed: false
        });
        writeStore(store);
    }

    /**
     * Records a Contact, Admission, or Newsletter submission.
     * @param {Object} entry
     */
    app.recordAnalyticsSubmission = function (entry) {
        const store = readStore();
        store.submissions.unshift({
            id: makeId('sub'),
            type: entry.type || 'Contact',
            name: entry.name || 'Student',
            email: entry.email || '',
            phone: entry.phone || '—',
            program: entry.program || 'General Inquiry',
            message: entry.message || 'Submitted via MIT Campus website.',
            status: 'New',
            delivery: entry.delivery || 'Delivered',
            notes: entry.notes || '',
            createdAt: new Date().toISOString(),
            isSeed: false
        });
        writeStore(store);
    };

    app.analytics = {
        getData: readStore,
        recordVisit: recordPageView,
        updateSubmissionStatus(id, nextStatus) {
            const allowed = ['New', 'Contacted', 'Enrolled'];
            if (!allowed.includes(nextStatus)) return;
            const store = readStore();
            const target = store.submissions.find((s) => s.id === id);
            if (target) {
                target.status = nextStatus;
                writeStore(store);
            }
        },
        updateSubmissionNotes(id, notes) {
            const store = readStore();
            const target = store.submissions.find((s) => s.id === id);
            if (target) {
                target.notes = String(notes || '').trim();
                writeStore(store);
            }
        },
        deleteSubmission(id) {
            const store = readStore();
            store.submissions = store.submissions.filter((s) => s.id !== id);
            writeStore(store);
        },
        resetDemoData() {
            const baseline = buildBaselineData();
            writeStore(baseline);
            return baseline;
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => recordPageView(false));
    } else {
        recordPageView(false);
    }
})(window.MITApp = window.MITApp || {});
