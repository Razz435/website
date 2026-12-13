/**
 * Modals & Form Handling Module
 * Hardened with input sanitization, honeypot anti-bot check, rate-limit cooldown,
 * email/phone validation, and FormSubmit AJAX delivery to Gmail.
 */
(function (app) {
    'use strict';

    const RECIPIENT_EMAIL = 'rrsah2001@gmail.com';
    const FORMSUBMIT_AJAX_URL = `https://formsubmit.co/ajax/${RECIPIENT_EMAIL}`;
    const SUBMIT_COOLDOWN_MS = 15000;
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const SPAM_URL_REGEX = /(https?:\/\/|www\.)/i;
    const lastSubmittedAt = new Map();
    const feedbackTimers = new WeakMap();

    /**
     * Strips unsafe ASCII control characters (preserving tabs/newlines) and angle brackets.
     * @param {string} value
     * @returns {string}
     */
    function sanitizeText(value) {
        return String(value || '')
            .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F<>]/g, '')
            .trim();
    }

    /**
     * Validates phone input contains 7 to 15 digits.
     * @param {string} value
     * @returns {boolean}
     */
    function isValidPhone(value) {
        const digits = value.replace(/\D/g, '');
        return digits.length >= 7 && digits.length <= 15;
    }

    /**
     * Updates feedback text (auto-clearing info notices after 5s, keeping errors visible)
     * and triggers a toast notification.
     * @param {HTMLElement} feedbackEl
     * @param {string} message
     * @param {'info'|'error'} [variant='info']
     */
    function notify(feedbackEl, message, variant = 'info') {
        clearTimeout(feedbackTimers.get(feedbackEl));
        feedbackEl.textContent = message;
        feedbackEl.style.color = variant === 'error' ? 'var(--theme-color2)' : 'var(--theme-color)';
        if (variant !== 'error') {
            feedbackTimers.set(feedbackEl, setTimeout(() => {
                feedbackEl.textContent = '';
            }, 5000));
        }
        if (typeof app.showToast === 'function') {
            app.showToast(message, variant);
        }
    }

    /**
     * Replaces a submit button's content safely without innerHTML.
     * @param {HTMLButtonElement} btn
     * @param {string} label
     * @param {string} iconClass
     */
    function setButtonState(btn, label, iconClass) {
        btn.textContent = '';
        const span = document.createElement('span');
        span.textContent = label;
        const icon = document.createElement('i');
        icon.className = iconClass;
        btn.append(span, document.createTextNode(' '), icon);
    }

    /**
     * Binds async FormSubmit AJAX delivery with anti-spam, sanitization, and rate limiting.
     * @param {Object} options
     * @param {string} options.formId
     * @param {string} options.type
     * @param {string} options.feedbackId
     * @param {string} options.subject
     * @param {string} [options.phoneId]
     * @param {string} [options.emailId]
     * @param {string} options.successMessage
     */
    function bindFormHandler(options) {
        const form = document.getElementById(options.formId);
        const feedback = document.getElementById(options.feedbackId);
        if (!form || !feedback) return;

        form.addEventListener('submit', async (e) => {
            e.preventDefault();

            // Honeypot check: silently ignore automated bot submissions
            const honeyInput = form.querySelector('input[name="_honey"]');
            if (honeyInput && honeyInput.value.trim() !== '') {
                form.reset();
                return;
            }

            // Rate-limit cooldown per form to prevent rapid repeat spam
            const now = Date.now();
            const lastTime = lastSubmittedAt.get(options.formId) || 0;
            const remainingSec = Math.ceil((SUBMIT_COOLDOWN_MS - (now - lastTime)) / 1000);
            if (now - lastTime < SUBMIT_COOLDOWN_MS) {
                notify(feedback, `Please wait ${remainingSec}s before submitting again.`, 'error');
                return;
            }

            if (options.emailId) {
                const emailInput = document.getElementById(options.emailId);
                if (emailInput && !EMAIL_REGEX.test(sanitizeText(emailInput.value))) {
                    notify(feedback, 'Please enter a valid email address.', 'error');
                    emailInput.focus();
                    return;
                }
            }

            if (options.phoneId) {
                const phoneInput = document.getElementById(options.phoneId);
                if (phoneInput && !isValidPhone(phoneInput.value)) {
                    notify(feedback, 'Please enter a valid phone number (7–15 digits).', 'error');
                    phoneInput.focus();
                    return;
                }
            }

            const rawEntries = Array.from(new FormData(form).entries());
            const payload = {};
            for (const [key, val] of rawEntries) {
                if (key === '_honey') continue;
                const clean = sanitizeText(val);
                if ((key === 'name' || key === 'student_name' || key === 'message') && SPAM_URL_REGEX.test(clean)) {
                    notify(feedback, 'Links are not allowed in text fields.', 'error');
                    return;
                }
                payload[key] = clean;
            }

            const saveSubmission = async (deliveryStatus) => {
                if (typeof app.recordAnalyticsSubmission !== 'function') return;
                await app.recordAnalyticsSubmission({
                    type: options.type || 'Contact',
                    name: payload.name || payload.student_name || 'Subscriber',
                    email: payload.email || '',
                    phone: payload.phone || '—',
                    program: payload.program || (options.type === 'Newsletter' ? 'Newsletter Updates' : 'General Inquiry'),
                    message: payload.message || (options.type === 'Admission' ? 'Online admission application submitted.' : 'Subscribed to campus updates.'),
                    delivery: deliveryStatus
                });
            };

            if (window.location.protocol === 'file:') {
                await saveSubmission('Local File Preview');
                notify(
                    feedback,
                    `Open https://website-gamma-five-r8ffeudl02.vercel.app/ (or an HTTP server) to deliver messages to ${RECIPIENT_EMAIL}.`,
                    'error'
                );
                return;
            }

            const submitBtn = form.querySelector('button[type="submit"]');
            const restoredNodes = submitBtn ? Array.from(submitBtn.childNodes).map((n) => n.cloneNode(true)) : [];
            if (submitBtn) {
                submitBtn.disabled = true;
                setButtonState(submitBtn, 'SENDING...', 'fa-solid fa-spinner fa-spin');
            }

            const formBody = new FormData();
            Object.entries(payload).forEach(([k, v]) => {
                formBody.append(k, v);
            });
            formBody.append('_subject', options.subject);
            formBody.append('_template', 'box');
            formBody.append('_captcha', 'false');
            formBody.append('_honey', '');
            formBody.append('_url', window.location.href);
            if (payload.email) {
                formBody.append('_replyto', payload.email);
            }

            try {
                const response = await fetch(FORMSUBMIT_AJAX_URL, {
                    method: 'POST',
                    headers: {
                        Accept: 'application/json'
                    },
                    body: formBody
                });
                const rawText = await response.text();
                let result = {};
                try {
                    result = rawText ? JSON.parse(rawText) : {};
                } catch {
                    result = { success: false, message: 'Unexpected server response. Please try again.' };
                }

                if (!response.ok || result.success === false || result.success === 'false') {
                    const serverMsg = String(result.message || '');
                    if (/activat/i.test(serverMsg)) {
                        await saveSubmission('Saved (Email Pending Activation)');
                        throw new Error(`Form needs one-time activation: open ${RECIPIENT_EMAIL} (check Spam) and click FormSubmit's "Activate Form" link.`);
                    }
                    await saveSubmission('Saved (Email Failed)');
                    throw new Error(serverMsg || 'Unable to send message right now.');
                }

                await saveSubmission('Delivered');
                lastSubmittedAt.set(options.formId, Date.now());
                notify(feedback, options.successMessage, 'info');
                form.reset();
            } catch (err) {
                if (!err.message || (!err.message.includes('activation') && !err.message.includes('Unable to send'))) {
                    await saveSubmission('Saved Locally');
                }
                notify(feedback, err.message || 'Failed to send message. Please try again.', 'error');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.replaceChildren(...restoredNodes);
                }
            }
        });
    }

    /**
     * Opens the Online Admission modal, optionally pre-selecting a program stream.
     * @param {string} [presetProgram='']
     */
    app.openAdmissionWithProgram = function (presetProgram = '') {
        const streamSelect = document.getElementById('admStream');
        const admNameInput = document.getElementById('admName');

        if (typeof app.toggleModal === 'function') {
            app.toggleModal('admissionModal', true);
        }
        if (streamSelect && presetProgram) {
            streamSelect.value = presetProgram;
        }
        if (admNameInput) {
            setTimeout(() => admNameInput.focus(), 120);
        }
    };

    /**
     * Initializes the Online Admission triggers and all site forms.
     */
    app.initFormsAndModals = function () {
        const closeAdmissionModal = document.getElementById('closeAdmissionModal');

        document.querySelectorAll('.open-admission-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                app.openAdmissionWithProgram(btn.dataset.program || '');
            });
        });

        if (closeAdmissionModal) {
            closeAdmissionModal.addEventListener('click', () => {
                if (typeof app.toggleModal === 'function') app.toggleModal('admissionModal', false);
            });
        }

        bindFormHandler({
            formId: 'admissionForm',
            type: 'Admission',
            feedbackId: 'admissionFeedback',
            phoneId: 'admPhone',
            subject: 'New Online Admission Application – MIT Campus',
            successMessage: `Application sent to ${RECIPIENT_EMAIL}! Our admission team will contact you shortly.`
        });

        bindFormHandler({
            formId: 'contactForm',
            type: 'Contact',
            feedbackId: 'contactFeedback',
            emailId: 'contactEmail',
            phoneId: 'contactPhone',
            subject: 'New Contact Inquiry – MIT Campus Website',
            successMessage: `Message sent to ${RECIPIENT_EMAIL}! Thank you, we will respond soon.`
        });

        bindFormHandler({
            formId: 'newsletterForm',
            type: 'Newsletter',
            feedbackId: 'newsletterFeedback',
            emailId: 'newsletterEmail',
            subject: 'New Newsletter Subscriber – MIT Campus',
            successMessage: `Subscribed! Confirmation sent to ${RECIPIENT_EMAIL}.`
        });
    };
})(window.MITApp = window.MITApp || {});
