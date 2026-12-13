/**
 * MIT Campus Admin Console Controller
 * Connects to the real-time Node.js analytics API + SSE stream (or local real-time bus)
 * to display live visitor counts, traffic charts, and student inquiries.
 */
(function (app) {
    'use strict';

    const VIEW_TITLES = {
        overview: 'Dashboard Overview',
        analytics: 'Visitor Statistics',
        inquiries: 'Student Inquiries',
        programs: 'Program Demand'
    };

    let activeView = 'overview';
    let trafficRange = '14d';
    let filterType = 'all';
    let filterStatus = 'all';
    let searchQuery = '';
    let activeSubmissionId = null;
    let latestData = { visits: [], submissions: [], mode: 'server' };
    let unsubscribeRealtime = null;

    /**
     * Creates an HTML element safely with optional class and text.
     * @param {string} tag
     * @param {string} [className]
     * @param {string} [text]
     * @returns {HTMLElement}
     */
    function el(tag, className = '', text = '') {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined && text !== null && text !== '') node.textContent = String(text);
        return node;
    }

    /**
     * Creates an SVG element in the SVG namespace.
     * @param {string} tag
     * @param {Object} [attrs]
     * @returns {SVGElement}
     */
    function svgEl(tag, attrs = {}) {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
        return node;
    }

    /**
     * Formats local YYYY-MM-DD for a Date.
     * @param {Date} d
     * @returns {string}
     */
    function toDateKey(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    /**
     * Extracts 1-2 uppercase initials from a student name.
     * @param {string} name
     * @returns {string}
     */
    function getInitials(name) {
        const parts = String(name || 'S').trim().split(/\s+/);
        if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
        return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
    }

    /**
     * Formats an ISO timestamp into a readable timestamp.
     * @param {string} iso
     * @returns {string}
     */
    function formatDateTime(iso) {
        try {
            return new Date(iso).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch {
            return iso || '';
        }
    }

    /**
     * Groups and sorts items by a field descending.
     * @param {Array<Object>} items
     * @param {string} field
     * @returns {Array<{label: string, count: number}>}
     */
    function groupCounts(items, field) {
        const map = new Map();
        items.forEach((item) => {
            const key = item[field] || 'Other';
            map.set(key, (map.get(key) || 0) + 1);
        });
        return Array.from(map.entries())
            .map(([label, count]) => ({ label, count }))
            .sort((a, b) => b.count - a.count);
    }

    /**
     * Updates the sidebar live connection indicator.
     * @param {'server'|'cloud'|'browser'} mode
     */
    function updateLiveIndicator(mode) {
        const label = document.getElementById('sidebarLiveLabel');
        const sub = document.getElementById('sidebarLiveSub');
        if (!label || !sub) return;
        if (mode === 'server') {
            label.textContent = 'Live Server Stream';
            sub.textContent = 'Real-time SSE active';
        } else if (mode === 'cloud') {
            label.textContent = 'Cloud Live Database';
            sub.textContent = 'All visitors & forms synced';
        } else {
            label.textContent = 'Live Browser Tracking';
            sub.textContent = window.location.host || 'website-gamma-five-r8ffeudl02.vercel.app';
        }
    }

    /**
     * Renders KPI cards and unread badges.
     * @param {Object} data
     */
    function renderKpis(data) {
        const visits = data.visits || [];
        const submissions = data.submissions || [];
        const today = toDateKey(new Date());

        const uniqueVisitors = new Set(visits.map((v) => v.visitorId)).size;
        const todayVisits = visits.filter((v) => v.date === today);
        const todayUnique = new Set(todayVisits.map((v) => v.visitorId)).size;
        const newInquiries = submissions.filter((s) => s.status === 'New');
        const enrolledCount = submissions.filter((s) => s.status === 'Enrolled').length;
        const conv = uniqueVisitors ? ((submissions.length / uniqueVisitors) * 100).toFixed(1) : '0.0';

        const now = new Date();
        const recentKeys = new Set();
        const prevKeys = new Set();
        for (let i = 0; i < 7; i++) {
            const d1 = new Date(now);
            d1.setDate(now.getDate() - i);
            recentKeys.add(toDateKey(d1));
            const d2 = new Date(now);
            d2.setDate(now.getDate() - (i + 7));
            prevKeys.add(toDateKey(d2));
        }
        const recentViews = visits.filter((v) => recentKeys.has(v.date)).length;
        const prevViews = visits.filter((v) => prevKeys.has(v.date)).length;
        const recentVisitors = new Set(visits.filter((v) => recentKeys.has(v.date)).map((v) => v.visitorId)).size;
        const prevVisitors = new Set(visits.filter((v) => prevKeys.has(v.date)).map((v) => v.visitorId)).size;

        const fmtDelta = (curr, prev) => {
            if (!prev && !curr) return '0% 7d';
            if (!prev && curr > 0) return 'Live 7d';
            const pct = ((curr - prev) / prev) * 100;
            return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)}% 7d`;
        };

        const contactCount = submissions.filter((s) => s.type === 'Contact').length;
        const admissionCount = submissions.filter((s) => s.type === 'Admission').length;
        const newsletterCount = submissions.filter((s) => s.type === 'Newsletter').length;

        const homeViews = visits.filter((v) => v.page === 'Home').length;
        const teamViews = visits.filter((v) => v.page === 'Instructors').length;
        const galleryViews = visits.filter((v) => v.page === 'Gallery').length;

        document.getElementById('kpiVisitors').textContent = uniqueVisitors.toLocaleString();
        document.getElementById('kpiVisitorsSub').textContent = `${todayUnique} unique today`;
        document.getElementById('kpiVisitorsTrend').textContent = fmtDelta(recentVisitors, prevVisitors);

        document.getElementById('kpiViews').textContent = visits.length.toLocaleString();
        document.getElementById('kpiViewsSub').textContent = `${todayVisits.length} views today`;
        document.getElementById('kpiViewsTrend').textContent = fmtDelta(recentViews, prevViews);

        document.getElementById('kpiInquiries').textContent = submissions.length.toLocaleString();
        document.getElementById('kpiInquiriesSub').textContent = `${contactCount} contact • ${admissionCount} admission • ${newsletterCount} news`;
        document.getElementById('kpiNewBadge').textContent = `${newInquiries.length} New`;

        document.getElementById('kpiConversion').textContent = `${conv}%`;
        document.getElementById('kpiEnrolledBadge').textContent = `${enrolledCount} Enrolled`;

        const setStat = (id, val) => {
            const node = document.getElementById(id);
            if (node) node.textContent = val.toLocaleString();
        };
        setStat('statHomeViews', homeViews);
        setStat('statTeamViews', teamViews);
        setStat('statGalleryViews', galleryViews);
        setStat('statContactForms', contactCount);
        setStat('statAdmissionForms', admissionCount);
        setStat('statNewsletterForms', newsletterCount);

        const sidebarBadge = document.getElementById('sidebarNewBadge');
        if (sidebarBadge) {
            sidebarBadge.textContent = String(newInquiries.length);
            sidebarBadge.classList.toggle('is-hidden', newInquiries.length === 0);
        }

        const notifDot = document.getElementById('notifBellDot');
        const notifCount = document.getElementById('notifCountText');
        const notifList = document.getElementById('notifList');
        if (notifDot) notifDot.classList.toggle('is-hidden', newInquiries.length === 0);
        if (notifCount) notifCount.textContent = `${newInquiries.length} pending`;

        if (notifList) {
            notifList.textContent = '';
            if (!newInquiries.length) {
                const emptyNote = el('div', 'notif-item');
                emptyNote.append(
                    el('strong', '', 'No pending inquiries'),
                    el('span', '', 'New student contacts will appear here live.')
                );
                notifList.appendChild(emptyNote);
            } else {
                newInquiries.slice(0, 6).forEach((item) => {
                    const btn = el('button', 'notif-item');
                    btn.type = 'button';
                    btn.append(
                        el('strong', '', `${item.name} • ${item.program}`),
                        el('span', '', `${item.type} • ${formatDateTime(item.createdAt)}`)
                    );
                    btn.addEventListener('click', () => {
                        document.getElementById('notifDropdown')?.classList.add('is-hidden');
                        openSubmissionModal(item);
                    });
                    notifList.appendChild(btn);
                });
            }
        }
    }

    /**
     * Renders the real-time SVG area + line traffic chart.
     * @param {Array<Object>} visits
     */
    function renderTrafficChart(visits) {
        const shell = document.getElementById('trafficChartShell');
        const summaryEl = document.getElementById('chartPeriodSummary');
        if (!shell) return;
        shell.textContent = '';

        const buckets = [];
        const now = new Date();

        if (trafficRange === '6m') {
            for (let i = 5; i >= 0; i--) {
                const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
                const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
                const label = d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
                buckets.push({ key, label, views: 0, visitors: new Set() });
            }
            const map = new Map(buckets.map((b) => [b.key, b]));
            visits.forEach((v) => {
                const b = map.get(v.month);
                if (b) {
                    b.views += 1;
                    b.visitors.add(v.visitorId);
                }
            });
        } else {
            const days = trafficRange === '7d' ? 7 : trafficRange === '30d' ? 30 : 14;
            for (let i = days - 1; i >= 0; i--) {
                const d = new Date(now);
                d.setDate(now.getDate() - i);
                const key = toDateKey(d);
                const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                buckets.push({ key, label, views: 0, visitors: new Set() });
            }
            const map = new Map(buckets.map((b) => [b.key, b]));
            visits.forEach((v) => {
                const b = map.get(v.date);
                if (b) {
                    b.views += 1;
                    b.visitors.add(v.visitorId);
                }
            });
        }

        const totalPeriodViews = buckets.reduce((acc, b) => acc + b.views, 0);
        const totalPeriodVisitors = buckets.reduce((acc, b) => acc + b.visitors.size, 0);
        if (summaryEl) {
            summaryEl.textContent = `${totalPeriodViews.toLocaleString()} views • ${totalPeriodVisitors.toLocaleString()} visitors in period`;
        }

        const width = 760;
        const height = 245;
        const padL = 42;
        const padR = 18;
        const padT = 18;
        const padB = 34;
        const plotW = width - padL - padR;
        const plotH = height - padT - padB;

        const maxRaw = Math.max(4, ...buckets.map((b) => b.views));
        const maxVal = Math.ceil(maxRaw / 4) * 4;

        const svg = svgEl('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': 'Website visitor and page view chart' });

        const defs = svgEl('defs');
        const grad = svgEl('linearGradient', { id: 'viewsAreaGrad', x1: '0', y1: '0', x2: '0', y2: '1' });
        grad.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#0D5EF4', 'stop-opacity': '0.26' }));
        grad.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#0D5EF4', 'stop-opacity': '0.01' }));
        defs.appendChild(grad);
        svg.appendChild(defs);

        const ticks = 4;
        for (let t = 0; t <= ticks; t++) {
            const val = Math.round((maxVal / ticks) * t);
            const y = padT + plotH - (t / ticks) * plotH;
            svg.appendChild(svgEl('line', {
                x1: padL,
                y1: y,
                x2: width - padR,
                y2: y,
                stroke: t === 0 ? '#DCE4F0' : '#EEF3FA',
                'stroke-width': 1
            }));
            const label = svgEl('text', {
                x: padL - 8,
                y: y + 4,
                'text-anchor': 'end',
                fill: '#72849B',
                'font-size': 11
            });
            label.textContent = String(val);
            svg.appendChild(label);
        }

        const stepX = buckets.length > 1 ? plotW / (buckets.length - 1) : plotW;
        const viewPts = buckets.map((b, i) => ({
            x: padL + i * stepX,
            y: padT + plotH - (b.views / maxVal) * plotH,
            b
        }));
        const visPts = buckets.map((b, i) => ({
            x: padL + i * stepX,
            y: padT + plotH - (b.visitors.size / maxVal) * plotH,
            b
        }));

        const buildPath = (pts) => pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');

        const areaPathD = `${buildPath(viewPts)} L ${viewPts[viewPts.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${viewPts[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;
        svg.appendChild(svgEl('path', { d: areaPathD, fill: 'url(#viewsAreaGrad)' }));
        svg.appendChild(svgEl('path', { d: buildPath(viewPts), fill: 'none', stroke: '#0D5EF4', 'stroke-width': 2.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
        svg.appendChild(svgEl('path', { d: buildPath(visPts), fill: 'none', stroke: '#0F2239', 'stroke-width': 2.2, 'stroke-dasharray': '5 4', 'stroke-linecap': 'round' }));

        const labelEvery = buckets.length > 18 ? 4 : buckets.length > 10 ? 2 : 1;
        viewPts.forEach((p, i) => {
            if (i % labelEvery === 0 || i === viewPts.length - 1) {
                const xl = svgEl('text', {
                    x: p.x,
                    y: height - 8,
                    'text-anchor': 'middle',
                    fill: '#72849B',
                    'font-size': 11
                });
                xl.textContent = p.b.label;
                svg.appendChild(xl);
            }
        });

        const tooltip = el('div', 'chart-tooltip is-hidden');
        shell.append(svg, tooltip);

        viewPts.forEach((p, i) => {
            const vp = visPts[i];
            const dotV = svgEl('circle', { cx: p.x, cy: p.y, r: 4, fill: '#0D5EF4', stroke: '#FFFFFF', 'stroke-width': 1.5, class: 'chart-hit-dot' });
            const dotU = svgEl('circle', { cx: vp.x, cy: vp.y, r: 3.5, fill: '#0F2239', stroke: '#FFFFFF', 'stroke-width': 1.5, class: 'chart-hit-dot' });
            const hit = svgEl('rect', {
                x: p.x - Math.max(stepX / 2, 10),
                y: padT,
                width: Math.max(stepX, 20),
                height: plotH,
                fill: 'transparent',
                class: 'chart-hit-dot'
            });

            const showTip = () => {
                tooltip.textContent = '';
                tooltip.append(
                    el('strong', '', p.b.label),
                    document.createTextNode(`${p.b.views} Page Views • ${p.b.visitors.size} Visitors`)
                );
                tooltip.style.left = `${(p.x / width) * 100}%`;
                tooltip.style.top = `${(p.y / height) * 100}%`;
                tooltip.classList.remove('is-hidden');
                dotV.setAttribute('r', '6');
                dotU.setAttribute('r', '5');
            };
            const hideTip = () => {
                tooltip.classList.add('is-hidden');
                dotV.setAttribute('r', '4');
                dotU.setAttribute('r', '3.5');
            };

            hit.addEventListener('mouseenter', showTip);
            hit.addEventListener('mouseleave', hideTip);
            svg.append(dotV, dotU, hit);
        });
    }

    /**
     * Renders the device distribution SVG donut chart.
     * @param {Array<Object>} visits
     */
    function renderDeviceChart(visits) {
        const wrap = document.getElementById('deviceChartWrap');
        if (!wrap) return;
        wrap.textContent = '';

        const total = visits.length;
        const order = [
            { key: 'Mobile', color: '#0D5EF4' },
            { key: 'Desktop', color: '#0F2239' },
            { key: 'Tablet', color: '#FFB539' }
        ];
        const counts = new Map(order.map((o) => [o.key, 0]));
        visits.forEach((v) => {
            const k = counts.has(v.device) ? v.device : 'Desktop';
            counts.set(k, counts.get(k) + 1);
        });

        const svgWrap = el('div', 'donut-svg-wrap');
        const svg = svgEl('svg', { viewBox: '0 0 140 140', width: 174, height: 174, 'aria-label': 'Device distribution chart' });

        const radius = 52;
        const circumference = 2 * Math.PI * radius;
        let offset = 0;

        if (!total) {
            svg.appendChild(svgEl('circle', {
                cx: 70, cy: 70, r: radius, fill: 'none', stroke: '#ECF1F9', 'stroke-width': 18
            }));
        } else {
            order.forEach((item) => {
                const val = counts.get(item.key) || 0;
                if (!val) return;
                const segLen = (val / total) * circumference;
                svg.appendChild(svgEl('circle', {
                    cx: 70,
                    cy: 70,
                    r: radius,
                    fill: 'none',
                    stroke: item.color,
                    'stroke-width': 18,
                    'stroke-dasharray': `${segLen} ${circumference}`,
                    'stroke-dashoffset': -offset,
                    transform: 'rotate(-90 70 70)'
                }));
                offset += segLen;
            });
        }

        const center = el('div', 'donut-center');
        center.append(el('strong', '', total.toLocaleString()), el('span', '', 'Total Views'));
        svgWrap.append(svg, center);

        const legend = el('div', 'donut-legend');
        order.forEach((item) => {
            const val = counts.get(item.key) || 0;
            const pct = total ? Math.round((val / total) * 100) : 0;
            const row = el('div', 'donut-legend-row');
            const left = el('span', 'donut-legend-left');
            const swatch = el('i', 'donut-swatch');
            swatch.style.backgroundColor = item.color;
            left.append(swatch, document.createTextNode(item.key));
            row.append(left, el('span', '', `${val.toLocaleString()} (${pct}%)`));
            legend.appendChild(row);
        });

        wrap.append(svgWrap, legend);
    }

    /**
     * Renders horizontal progress breakdown rows.
     * @param {string} containerId
     * @param {Array<{label: string, count: number}>} rows
     * @param {number} total
     * @param {string} [emptyText]
     */
    function renderProgressList(containerId, rows, total, emptyText = 'Waiting for live visits...') {
        const list = document.getElementById(containerId);
        if (!list) return;
        list.textContent = '';

        if (!rows.length) {
            list.appendChild(el('p', 'section-text', emptyText));
            return;
        }

        rows.slice(0, 5).forEach((item) => {
            const pct = total ? Math.round((item.count / total) * 100) : 0;
            const row = el('div', 'progress-row');
            const head = el('div', 'progress-row-head');
            head.append(el('strong', '', item.label), el('span', '', `${item.count.toLocaleString()} (${pct}%)`));

            const track = el('div', 'progress-track');
            const fill = el('div', 'progress-fill');
            fill.style.width = `${pct}%`;
            track.appendChild(fill);

            row.append(head, track);
            list.appendChild(row);
        });
    }

    /**
     * Renders the Recent Campus Activity feed from real submissions and visits.
     * @param {Array<Object>} submissions
     * @param {Array<Object>} visits
     */
    function renderActivityFeed(submissions, visits) {
        const feed = document.getElementById('activityFeedList');
        if (!feed) return;
        feed.textContent = '';

        const events = [
            ...submissions.slice(0, 5).map((s) => ({
                ts: s.createdAt,
                initials: getInitials(s.name),
                title: `${s.name} (${s.program || s.type})`,
                desc: `${s.type} • ${s.status} — ${s.message}`
            })),
            ...visits.slice(-3).reverse().map((v) => ({
                ts: v.timestamp,
                initials: v.page.slice(0, 2).toUpperCase(),
                title: `Visitor viewed ${v.page}`,
                desc: `${v.device} • ${v.browser} • ${v.referrer}`
            }))
        ].sort((a, b) => new Date(b.ts) - new Date(a.ts)).slice(0, 5);

        if (!events.length) {
            feed.appendChild(el('p', 'section-text', 'No student visits or inquiries recorded yet. Open the public website or submit a contact form to see live events here.'));
            return;
        }

        events.forEach((ev) => {
            const item = el('div', 'activity-item');
            const avatar = el('div', 'activity-avatar', ev.initials);
            const body = el('div', 'activity-body');
            body.append(el('strong', '', ev.title), el('p', '', ev.desc));
            item.append(avatar, body, el('span', 'activity-time', formatDateTime(ev.ts)));
            feed.appendChild(item);
        });
    }

    /**
     * Filters student inquiries based on UI state.
     * @param {Array<Object>} submissions
     * @returns {Array<Object>}
     */
    function getFilteredSubmissions(submissions) {
        const q = searchQuery.trim().toLowerCase();
        return submissions.filter((sub) => {
            const matchesType = filterType === 'all' || sub.type === filterType;
            const matchesStatus = filterStatus === 'all' || sub.status === filterStatus;
            const matchesQuery = !q
                || (sub.name || '').toLowerCase().includes(q)
                || (sub.email || '').toLowerCase().includes(q)
                || (sub.phone || '').toLowerCase().includes(q)
                || (sub.program || '').toLowerCase().includes(q)
                || (sub.message || '').toLowerCase().includes(q);
            return matchesType && matchesStatus && matchesQuery;
        });
    }

    /**
     * Opens the inquiry detail & counselor follow-up modal.
     * @param {Object} sub
     */
    function openSubmissionModal(sub) {
        const badge = document.getElementById('sdTypeBadge');
        const title = document.getElementById('sdModalTitle');
        const body = document.getElementById('sdDetailBody');
        const quickContact = document.getElementById('sdQuickContact');
        const notesInput = document.getElementById('sdNotesInput');
        const statusSelect = document.getElementById('sdStatusSelect');
        if (!badge || !title || !body || !quickContact || !notesInput || !statusSelect) return;

        activeSubmissionId = sub.id;
        badge.textContent = `${sub.type || 'Inquiry'} • ${sub.status || 'New'}`.toUpperCase();
        title.textContent = sub.name || 'Student Inquiry';
        body.textContent = '';

        const fields = [
            ['Received On', formatDateTime(sub.createdAt)],
            ['Phone', sub.phone || '—'],
            ['Email', sub.email || '—'],
            ['Program / Stream', sub.program || 'General Inquiry'],
            ['Delivery Status', sub.delivery || 'Saved'],
            ['Student Message', sub.message || '—']
        ];

        fields.forEach(([label, value]) => {
            const row = el('div', 'sd-detail-row');
            row.append(el('span', '', label), el('p', '', value));
            body.appendChild(row);
        });

        quickContact.textContent = '';
        if (sub.phone && sub.phone !== '—') {
            const callLink = el('a', 'admin-tool-btn');
            callLink.href = `tel:${sub.phone.replace(/\s+/g, '')}`;
            callLink.append(el('i', 'fa-solid fa-phone'), el('span', '', 'Call Student'));
            quickContact.appendChild(callLink);
        }
        if (sub.email) {
            const mailLink = el('a', 'admin-tool-btn');
            mailLink.href = `mailto:${sub.email}?subject=${encodeURIComponent(`MIT Campus Inquiry – ${sub.program || 'Admission'}`)}`;
            mailLink.append(el('i', 'fa-regular fa-envelope'), el('span', '', 'Reply via Email'));
            quickContact.appendChild(mailLink);
        }

        notesInput.value = sub.notes || '';
        statusSelect.value = sub.status || 'New';

        if (typeof app.toggleModal === 'function') {
            app.toggleModal('submissionDetailModal', true);
        }
    }

    /**
     * Renders the student inquiries table.
     * @param {Array<Object>} submissions
     */
    function renderSubmissionsTable(submissions) {
        const tbody = document.getElementById('submissionsTableBody');
        const emptyEl = document.getElementById('submissionsEmpty');
        if (!tbody || !emptyEl) return;

        tbody.textContent = '';
        const filtered = getFilteredSubmissions(submissions);
        emptyEl.classList.toggle('is-hidden', filtered.length > 0);
        if (!submissions.length) {
            emptyEl.textContent = 'No student inquiries received yet. Submissions from the Contact, Admission, or Newsletter forms will appear here live.';
        } else {
            emptyEl.textContent = 'No student inquiries match the current filters.';
        }

        filtered.forEach((sub) => {
            const tr = el('tr');

            const tdDate = el('td', '', formatDateTime(sub.createdAt));

            const tdType = el('td');
            const typeSlug = String(sub.type || 'contact').toLowerCase();
            tdType.appendChild(el('span', `type-pill type-${typeSlug}`, sub.type || 'Contact'));

            const tdSender = el('td');
            const senderWrap = el('div', 'sender-cell');
            const senderInfo = el('div');
            senderInfo.append(
                el('span', 'sub-sender-name', sub.name || 'Student'),
                el('span', 'sub-delivery-tag', sub.delivery || 'Saved')
            );
            senderWrap.append(el('span', 'sender-initials', getInitials(sub.name)), senderInfo);
            tdSender.appendChild(senderWrap);

            const tdContact = el('td');
            const contactWrap = el('div', 'contact-cell-links');
            if (sub.phone && sub.phone !== '—') {
                const phoneA = el('a', '', sub.phone);
                phoneA.href = `tel:${sub.phone.replace(/\s+/g, '')}`;
                contactWrap.appendChild(phoneA);
            }
            if (sub.email) {
                const mailA = el('a', '', sub.email);
                mailA.href = `mailto:${sub.email}`;
                contactWrap.appendChild(mailA);
            }
            if (!contactWrap.children.length) {
                contactWrap.textContent = '—';
            }
            tdContact.appendChild(contactWrap);

            const tdProgram = el('td', '', sub.program || 'General Inquiry');

            const tdMsg = el('td');
            const msgBox = el('div', 'sub-msg-preview', sub.message || '—');
            msgBox.title = sub.message || '';
            tdMsg.appendChild(msgBox);

            const tdStatus = el('td');
            const select = el('select', `status-select status-${String(sub.status || 'New').toLowerCase()}`);
            select.setAttribute('aria-label', `Status for ${sub.name || 'student'}`);
            ['New', 'Contacted', 'Enrolled'].forEach((optVal) => {
                const opt = el('option', '', optVal);
                opt.value = optVal;
                if (sub.status === optVal) opt.selected = true;
                select.appendChild(opt);
            });
            select.addEventListener('change', async () => {
                try {
                    await app.analytics.updateSubmission(sub.id, { status: select.value });
                    await renderDashboard();
                    if (typeof app.showToast === 'function') {
                        app.showToast(`Updated ${sub.name || 'inquiry'} to ${select.value}.`, 'info');
                    }
                } catch (err) {
                    if (typeof app.showToast === 'function') {
                        app.showToast(err.message || 'Update failed.', 'error');
                    }
                }
            });
            tdStatus.appendChild(select);

            const tdActions = el('td');
            const actionsWrap = el('div', 'row-actions');

            const viewBtn = el('button', 'row-icon-btn');
            viewBtn.type = 'button';
            viewBtn.title = 'View details & follow-up notes';
            viewBtn.setAttribute('aria-label', `View ${sub.name || 'inquiry'}`);
            viewBtn.appendChild(el('i', 'fa-regular fa-eye'));
            viewBtn.addEventListener('click', () => openSubmissionModal(sub));

            const delBtn = el('button', 'row-icon-btn btn-del');
            delBtn.type = 'button';
            delBtn.title = 'Delete entry';
            delBtn.setAttribute('aria-label', `Delete ${sub.name || 'inquiry'}`);
            delBtn.appendChild(el('i', 'fa-regular fa-trash-can'));
            delBtn.addEventListener('click', async () => {
                try {
                    await app.analytics.deleteSubmission(sub.id);
                    await renderDashboard();
                    if (typeof app.showToast === 'function') {
                        app.showToast('Inquiry deleted.', 'info');
                    }
                } catch (err) {
                    if (typeof app.showToast === 'function') {
                        app.showToast(err.message || 'Delete failed.', 'error');
                    }
                }
            });

            actionsWrap.append(viewBtn, delBtn);
            tdActions.appendChild(actionsWrap);

            tr.append(tdDate, tdType, tdSender, tdContact, tdProgram, tdMsg, tdStatus, tdActions);
            tbody.appendChild(tr);
        });
    }

    /**
     * Escapes a cell for RFC-4180 CSV and mitigates formula injection.
     * @param {string} val
     * @returns {string}
     */
    function escapeCsvCell(val) {
        let str = String(val ?? '');
        if (/^[=+\-@]/.test(str)) {
            str = `'${str}`;
        }
        return `"${str.replace(/"/g, '""')}"`;
    }

    /**
     * Exports currently filtered inquiries as a CSV file.
     */
    function exportFilteredCsv() {
        const rows = getFilteredSubmissions(latestData.submissions || []);
        if (!rows.length) {
            if (typeof app.showToast === 'function') {
                app.showToast('No matching rows to export.', 'error');
            }
            return;
        }

        const headers = ['Date', 'Type', 'Name', 'Phone', 'Email', 'Program', 'Message', 'Status', 'Delivery', 'Notes'];
        const csvLines = [
            headers.map(escapeCsvCell).join(','),
            ...rows.map((r) => [
                r.createdAt,
                r.type,
                r.name,
                r.phone,
                r.email,
                r.program,
                r.message,
                r.status,
                r.delivery,
                r.notes || ''
            ].map(escapeCsvCell).join(','))
        ];

        const blob = new Blob([csvLines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `mit-campus-inquiries-${toDateKey(new Date())}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);

        if (typeof app.showToast === 'function') {
            app.showToast(`Exported ${rows.length} inquiries to CSV.`, 'info');
        }
    }

    /**
     * Switches the visible workspace sections according to sidebar selection.
     * @param {string} view
     */
    function switchView(view) {
        activeView = VIEW_TITLES[view] ? view : 'overview';
        const titleEl = document.getElementById('workspaceViewTitle');
        if (titleEl) titleEl.textContent = VIEW_TITLES[activeView];

        document.querySelectorAll('#sidebarNav .sidebar-link[data-view]').forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.view === activeView);
        });

        document.querySelectorAll('.admin-content > [data-section]').forEach((sec) => {
            const allowed = (sec.dataset.section || '').split(/\s+/);
            sec.classList.toggle('is-hidden', !allowed.includes(activeView));
        });
    }

    /**
     * Fetches and renders all real-time dashboard widgets.
     */
    async function renderDashboard() {
        if (!app.analytics) return;
        try {
            const data = await app.analytics.fetchData();
            latestData = data;
            const visits = data.visits || [];
            const submissions = data.submissions || [];

            updateLiveIndicator(data.mode || 'browser');
            renderKpis(data);
            renderTrafficChart(visits);
            renderDeviceChart(visits);
            renderProgressList(
                'programDemandList',
                groupCounts(submissions.filter((s) => s.type !== 'Newsletter'), 'program'),
                submissions.filter((s) => s.type !== 'Newsletter').length,
                'No program inquiries recorded yet.'
            );
            renderActivityFeed(submissions, visits);
            renderProgressList('topPagesList', groupCounts(visits, 'page'), visits.length);
            renderProgressList('referrersList', groupCounts(visits, 'referrer'), visits.length);
            renderProgressList('browsersList', groupCounts(visits, 'browser'), visits.length);
            renderSubmissionsTable(submissions);
        } catch (err) {
            if (err.message === 'UNAUTHORIZED') {
                setAuthView(false, 'server');
                return;
            }
            if (typeof app.showToast === 'function') {
                app.showToast(err.message || 'Unable to load analytics.', 'error');
            }
        }
    }

    /**
     * Toggles between staff sign-in and workspace console views and starts real-time SSE.
     * @param {boolean} isAuthed
     * @param {'server'|'browser'} [mode='browser']
     */
    async function setAuthView(isAuthed, mode = 'browser') {
        const loginSec = document.getElementById('adminLoginSection');
        const dashSec = document.getElementById('adminDashboardSection');
        if (!loginSec || !dashSec) return;

        if (unsubscribeRealtime) {
            unsubscribeRealtime();
            unsubscribeRealtime = null;
        }

        loginSec.classList.toggle('is-hidden', isAuthed);
        dashSec.classList.toggle('is-hidden', !isAuthed);
        if (isAuthed) {
            switchView(activeView);
            await renderDashboard();
            unsubscribeRealtime = app.analytics.subscribeRealtime(mode, () => {
                renderDashboard();
            });
        }
    }

    /**
     * Initializes Admin Console listeners and session check.
     */
    async function initAdminPortal() {
        if (typeof app.initInteractions === 'function') {
            app.initInteractions();
        }

        const dateLabel = document.getElementById('topbarDateLabel');
        if (dateLabel) {
            const todayStr = new Date().toLocaleDateString(undefined, {
                weekday: 'long',
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
            dateLabel.textContent = `${todayStr} • Mithila Institute of Technology`;
        }

        const loginForm = document.getElementById('adminLoginForm');
        const userInput = document.getElementById('adminUser');
        const passInput = document.getElementById('adminPass');
        const rememberCheck = document.getElementById('rememberSession');
        const loginFeedback = document.getElementById('adminLoginFeedback');
        const togglePassBtn = document.getElementById('togglePasswordBtn');
        const logoutBtn = document.getElementById('adminLogoutBtn');
        const sidebar = document.getElementById('adminSidebar');
        const sidebarBackdrop = document.getElementById('sidebarBackdrop');
        const sidebarToggle = document.getElementById('sidebarToggleBtn');
        const sidebarNav = document.getElementById('sidebarNav');
        const refreshBtn = document.getElementById('refreshDashBtn');
        const notifBell = document.getElementById('notifBellBtn');
        const notifDropdown = document.getElementById('notifDropdown');
        const rangePills = document.getElementById('trafficRangePills');
        const typePills = document.getElementById('subTypePills');
        const statusSelect = document.getElementById('subStatusFilter');
        const searchInput = document.getElementById('subSearchInput');
        const globalSearch = document.getElementById('globalSearchInput');
        const exportBtn = document.getElementById('exportCsvBtn');
        const closeSubModal = document.getElementById('closeSubModal');
        const saveNotesBtn = document.getElementById('saveNotesBtn');
        const openAddBtn = document.getElementById('openAddInquiryBtn');
        const manualForm = document.getElementById('manualInquiryForm');

        if (app.analytics) {
            const session = await app.analytics.checkSession();
            await setAuthView(session.authenticated, session.mode);
        }

        if (togglePassBtn && passInput) {
            togglePassBtn.addEventListener('click', () => {
                const isPassword = passInput.type === 'password';
                passInput.type = isPassword ? 'text' : 'password';
                togglePassBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
                const icon = togglePassBtn.querySelector('i');
                if (icon) icon.className = isPassword ? 'fa-regular fa-eye-slash' : 'fa-regular fa-eye';
            });
        }

        if (loginForm && userInput && passInput && loginFeedback) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                loginFeedback.textContent = '';
                try {
                    const result = await app.analytics.login(
                        userInput.value,
                        passInput.value,
                        Boolean(rememberCheck && rememberCheck.checked)
                    );
                    await setAuthView(true, result.mode);
                } catch (err) {
                    loginFeedback.textContent = err.message || 'Invalid administrator ID or password.';
                    loginFeedback.style.color = 'var(--theme-color2)';
                }
            });
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                await app.analytics.logout();
                await setAuthView(false);
                if (loginForm) loginForm.reset();
            });
        }

        const closeMobileSidebar = () => {
            sidebar?.classList.remove('open');
            sidebarBackdrop?.classList.remove('open');
        };

        if (sidebarToggle) {
            sidebarToggle.addEventListener('click', () => {
                sidebar?.classList.toggle('open');
                sidebarBackdrop?.classList.toggle('open');
            });
        }

        if (sidebarBackdrop) {
            sidebarBackdrop.addEventListener('click', closeMobileSidebar);
        }

        if (sidebarNav) {
            sidebarNav.addEventListener('click', (e) => {
                const btn = e.target.closest('.sidebar-link[data-view]');
                if (!btn) return;
                switchView(btn.dataset.view || 'overview');
                closeMobileSidebar();
            });
        }

        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                await renderDashboard();
                if (typeof app.showToast === 'function') {
                    app.showToast('Live statistics refreshed.', 'info');
                }
            });
        }

        if (notifBell && notifDropdown) {
            notifBell.addEventListener('click', (e) => {
                e.stopPropagation();
                const open = notifDropdown.classList.toggle('is-hidden');
                notifBell.setAttribute('aria-expanded', String(!open));
            });
            document.addEventListener('click', (e) => {
                if (!notifDropdown.contains(e.target) && e.target !== notifBell) {
                    notifDropdown.classList.add('is-hidden');
                    notifBell.setAttribute('aria-expanded', 'false');
                }
            });
        }

        if (rangePills) {
            rangePills.addEventListener('click', (e) => {
                const pill = e.target.closest('.filter-pill');
                if (!pill) return;
                trafficRange = pill.dataset.range || '14d';
                rangePills.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
                renderTrafficChart(latestData.visits || []);
            });
        }

        if (typePills) {
            typePills.addEventListener('click', (e) => {
                const pill = e.target.closest('.filter-pill');
                if (!pill) return;
                filterType = pill.dataset.type || 'all';
                typePills.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
                renderSubmissionsTable(latestData.submissions || []);
            });
        }

        if (statusSelect) {
            statusSelect.addEventListener('change', () => {
                filterStatus = statusSelect.value || 'all';
                renderSubmissionsTable(latestData.submissions || []);
            });
        }

        const syncSearch = (val) => {
            searchQuery = val;
            if (searchInput && searchInput.value !== val) searchInput.value = val;
            if (globalSearch && globalSearch.value !== val) globalSearch.value = val;
            renderSubmissionsTable(latestData.submissions || []);
        };

        if (searchInput) {
            searchInput.addEventListener('input', () => syncSearch(searchInput.value));
        }

        if (globalSearch) {
            globalSearch.addEventListener('input', () => syncSearch(globalSearch.value));
            globalSearch.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && activeView !== 'inquiries') {
                    switchView('inquiries');
                }
            });
        }

        if (exportBtn) {
            exportBtn.addEventListener('click', exportFilteredCsv);
        }

        if (closeSubModal) {
            closeSubModal.addEventListener('click', () => {
                if (typeof app.toggleModal === 'function') {
                    app.toggleModal('submissionDetailModal', false);
                }
            });
        }

        if (saveNotesBtn) {
            saveNotesBtn.addEventListener('click', async () => {
                if (!activeSubmissionId) return;
                const notesInput = document.getElementById('sdNotesInput');
                const sdStatus = document.getElementById('sdStatusSelect');
                try {
                    await app.analytics.updateSubmission(activeSubmissionId, {
                        status: sdStatus ? sdStatus.value : undefined,
                        notes: notesInput ? notesInput.value : ''
                    });
                    await renderDashboard();
                    if (typeof app.toggleModal === 'function') {
                        app.toggleModal('submissionDetailModal', false);
                    }
                    if (typeof app.showToast === 'function') {
                        app.showToast('Follow-up notes & status saved.', 'info');
                    }
                } catch (err) {
                    if (typeof app.showToast === 'function') {
                        app.showToast(err.message || 'Unable to save notes.', 'error');
                    }
                }
            });
        }

        if (openAddBtn) {
            openAddBtn.addEventListener('click', () => {
                if (typeof app.toggleModal === 'function') {
                    app.toggleModal('addInquiryModal', true);
                }
            });
        }

        if (manualForm) {
            manualForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const name = document.getElementById('manName')?.value.trim() || '';
                const phone = document.getElementById('manPhone')?.value.trim() || '';
                const email = document.getElementById('manEmail')?.value.trim() || '';
                const program = document.getElementById('manProgram')?.value || '';
                const message = document.getElementById('manMessage')?.value.trim() || '';
                if (!name || !phone || !program || !message) return;

                await app.recordAnalyticsSubmission({
                    type: 'Contact',
                    name,
                    phone,
                    email,
                    program,
                    message,
                    delivery: 'Front Desk Log'
                });
                manualForm.reset();
                if (typeof app.toggleModal === 'function') {
                    app.toggleModal('addInquiryModal', false);
                }
                await renderDashboard();
                if (typeof app.showToast === 'function') {
                    app.showToast(`Recorded inquiry from ${name}.`, 'info');
                }
            });
        }
    }

    document.addEventListener('DOMContentLoaded', initAdminPortal);
})(window.MITApp = window.MITApp || {});
