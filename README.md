# Manufolio — Frontend-Only Developer Portfolio & Local Admin CMS

A 100% frontend-driven React + Vite developer portfolio and local browser CMS built with Tailwind CSS, GSAP + ScrollTrigger, Lenis smooth scroll, IndexedDB persistence (`manufolioDB`), and browser-side EmailJS contact notifications.

No Spring Boot server, Java runtime, or MySQL database is required.

---

## Architecture Overview

| Layer | Technology | Responsibility |
| --- | --- | --- |
| UI Framework | React 18 + JavaScript + Vite | Single-page scrolling portfolio (`/`) & isolated Admin Console (`/admin/*`) |
| Styling | Tailwind CSS + CSS Custom Properties | Strict Green (`#1F9D55`) & Orange (`#FF7A00`) identity, Dark & Light themes |
| Animations | GSAP + ScrollTrigger + MotionPath + Draggable | Hero entrance, scroll reveals, draggable project carousel, reduced-motion support |
| Structured Persistence | IndexedDB (`manufolioDB`) | Messages, projects, certificates, downloads, uploaded files, and portfolio settings |
| Preferences | `localStorage` | Theme preference (`dark` / `light`) |
| Demo Session | `sessionStorage` | Temporary demonstration access gate state for `/admin` |
| Email Notifications | EmailJS (`@emailjs/browser`) | Browser-side contact email notifications |
| Static Hosting | Vercel / Netlify | SPA routing rewrites via `vercel.json` and `netlify.toml` |

---

## Project Layout

```text
Manufolio/
├── frontend/
│   ├── public/files/          # Resume, academic marksheets, certificates, portfolio images
│   ├── src/
│   │   ├── admin/             # Isolated Admin Demo Console (Dashboard, Messages, Projects, Certificates, Content, Settings)
│   │   ├── animations/        # Centralized GSAP registration & reduced-motion helpers
│   │   ├── components/        # Navbar, Footer, Modals, ProjectCard, ProjectCarousel, PPTViewer, UI primitives
│   │   ├── context/           # ThemeContext & PortfolioContext
│   │   ├── data/              # Initial seed data (projects, certificates, downloads, about, settings)
│   │   ├── database/          # IndexedDB schema, migrations, transaction wrapper, seeders (manufolioDB)
│   │   ├── hooks/             # Custom React hooks
│   │   ├── sections/          # Single-page public portfolio sections (Home, About, Projects, Downloads, Certifications, Contact)
│   │   ├── services/          # Browser services (contact, email, messages, content, settings, files, backup, demoAuth)
│   │   ├── styles/            # Design tokens & stylesheets
│   │   ├── test/              # Vitest + React Testing Library + fake-indexeddb suites
│   │   ├── utils/             # Validation, formatting, smooth scroll helpers
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── router.jsx
│   ├── .env.example
│   ├── netlify.toml
│   ├── vercel.json
│   ├── vite.config.js
│   └── package.json
├── docs/walkthroughs/
├── .gitignore
└── README.md
```

---

## Local Development

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The app runs at `http://localhost:5173/`.

### Environment Variables (`frontend/.env`)

| Variable | Description |
| --- | --- |
| `VITE_EMAILJS_SERVICE_ID` | EmailJS Service ID for contact notifications |
| `VITE_EMAILJS_TEMPLATE_ID` | EmailJS Template ID (`from_name`, `from_email`, `subject`, `phone`, `message`, `reply_to`, `submitted_at`) |
| `VITE_EMAILJS_PUBLIC_KEY` | EmailJS browser-safe Public Key |
| `VITE_BASE_PATH` | Optional subpath override for static hosting (defaults to `/`) |

---

## Testing, Linting & Production Build

```bash
cd frontend
npm test        # Run Vitest unit & integration tests
npm run lint    # Run ESLint (0 warnings allowed)
npm run build   # Build production bundle into frontend/dist/
```

---

## Deployment (Vercel / Netlify)

- **Root Directory**: `frontend`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Fallback**: Configured via [`frontend/vercel.json`](frontend/vercel.json) and [`frontend/netlify.toml`](frontend/netlify.toml).
- Set `VITE_EMAILJS_SERVICE_ID`, `VITE_EMAILJS_TEMPLATE_ID`, and `VITE_EMAILJS_PUBLIC_KEY` in your hosting provider's environment settings.

---

## Frontend-Only Architecture Limitations

1. **No Cross-Device Synchronization**: IndexedDB data (contact history, admin edits, uploaded files) is stored locally in each visitor's or admin's browser profile. Messages submitted by external visitors are delivered via EmailJS and saved in *that* browser's IndexedDB, not synced to a central database.
2. **Demonstration-Only Admin Gate**: `/admin` uses a client-side `sessionStorage` demo access gate. Client-side code cannot enforce secure authentication or protect private assets; do not place sensitive credentials in frontend code.
3. **Client-Side Download Passkey**: Protected marksheets in Downloads use a client-side passkey convenience prompt, while static assets in `public/files/` remain publicly accessible in the deployed bundle.
