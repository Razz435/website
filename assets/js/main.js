/**
 * Application Entrypoint
 */
document.addEventListener('DOMContentLoaded', () => {
    const app = window.MITApp || {};
    if (typeof app.initNavigation === 'function') app.initNavigation();
    if (typeof app.initSliders === 'function') app.initSliders();
    if (typeof app.initInteractions === 'function') app.initInteractions();
    if (typeof app.initFormsAndModals === 'function') app.initFormsAndModals();
});
