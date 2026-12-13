/**
 * Sliders & Carousels Module
 * Provides fade-slider (with touch swipe & hover pause) and track-carousel controllers.
 */
(function (app) {
    'use strict';

    /**
     * Initializes a fade-based slide switcher with autoplay, hover pause,
     * touch swipe support, arrows, and dot indicators.
     * @param {Object} config
     */
    function initFadeSlider(config) {
        const container = document.querySelector(config.containerSelector);
        const slides = document.querySelectorAll(config.slideSelector);
        const bgImages = config.bgSelector ? document.querySelectorAll(config.bgSelector) : [];
        const dots = document.querySelectorAll(config.dotSelector);
        const prevBtn = document.getElementById(config.prevId);
        const nextBtn = document.getElementById(config.nextId);
        if (!slides.length) return;

        let currentIndex = 0;
        let timer = null;
        let touchStartX = 0;

        const showSlide = (index) => {
            currentIndex = (index + slides.length) % slides.length;
            slides.forEach((slide, i) => slide.classList.toggle('active', i === currentIndex));
            bgImages.forEach((bg, i) => bg.classList.toggle('active', i === currentIndex));
            dots.forEach((dot, i) => dot.classList.toggle('active', i === currentIndex));
        };

        const restartAutoplay = () => {
            if (!config.autoplayMs) return;
            clearInterval(timer);
            timer = setInterval(() => showSlide(currentIndex + 1), config.autoplayMs);
        };

        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                showSlide(currentIndex - 1);
                restartAutoplay();
            });
        }

        if (nextBtn) {
            nextBtn.addEventListener('click', () => {
                showSlide(currentIndex + 1);
                restartAutoplay();
            });
        }

        dots.forEach((dot) => {
            dot.addEventListener('click', () => {
                showSlide(Number(dot.dataset[config.dotDataAttr]));
                restartAutoplay();
            });
        });

        if (container) {
            container.addEventListener('touchstart', (e) => {
                touchStartX = e.changedTouches[0].screenX;
            }, { passive: true });

            container.addEventListener('touchend', (e) => {
                const deltaX = e.changedTouches[0].screenX - touchStartX;
                if (Math.abs(deltaX) > 45) {
                    showSlide(deltaX < 0 ? currentIndex + 1 : currentIndex - 1);
                    restartAutoplay();
                }
            }, { passive: true });
        }

        restartAutoplay();
    }

    /**
     * Initializes a responsive horizontal multi-card carousel with optional autoplay.
     * @param {string} trackId
     * @param {string} prevId
     * @param {string} nextId
     * @param {number} [autoplayMs=0]
     */
    function initTrackCarousel(trackId, prevId, nextId, autoplayMs = 0) {
        const track = document.getElementById(trackId);
        const prevBtn = document.getElementById(prevId);
        const nextBtn = document.getElementById(nextId);
        if (!track || !prevBtn || !nextBtn) return;

        let offsetIndex = 0;
        let timer = null;

        const updatePosition = () => {
            const cards = track.children;
            if (!cards.length) return;

            const gap = parseFloat(getComputedStyle(track).gap) || 24;
            const cardWidth = cards[0].getBoundingClientRect().width + gap;
            const visibleCount = Math.max(1, Math.floor((track.parentElement.clientWidth + gap) / cardWidth));
            const maxIndex = Math.max(0, cards.length - visibleCount);

            if (offsetIndex > maxIndex) offsetIndex = 0;
            if (offsetIndex < 0) offsetIndex = maxIndex;

            track.style.transform = `translateX(-${offsetIndex * cardWidth}px)`;
        };

        const restartAutoplay = () => {
            if (!autoplayMs) return;
            clearInterval(timer);
            timer = setInterval(() => {
                offsetIndex += 1;
                updatePosition();
            }, autoplayMs);
        };

        prevBtn.addEventListener('click', () => {
            offsetIndex -= 1;
            updatePosition();
            restartAutoplay();
        });

        nextBtn.addEventListener('click', () => {
            offsetIndex += 1;
            updatePosition();
            restartAutoplay();
        });

        let touchStartX = 0;
        track.addEventListener('touchstart', (e) => {
            touchStartX = e.changedTouches[0].screenX;
        }, { passive: true });
        track.addEventListener('touchend', (e) => {
            const deltaX = e.changedTouches[0].screenX - touchStartX;
            if (Math.abs(deltaX) > 45) {
                offsetIndex += deltaX < 0 ? 1 : -1;
                updatePosition();
                restartAutoplay();
            }
        }, { passive: true });
        window.addEventListener('resize', updatePosition);
        restartAutoplay();
    }

    /**
     * Initializes all page sliders and carousels.
     */
    app.initSliders = function () {
        initFadeSlider({
            containerSelector: '#heroSlider',
            slideSelector: '.hero-slide',
            bgSelector: '.hero-bg-img',
            dotSelector: '.hero-dot',
            dotDataAttr: 'slide',
            prevId: 'heroPrev',
            nextId: 'heroNext',
            autoplayMs: 2500
        });

        initFadeSlider({
            containerSelector: '.gallery-carousel-box',
            slideSelector: '.gallery-slide',
            dotSelector: '#galleryDots button',
            dotDataAttr: 'gal',
            prevId: 'galPrev',
            nextId: 'galNext',
            autoplayMs: 2500
        });

        initTrackCarousel('programsTrack', 'progPrev', 'progNext', 2500);
        initTrackCarousel('testimonialsTrack', 'testiPrev', 'testiNext', 2500);
    };
})(window.MITApp = window.MITApp || {});
