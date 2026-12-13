/**
 * UI Interactions Module
 * Handles toast notifications, modal helpers, stat counters, instructor popovers,
 * scroll-reveal animations, 3D tilt cards, photo lightbox, program explorer, and notices.
 */
(function (app) {
    'use strict';

    const PROGRAMS_DATA = [
        {
            category: 'school',
            badge: 'School Level',
            title: 'MIT English Boarding School (P.G. – Grade 10)',
            desc: 'Value-based, disciplined, and technology-supported schooling from Play Group to SEE.',
            streamValue: 'School (PG - Grade 10)'
        },
        {
            category: 'plus2',
            badge: '+2 NEB',
            title: '+2 Science (Physical & Biological)',
            desc: 'Dedicated Physics, Chemistry, Biology & Computer labs for medical/engineering prep.',
            streamValue: '+2 Science'
        },
        {
            category: 'plus2',
            badge: '+2 NEB',
            title: '+2 Management & Commerce',
            desc: 'Practical accounting, business studies, economics, and computer applications.',
            streamValue: '+2 Management'
        },
        {
            category: 'plus2',
            badge: '+2 NEB',
            title: '+2 Law & Humanities',
            desc: 'Foundational legal studies, constitutional frameworks, sociology, and humanities.',
            streamValue: '+2 Law / Humanities'
        },
        {
            category: 'university',
            badge: 'Undergraduate',
            title: 'Bachelor of Business Studies (BBS)',
            desc: '4-year management program focused on finance, accounting, and entrepreneurship.',
            streamValue: 'BBS / BA / MBS'
        },
        {
            category: 'university',
            badge: 'Undergraduate',
            title: 'Bachelor of Arts (BA) & Law',
            desc: 'Majors in sociology, political science, economics, and legal studies.',
            streamValue: 'BBS / BA / MBS'
        },
        {
            category: 'university',
            badge: 'Postgraduate',
            title: 'Master of Business Studies (MBS)',
            desc: 'Advanced specializations in Technology & Business Management.',
            streamValue: 'BBS / BA / MBS'
        }
    ];

    const NOTICES_DATA = [
        {
            tag: 'Admission Notice • Active',
            title: 'Admissions Open for +2 Science, Management, Law & BBS',
            body: '50% scholarship available for the first 10 early applicants. Apply online or visit Bishara Chowk-4 campus.'
        },
        {
            tag: 'Academic Schedule',
            title: 'Practical Science & Computer Lab Workshops',
            body: 'Weekly hands-on sessions in Biology, Chemistry, Physics, and IT labs for +2 and school batches.'
        },
        {
            tag: 'Campus Life',
            title: 'Annual Sports, Quiz & Cultural Week 2026',
            body: 'Inter-house cricket, athletics, debate, and cultural showcases hosted at MIT Campus Janakpurdham.'
        },
        {
            tag: 'Career Counseling',
            title: 'Online Academic & Career Guidance Desk',
            body: 'Free one-on-one counseling for SEE graduates choosing between Science, Management, and Law streams.'
        }
    ];

    const PROGRAM_DETAILS = {
        law: {
            badge: 'LEGAL STUDIES',
            title: 'Bachelor in Law & +2 Law',
            desc: 'Comprehensive legal education covering constitutional, civil, criminal, and international law with case-study workshops.',
            meta: [
                { label: 'Level', value: '+2 & Bachelor' },
                { label: 'Focus', value: 'Constitutional & Civil Law' },
                { label: 'Campus', value: 'MIT Janakpurdham' }
            ],
            highlights: [
                'Constitutional, Civil & Criminal Law foundations',
                'Legal drafting, moot court & advocacy practice',
                'Guidance for LLB and judicial career pathways'
            ],
            streamValue: '+2 Law / Humanities'
        },
        ba: {
            badge: 'HUMANITIES & SOCIAL SCIENCES',
            title: 'Bachelor of Arts (BA)',
            desc: 'Flexible undergraduate arts majors designed for civil service, social research, journalism, and higher education.',
            meta: [
                { label: 'Level', value: 'Undergraduate' },
                { label: 'Majors', value: 'Sociology, Pol. Sci, Econ' },
                { label: 'Medium', value: 'English / Nepali' }
            ],
            highlights: [
                'Sociology, Political Science, Economics & English',
                'Lok Sewa & public administration preparation support',
                'Interactive seminars and research assignments'
            ],
            streamValue: 'BBS / BA / MBS'
        },
        mbs: {
            badge: 'POSTGRADUATE MANAGEMENT',
            title: 'Master of Business Studies (MBS)',
            desc: 'Advanced postgraduate business program specializing in Technology, Finance, and Strategic Business Management.',
            meta: [
                { label: 'Level', value: 'Postgraduate' },
                { label: 'Duration', value: '2 Years (4 Semesters)' },
                { label: 'Focus', value: 'Tech & Business Mgmt' }
            ],
            highlights: [
                'Strategic Management, Corporate Finance & Analytics',
                'Thesis & industry-oriented project mentoring',
                'Flexible scheduling for working professionals'
            ],
            streamValue: 'BBS / BA / MBS'
        },
        bbs: {
            badge: 'UNDERGRADUATE MANAGEMENT',
            title: 'Bachelor of Business Studies (BBS)',
            desc: '4-year management degree focused on modern business models, corporate accounting, banking, and entrepreneurship.',
            meta: [
                { label: 'Level', value: '4-Year Bachelor' },
                { label: 'Affiliation', value: 'University Affiliated' },
                { label: 'Focus', value: 'Accounting & Finance' }
            ],
            highlights: [
                'Financial Accounting, Taxation & Corporate Finance',
                'Marketing, Business Law & Entrepreneurship',
                'Career counseling & internship readiness'
            ],
            streamValue: 'BBS / BA / MBS'
        },
        plus2: {
            badge: 'NEB HIGHER SECONDARY',
            title: '+2 Science & Management',
            desc: 'NEB-affiliated Grade 11–12 streams featuring well-equipped Physics, Chemistry, Biology, Computer, and Commerce facilities.',
            meta: [
                { label: 'Affiliation', value: 'NEB Nepal' },
                { label: 'Streams', value: 'Science & Management' },
                { label: 'Scholarship', value: 'Up to 50% Merit/Early' }
            ],
            highlights: [
                'Dedicated Physics, Chemistry, Biology & IT Labs',
                'Medical, Engineering & CA foundation mentoring',
                'Regular board-pattern assessments & counseling'
            ],
            streamValue: '+2 Science'
        }
    };

    const INSTRUCTORS_DATA = [
        { name: 'Ashok Sah', role: 'Instructor', courses: '7 Courses', students: '100+', img: 'assets/images/campus/instructor-ashok.jpg' },
        { name: 'Manoj Sah', role: 'Principal', courses: '3 Courses', students: 'Students 500+', img: 'assets/images/campus/instructor-manoj.jpg' },
        { name: 'Baidhnath Yadav', role: 'Instructor', courses: '8 Courses', students: 'Students 90+', img: 'assets/images/campus/instructor-baidhnath.jpg' },
        { name: 'Sanjeev Yadav', role: 'Instructor', courses: '4 Courses', students: 'Students 70+', img: 'assets/images/campus/instructor-sanjeev.jpg' },
        { name: 'Pandav Kumar Sah', role: 'Instructor', courses: '5 Courses', students: 'Students 100+', img: 'assets/images/campus/team-pandav.jpg' },
        { name: 'Binod Sah', role: 'Instructor', courses: '4 Courses', students: 'Students 100+', img: 'assets/images/campus/team-binod.jpg' },
        { name: 'Promod Kumar Sah', role: 'Instructor', courses: '3 Courses', students: 'Students 100+', img: 'assets/images/campus/team-pramod.jpg' },
        { name: 'Narayan Sah', role: 'Instructor', courses: '2 Courses', students: 'Students 100+', img: 'assets/images/campus/team-narayan.jpg' },
        { name: 'Ratnesh Lal Karna', role: 'Instructor', courses: '5 Courses', students: 'Students 100+', img: 'assets/images/campus/team-ratnesh.jpg' }
    ];

    /**
     * Displays a transient toast notification in the bottom-left corner.
     * @param {string} message
     * @param {'info'|'error'} [variant='info']
     */
    app.showToast = function (message, variant = 'info') {
        const container = document.getElementById('toastContainer');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast-item${variant === 'error' ? ' is-error' : ''}`;

        const icon = document.createElement('i');
        icon.className = variant === 'error'
            ? 'fa-solid fa-circle-exclamation'
            : 'fa-solid fa-circle-check';

        const text = document.createElement('span');
        text.textContent = message;

        toast.append(icon, text);
        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(8px)';
            setTimeout(() => toast.remove(), 250);
        }, 2500);
    };

    const modalFocusTriggers = new Map();

    /**
     * Opens or closes any modal by element ID while managing ARIA focus cleanly.
     * @param {string} modalId
     * @param {boolean} isOpen
     */
    app.toggleModal = function (modalId, isOpen) {
        const modal = document.getElementById(modalId);
        if (!modal) return;

        if (isOpen) {
            if (document.activeElement instanceof HTMLElement) {
                modalFocusTriggers.set(modalId, document.activeElement);
            }
            modal.classList.add('open');
            modal.setAttribute('aria-hidden', 'false');
            const closeBtn = modal.querySelector('.modal-close');
            if (closeBtn instanceof HTMLElement) {
                setTimeout(() => closeBtn.focus(), 50);
            }
            return;
        }

        if (modal.contains(document.activeElement) && document.activeElement instanceof HTMLElement) {
            document.activeElement.blur();
            const trigger = modalFocusTriggers.get(modalId);
            if (trigger && trigger.isConnected) {
                trigger.focus();
            }
        }
        modal.classList.remove('open');
        modal.setAttribute('aria-hidden', 'true');
    };

    /**
     * Wires close buttons, backdrop clicks, and Escape key for all modals.
     */
    function initSharedModalClosers() {
        document.querySelectorAll('[data-close-modal]').forEach((btn) => {
            btn.addEventListener('click', () => app.toggleModal(btn.dataset.closeModal, false));
        });

        document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
            backdrop.addEventListener('click', (e) => {
                if (e.target === backdrop) app.toggleModal(backdrop.id, false);
            });
        });

        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            document.querySelectorAll('.modal-backdrop.open').forEach((m) => app.toggleModal(m.id, false));
        });
    }

    /**
     * Animates numeric counters when the stats bar enters the viewport.
     */
    function initStatCounters() {
        const counters = document.querySelectorAll('.stats-bar .counter');
        if (!counters.length || !('IntersectionObserver' in window)) return;

        const animateCounter = (el) => {
            const target = parseFloat(el.dataset.target || '0');
            const suffix = el.dataset.suffix || '';
            const decimals = String(el.dataset.target || '').includes('.') ? 1 : 0;
            const durationMs = 1200;
            const start = performance.now();

            const step = (now) => {
                const progress = Math.min((now - start) / durationMs, 1);
                const eased = 1 - Math.pow(1 - progress, 3);
                el.textContent = `${(target * eased).toFixed(decimals)}${suffix}`;
                if (progress < 1) requestAnimationFrame(step);
            };

            requestAnimationFrame(step);
        };

        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                animateCounter(entry.target);
                obs.unobserve(entry.target);
            });
        }, { threshold: 0.45 });

        counters.forEach((counter) => observer.observe(counter));
    }

    /**
     * Closes all open instructor social popovers.
     */
    function closeAllInstructorPopovers() {
        document.querySelectorAll('.instructor-plus.is-open').forEach((btn) => {
            btn.classList.remove('is-open');
            btn.setAttribute('aria-expanded', 'false');
        });
        document.querySelectorAll('.instructor-social-popover.is-open').forEach((pop) => {
            pop.classList.remove('is-open');
        });
    }

    /**
     * Creates a DOM element safely using textContent instead of HTML interpolation.
     * @param {string} tag
     * @param {string} [className]
     * @param {string} [text]
     * @returns {HTMLElement}
     */
    function createEl(tag, className = '', text = '') {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text) node.textContent = text;
        return node;
    }

    /**
     * Creates a social anchor element with noopener noreferrer hardening.
     * @param {string} href
     * @param {string} iconClass
     * @param {string} label
     * @param {boolean} [external=false]
     * @returns {HTMLAnchorElement}
     */
    function createSocialLink(href, iconClass, label, external = false) {
        const link = createEl('a');
        link.href = href;
        link.setAttribute('aria-label', label);
        if (external) {
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
        link.appendChild(createEl('i', iconClass));
        return link;
    }

    /**
     * Attaches a social links popover to a single instructor '+' button.
     * @param {HTMLElement} btn
     */
    function attachPopoverToButton(btn) {
        const thumb = btn.closest('.instructor-thumb');
        const card = btn.closest('.instructor-card');
        const name = card?.querySelector('h3')?.textContent.trim() || 'Instructor';
        if (!thumb || thumb.querySelector('.instructor-social-popover')) return;

        const contactHref = document.getElementById('contact') ? '#contact' : 'index.html#contact';
        const wrap = createEl('div', 'instructor-social-wrap');
        const popover = createEl('div', 'instructor-social-popover');

        popover.append(
            createSocialLink(
                'https://www.facebook.com/MithilaInstituteofTechnology',
                'fa-brands fa-facebook-f',
                `${name} on Facebook`,
                true
            ),
            createSocialLink(
                `mailto:mitcampus.jnk@gmail.com?subject=${encodeURIComponent(`Inquiry for ${name}`)}`,
                'fa-regular fa-envelope',
                `Email ${name}`
            ),
            createSocialLink(contactHref, 'fa-solid fa-phone', `Contact ${name}`)
        );

        btn.replaceWith(wrap);
        wrap.append(btn, popover);

        btn.setAttribute('aria-expanded', 'false');
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const willOpen = !btn.classList.contains('is-open');
            closeAllInstructorPopovers();
            if (willOpen) {
                btn.classList.add('is-open');
                btn.setAttribute('aria-expanded', 'true');
                popover.classList.add('is-open');
            }
        });
    }

    /**
     * Attaches interactive social link popovers to all static instructor '+' buttons.
     */
    function initInstructorSocials() {
        const plusButtons = document.querySelectorAll('.instructor-plus');
        if (!plusButtons.length) return;
        plusButtons.forEach(attachPopoverToButton);
        document.addEventListener('click', closeAllInstructorPopovers);
    }

    /**
     * Binds horizontal touch swipe callbacks to an element.
     * @param {HTMLElement} el
     * @param {Function} onSwipeLeft
     * @param {Function} onSwipeRight
     */
    function bindTouchSwipe(el, onSwipeLeft, onSwipeRight) {
        if (!el) return;
        let startX = 0;
        el.addEventListener('touchstart', (e) => {
            startX = e.changedTouches[0].screenX;
        }, { passive: true });
        el.addEventListener('touchend', (e) => {
            const deltaX = e.changedTouches[0].screenX - startX;
            if (Math.abs(deltaX) > 45) {
                if (deltaX < 0) onSwipeLeft();
                else onSwipeRight();
            }
        }, { passive: true });
    }

    /**
     * Dynamically rotates all 9 MIT instructors in the homepage 2x2 grid every 2.5s,
     * with manual prev/next/dot navigation.
     */
    function initDynamicInstructors() {
        const grid = document.getElementById('instructorsGrid');
        const prevBtn = document.getElementById('instPrev');
        const nextBtn = document.getElementById('instNext');
        const dotsWrap = document.getElementById('instDots');
        const statusEl = document.getElementById('instPageStatus');
        if (!grid || !INSTRUCTORS_DATA.length) return;

        const pages = [
            { indices: [0, 1, 2, 3], label: '1–4 of 9' },
            { indices: [4, 5, 6, 7], label: '5–8 of 9' },
            { indices: [8, 0, 1, 2], label: '9 & Featured' }
        ];

        let currentPage = 0;
        let timer = null;

        const renderPage = (pageIndex, animate = true) => {
            currentPage = (pageIndex + pages.length) % pages.length;
            const watermark = grid.querySelector('.instructor-watermark');
            grid.querySelectorAll('.instructor-card').forEach((card) => card.remove());

            pages[currentPage].indices.forEach((idx) => {
                const inst = INSTRUCTORS_DATA[idx];
                const card = createEl('article', animate ? 'instructor-card is-entering' : 'instructor-card');

                const thumb = createEl('div', 'instructor-thumb');
                const img = createEl('img', 'instructor-photo');
                img.src = inst.img;
                img.alt = inst.name;

                const plusBtn = createEl('button', 'instructor-plus');
                plusBtn.type = 'button';
                plusBtn.setAttribute('aria-label', `${inst.name} social links`);
                plusBtn.appendChild(createEl('i', 'fa-solid fa-plus'));
                thumb.append(img, plusBtn);

                const body = createEl('div', 'instructor-body');
                body.append(
                    createEl('h3', '', inst.name),
                    createEl('span', 'instructor-role', inst.role)
                );

                const meta = createEl('div', 'instructor-meta');
                const coursesSpan = createEl('span');
                coursesSpan.append(createEl('i', 'fa-regular fa-file-lines'), document.createTextNode(` ${inst.courses}`));
                const studentsSpan = createEl('span');
                studentsSpan.append(createEl('i', 'fa-solid fa-users'), document.createTextNode(` ${inst.students}`));
                meta.append(coursesSpan, studentsSpan);

                body.appendChild(meta);
                card.append(thumb, body);
                grid.appendChild(card);
                attachPopoverToButton(plusBtn);
            });

            if (watermark && grid.firstElementChild !== watermark) {
                grid.prepend(watermark);
            }

            if (dotsWrap) {
                dotsWrap.querySelectorAll('button').forEach((dot, i) => {
                    dot.classList.toggle('active', i === currentPage);
                });
            }
            if (statusEl) statusEl.textContent = pages[currentPage].label;
        };

        const restartAutoplay = () => {
            clearInterval(timer);
            timer = setInterval(() => {
                renderPage(currentPage + 1, true);
            }, 2500);
        };

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                renderPage(currentPage - 1, true);
                restartAutoplay();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                renderPage(currentPage + 1, true);
                restartAutoplay();
            });
        }

        if (dotsWrap) {
            dotsWrap.addEventListener('click', (e) => {
                const dot = e.target.closest('button[data-page]');
                if (!dot) return;
                renderPage(Number(dot.dataset.page), true);
                restartAutoplay();
            });
        }

        bindTouchSwipe(
            grid,
            () => { renderPage(currentPage + 1, true); restartAutoplay(); },
            () => { renderPage(currentPage - 1, true); restartAutoplay(); }
        );

        renderPage(0, false);
        restartAutoplay();
    }

    /**
     * Adds subtle 3D pointer tilt on collage cards (matching live site's tilt effect).
     */
    function initTiltCards() {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        document.querySelectorAll('.tilt-card').forEach((card) => {
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = (e.clientX - rect.left) / rect.width - 0.5;
                const y = (e.clientY - rect.top) / rect.height - 0.5;
                card.style.transform = `perspective(800px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) scale(1.02)`;
            });
            card.addEventListener('mouseleave', () => {
                card.style.transform = '';
            });
        });
    }

    /**
     * Initializes the interactive Photo Lightbox for Gallery & About collage images.
     */
    function initLightbox() {
        const items = Array.from(document.querySelectorAll('.gallery-photo-wrap, .tilt-card'));
        const lbImg = document.getElementById('lightboxImg');
        const lbCaption = document.getElementById('lightboxCaption');
        const prevBtn = document.getElementById('lbPrev');
        const nextBtn = document.getElementById('lbNext');
        if (!items.length || !lbImg || !lbCaption) return;

        const photos = items.map((el) => {
            const img = el.querySelector('img');
            const title = el.querySelector('.gallery-caption h4')?.textContent || img?.alt || 'MIT Campus';
            const sub = el.querySelector('.gallery-caption p')?.textContent || '';
            return {
                src: img?.getAttribute('src') || '',
                alt: img?.getAttribute('alt') || title,
                caption: sub ? `${title} — ${sub}` : title
            };
        }).filter((item) => item.src);

        let activeIndex = 0;

        const showPhoto = (idx) => {
            if (!photos.length) return;
            activeIndex = (idx + photos.length) % photos.length;
            lbImg.src = photos[activeIndex].src;
            lbImg.alt = photos[activeIndex].alt;
            lbCaption.textContent = photos[activeIndex].caption;
        };

        items.forEach((el, idx) => {
            el.addEventListener('click', () => {
                showPhoto(idx);
                app.toggleModal('lightboxModal', true);
            });
        });

        if (prevBtn) prevBtn.addEventListener('click', () => showPhoto(activeIndex - 1));
        if (nextBtn) nextBtn.addEventListener('click', () => showPhoto(activeIndex + 1));

        bindTouchSwipe(
            document.querySelector('#lightboxModal .lightbox-frame'),
            () => showPhoto(activeIndex + 1),
            () => showPhoto(activeIndex - 1)
        );

        document.addEventListener('keydown', (e) => {
            const modal = document.getElementById('lightboxModal');
            if (!modal || !modal.classList.contains('open')) return;
            if (e.key === 'ArrowLeft') showPhoto(activeIndex - 1);
            if (e.key === 'ArrowRight') showPhoto(activeIndex + 1);
        });
    }

    /**
     * Initializes the filterable & searchable All Programs Explorer modal.
     */
    function initProgramExplorer() {
        const openBtn = document.getElementById('openProgramsModal');
        const grid = document.getElementById('programExplorerGrid');
        const pillsWrap = document.getElementById('programFilterPills');
        const searchInput = document.getElementById('programSearchInput');
        if (!openBtn || !grid || !pillsWrap || !searchInput) return;

        let activeFilter = 'all';

        const renderPrograms = () => {
            const query = searchInput.value.trim().toLowerCase();
            const filtered = PROGRAMS_DATA.filter((item) => {
                const matchesCat = activeFilter === 'all' || item.category === activeFilter;
                const matchesText = !query
                    || item.title.toLowerCase().includes(query)
                    || item.desc.toLowerCase().includes(query)
                    || item.badge.toLowerCase().includes(query);
                return matchesCat && matchesText;
            });

            grid.textContent = '';
            if (!filtered.length) {
                grid.appendChild(createEl('p', 'section-text', 'No matching programs found. Try a different keyword.'));
                return;
            }

            filtered.forEach((item) => {
                const card = createEl('article', 'explorer-card');
                const top = createEl('div', 'explorer-card-top');
                top.appendChild(createEl('span', 'explorer-tag', item.badge));

                const applyBtn = createEl('button', 'th-btn th-btn-sm explorer-apply-btn');
                applyBtn.type = 'button';
                applyBtn.append(
                    createEl('span', '', 'Apply Now'),
                    createEl('i', 'fa-solid fa-arrow-right')
                );
                applyBtn.addEventListener('click', () => {
                    app.toggleModal('programsModal', false);
                    if (typeof app.openAdmissionWithProgram === 'function') {
                        app.openAdmissionWithProgram(item.streamValue);
                    }
                });

                card.append(
                    top,
                    createEl('h3', '', item.title),
                    createEl('p', '', item.desc),
                    applyBtn
                );
                grid.appendChild(card);
            });
        };

        openBtn.addEventListener('click', () => {
            renderPrograms();
            app.toggleModal('programsModal', true);
        });

        pillsWrap.addEventListener('click', (e) => {
            const pill = e.target.closest('.filter-pill');
            if (!pill) return;
            activeFilter = pill.dataset.filter || 'all';
            pillsWrap.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
            renderPrograms();
        });

        searchInput.addEventListener('input', renderPrograms);
    }

    /**
     * Initializes the Campus Notice Board modal triggered by "VIEW ALL POSTS".
     */
    function initNoticeBoard() {
        const openBtn = document.getElementById('openNoticeModal');
        const listEl = document.getElementById('noticeBoardList');
        if (!openBtn || !listEl) return;

        openBtn.addEventListener('click', () => {
            listEl.textContent = '';
            NOTICES_DATA.forEach((notice) => {
                const article = createEl('article', 'notice-item');
                article.append(
                    createEl('div', 'notice-item-meta', notice.tag),
                    createEl('h3', '', notice.title),
                    createEl('p', '', notice.body)
                );
                listEl.appendChild(article);
            });
            app.toggleModal('noticeModal', true);
        });
    }

    /**
     * Opens the Program Detail modal with full curriculum & admission bridge.
     */
    function initProgramDetails() {
        const modal = document.getElementById('programDetailModal');
        const badgeEl = document.getElementById('pdBadge');
        const titleEl = document.getElementById('pdTitle');
        const descEl = document.getElementById('pdDesc');
        const metaEl = document.getElementById('pdMeta');
        const listEl = document.getElementById('pdHighlights');
        const applyBtn = document.getElementById('pdApplyBtn');
        if (!modal || !badgeEl || !titleEl || !descEl || !metaEl || !listEl || !applyBtn) return;

        let activeStream = '';

        const openDetail = (key) => {
            const info = PROGRAM_DETAILS[key];
            if (!info) return;
            activeStream = info.streamValue;
            badgeEl.textContent = info.badge;
            titleEl.textContent = info.title;
            descEl.textContent = info.desc;

            metaEl.textContent = '';
            info.meta.forEach((m) => {
                const box = createEl('div', 'pd-meta-item');
                box.append(createEl('span', '', m.label), createEl('strong', '', m.value));
                metaEl.appendChild(box);
            });

            listEl.textContent = '';
            info.highlights.forEach((h) => {
                const li = createEl('li');
                li.append(createEl('i', 'fa-solid fa-circle-check'), document.createTextNode(` ${h}`));
                listEl.appendChild(li);
            });

            app.toggleModal('programDetailModal', true);
        };

        document.querySelectorAll('#programsTrack .program-card').forEach((card) => {
            card.addEventListener('click', (e) => {
                if (e.target.closest('.open-program-detail-btn')) return;
                openDetail(card.dataset.programKey || '');
            });
        });

        document.querySelectorAll('.open-program-detail-btn').forEach((btn) => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                openDetail(btn.dataset.programKey || '');
            });
        });

        applyBtn.addEventListener('click', () => {
            app.toggleModal('programDetailModal', false);
            if (typeof app.openAdmissionWithProgram === 'function') {
                app.openAdmissionWithProgram(activeStream);
            }
        });
    }

    /**
     * Filters gallery cards on gallery.html by category pill.
     */
    function initGalleryFilter() {
        const pillsWrap = document.getElementById('galleryFilterPills');
        const grid = document.getElementById('galleryPageGrid');
        if (!pillsWrap || !grid) return;

        pillsWrap.addEventListener('click', (e) => {
            const pill = e.target.closest('.filter-pill');
            if (!pill) return;
            const cat = pill.dataset.cat || 'all';
            pillsWrap.querySelectorAll('.filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
            grid.querySelectorAll('.gallery-page-card').forEach((card) => {
                const match = cat === 'all' || card.dataset.cat === cat;
                card.classList.toggle('is-hidden', !match);
            });
        });
    }

    /**
     * Reveals cards smoothly on scroll via IntersectionObserver.
     */
    function initScrollReveal() {
        const targets = document.querySelectorAll(
            '.program-card, .why-feature-card, .instructor-card, .promo-card, .news-card, .contact-mini-card, .contact-map-card, .gallery-page-card'
        );
        if (!targets.length || !('IntersectionObserver' in window)) return;

        const observer = new IntersectionObserver((entries, obs) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                entry.target.classList.add('is-revealed');
                obs.unobserve(entry.target);
            });
        }, { threshold: 0.12 });

        targets.forEach((el) => {
            el.classList.add('reveal-target');
            observer.observe(el);
        });
    }

    /**
     * Initializes all enhanced page interactions.
     */
    app.initInteractions = function () {
        initSharedModalClosers();
        initStatCounters();
        initInstructorSocials();
        initDynamicInstructors();
        initTiltCards();
        initLightbox();
        initProgramExplorer();
        initProgramDetails();
        initNoticeBoard();
        initGalleryFilter();
        initScrollReveal();
    };
})(window.MITApp = window.MITApp || {});
