# Mithila Institute of Technology (MIT Campus) Website

Responsive institutional website modeled after `https://mitjnk.edu.np/`.

## Project Structure

```text
.
├── index.html                  # Main homepage
├── team.html                   # Full 9-instructor directory page (/team/)
├── gallery.html                # Full 27-photo campus gallery page (/gallery/)
├── admin.html                  # Real-time Admin Console (/admin.html)
├── server.js                   # Zero-dependency Node.js server + SSE real-time API
├── package.json                # Node.js start script
├── _headers                    # Security headers for Netlify / Cloudflare Pages
├── .htaccess                   # Security headers & directory lock for Apache
├── README.md                   # Project structure and customization notes
└── assets/
    ├── css/
    │   ├── variables.css       # Design tokens (colors, fonts, radii, shadows)
    │   ├── base.css            # Reset, typography defaults, buttons
    │   ├── layout.css          # Topbar, sticky navbar, footer, modal, scroll-top
    │   ├── sections.css        # Hero, programs, about, instructors, gallery, contact
    │   ├── responsive.css      # Tablet & mobile breakpoints (1100px, 900px, 640px)
    │   └── admin.css           # Admin Console layout, charts & table styles
    ├── js/
    │   ├── navigation.js       # Sticky header, scroll spy, scroll-top ring & mobile menu
    │   ├── sliders.js          # Fade sliders (swipe/hover-pause) & track carousels
    │   ├── interactions.js     # Animated stat counters, instructor popovers, reveal & toasts
    │   ├── analytics.js        # Real-time visit/submission client + SSE subscriber
    │   ├── admin.js            # Admin Console controller & SVG charts
    │   ├── forms.js            # Admission modal (program pre-select) & form validation
    │   └── main.js             # Application initialization
    └── images/
        ├── mit.png             # Official MIT crest logo
        ├── instagram.png
        └── instagram.jpg
```

## Live Site & Admin Portal (Vercel)
- **Public Website:** `https://website-gamma-five-r8ffeudl02.vercel.app/`
- **Admin Console:** `https://website-gamma-five-r8ffeudl02.vercel.app/admin.html` (`admin` / `mit2026`)
- **Local Real-Time Node Server (Optional):**
  Run `powershell -ExecutionPolicy Bypass -File scripts\install-autostart.ps1` (or `node server.js`) to track across all devices on `http://localhost:8080`.

## Customization
- **Theme Colors & Fonts:** Edit `assets/css/variables.css`.
- **Programs, Faculty & Testimonials:** Update the corresponding sections in `index.html`.
- **Photos:** Campus images live in `assets/images/campus/`.

## Email Delivery Setup (`rrsah2001@gmail.com`)
- Forms (`#contactForm`, `#admissionForm`, `#newsletterForm`) submit via **FormSubmit** (`https://formsubmit.co/ajax/rrsah2001@gmail.com`).
- **Run over HTTP/HTTPS (not `file://`):** FormSubmit AJAX requires a web server origin. Start one locally with:
  ```powershell
  python -m http.server 8080
  ```
  Then open `http://localhost:8080`.
- **One-time activation:** Submit any form once from `http://localhost:8080` (or your deployed domain), then open `rrsah2001@gmail.com` and click FormSubmit's **Activate Form** link. Every submission after that goes straight to your Gmail inbox.

## Security Features Included
- **Strict Content Security Policy (CSP):** Enforced in `<meta>` tags (`script-src 'self'`, `style-src` without `'unsafe-inline'`, `object-src 'none'`, `base-uri 'self'`, `form-action`) and expanded in `_headers` / `.htaccess` with `frame-ancestors 'none'` and `upgrade-insecure-requests`.
- **Subresource Integrity (SRI):** Verified `sha512` hash on Font Awesome CSS (`crossorigin="anonymous"`).
- **DOM-XSS Hardening:** All dynamic UI rendering in `assets/js/` uses `createElement` and `textContent` (zero `innerHTML` HTML-string sinks).
- **Link & Frame Isolation:** All `target="_blank"` links use `rel="noopener noreferrer"`; the Google Maps `<iframe>` uses a restricted `sandbox` and `referrerpolicy`.
- **Form Anti-Spam & Validation:** Off-screen `_honey` honeypot fields, 15s rate-limiting cooldown, control-char/bracket sanitization, strict length limits (`maxlength`), phone/email validation, and spam-link rejection.
- **Server Header Configs:** `_headers` (Netlify/Cloudflare Pages) and `.htaccess` (Apache) set HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and COOP/CORP.
