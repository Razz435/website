/**
 * Navigation, Sticky Header, Scroll Spy & Scroll-to-Top Progress Module
 */
(function (app) {
    'use strict';

    /**
     * Initializes sticky navbar behavior, scroll-top progress ring,
     * scroll spy active states, and responsive mobile navigation toggles.
     */
    app.initNavigation = function () {
        const stickyNav = document.getElementById('stickyNav');
        const scrollTopBtn = document.getElementById('scrollTopBtn');
        const headerTop = document.querySelector('.header-top');
        const hamburger = document.getElementById('hamburger');
        const mainNav = document.querySelector('.main-nav');
        const dropdownToggles = document.querySelectorAll('.has-dropdown > .dropdown-toggle');
        const navLinks = document.querySelectorAll('.main-nav .nav-link[href^="#"]');
        const trackedSections = Array.from(document.querySelectorAll('main section[id]'));

        const updateScrollSpy = () => {
            const offset = window.scrollY + 180;
            let activeId = 'home';

            trackedSections.forEach((section) => {
                if (offset >= section.offsetTop) {
                    activeId = section.id;
                }
            });

            navLinks.forEach((link) => {
                const target = link.getAttribute('href').slice(1);
                const matchesDirect = target === activeId;
                const matchesPages = target === 'about' && ['about', 'why-choose-us', 'gallery'].includes(activeId);
                const matchesBlog = target === 'blog' && ['blog', 'testimonials'].includes(activeId);
                link.classList.toggle('active', matchesDirect || matchesPages || matchesBlog);
            });
        };

        const handleScroll = () => {
            const threshold = headerTop ? headerTop.offsetHeight : 45;
            if (stickyNav) {
                stickyNav.classList.toggle('is-sticky', window.scrollY > threshold);
            }

            if (scrollTopBtn) {
                const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
                const pct = Math.min(Math.round((window.scrollY / maxScroll) * 100), 100);
                scrollTopBtn.style.setProperty('--scroll-progress', `${pct}%`);
                scrollTopBtn.classList.toggle('visible', window.scrollY > 360);
            }

            updateScrollSpy();
        };

        window.addEventListener('scroll', handleScroll, { passive: true });
        handleScroll();

        if (hamburger && mainNav) {
            hamburger.addEventListener('click', () => {
                const isOpen = mainNav.classList.toggle('open');
                hamburger.setAttribute('aria-expanded', String(isOpen));
            });

            const navList = mainNav.querySelector('.nav-list');
            const desktopCta = document.querySelector('.nav-actions .open-admission-btn');
            if (navList && desktopCta && !navList.querySelector('.mobile-nav-cta-item')) {
                const li = document.createElement('li');
                li.className = 'mobile-nav-cta-item';
                const mobileCta = desktopCta.cloneNode(true);
                mobileCta.addEventListener('click', () => {
                    mainNav.classList.remove('open');
                    hamburger.setAttribute('aria-expanded', 'false');
                });
                li.appendChild(mobileCta);
                navList.appendChild(li);
            }
        }

        dropdownToggles.forEach((toggle) => {
            toggle.addEventListener('click', (e) => {
                if (window.innerWidth <= 900) {
                    e.preventDefault();
                    toggle.parentElement.classList.toggle('open');
                }
            });
        });

        document.querySelectorAll('.main-nav a:not(.dropdown-toggle)').forEach((link) => {
            link.addEventListener('click', () => {
                if (mainNav && mainNav.classList.contains('open')) {
                    mainNav.classList.remove('open');
                    if (hamburger) hamburger.setAttribute('aria-expanded', 'false');
                }
            });
        });

        const mapCard = document.getElementById('campusMapCard');
        document.querySelectorAll('a[href="#contact"]').forEach((contactLink) => {
            contactLink.addEventListener('click', () => {
                if (!mapCard) return;
                mapCard.classList.add('is-highlighted');
                setTimeout(() => mapCard.classList.remove('is-highlighted'), 2200);
            });
        });
    };
})(window.MITApp = window.MITApp || {});
