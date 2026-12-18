# Campus Event Hub

A domain-based event management and volunteer coordination system, built as the working project for a BCA synopsis (St. Joseph's University, Bengaluru, 2026–2027).
Every domain on campus gets its own admin; students browse, register, pay and volunteer in one place.

## Stack

- **Frontend:** React 19, React Router, Vite, Astryx (`@astryxdesign/core`) for interactive primitives, custom CSS design tokens for the editorial shell.
- **Backend:** Hono API (`server/app.js`) running both under Node (`server/index.js`, Express only serves files) and as a Cloudflare Worker (`worker/index.js`); JWT sessions in an httpOnly cookie (WebCrypto HS256), bcrypt password hashing.
- **Database:** SQLite locally via Node's built-in `node:sqlite` (`server/db.js`), Cloudflare D1 when hosted; `schema/mysql.sql` is the equivalent MySQL 8 schema. Small uploads are stored in a D1 `uploads` table (browser shrinks photos to 1600px before sending).
- **Design:** burgundy `#681F33` / ivory `#F5EFE5`; Fraunces for display, Inter for UI. Ad-hoc script `design/hallmark/` holds the Hallmark design rules and sloplint used while building.

## Run it

```bash
npm install
npm run seed        # create data/campus.db and load the demo data (safe to re-run with --force)
npm run build       # build the SPA into dist/
npm start           # Express serves the API and dist/ on http://localhost:3000
```

During development: `npm run dev` (Vite on :5173, proxying `/api` and `/uploads` to :3000) alongside `npm start`.

## Hosted (Cloudflare Workers)

The live site runs on Cloudflare: Worker `campus-event-hub` with D1 database `campus-event-hub-db` and static assets from `dist/` (SPA fallback). The schema and demo data are created automatically on the first API request.

```bash
npm run build
npx wrangler deploy        # needs a Cloudflare API token with Workers Scripts, D1 and Account Settings access
```

The D1 id lives in `wrangler.jsonc`. Uploaded files live in the D1 `uploads` table and are served from `/uploads/<name>`.

## Demo accounts

All seeded accounts use the password **`demo1234`**. Every person, event and payment below is fictional.

| Role | Account | Notes |
| --- | --- | --- |
| Super admin | `priya.raghavan@campushub.demo` | Sees all domains, assigns domain admins |
| Domain admin (Academic) | `rekha.iyer@campushub.demo` | Events, alerts, payments, volunteers for Academic |
| Domain admin (NSS) | `deepa.shetty@campushub.demo` | Events, payments, volunteers for NSS |
| Domain admin (Sports) | `kiran.bhat@campushub.demo` | Same for Sports (has paid registrations to review) |
| Student | `aarav.nayak@campushub.demo` | Registrations, payments, volunteer applications |

The login page also has one-click demo buttons for each role.

## Demo data

Six domains (NSS, NCC, Cultural, Sports, Technical, Academic), 24 students, 13 events — including four inter-college fests (Culravia, Battle of Bands, Sparda, Vidyut) — covering every state:

- free with seats available (NSS Green Neighbourhood Drive)
- full with a waitlist (Courtyard Sessions: Open Mic)
- paid with a payment awaiting verification, plus verified and rejected payments (Inter-department Futsal League)
- registration closed (Student Photography Walk)

Posters are curated files in `public/posters/`. An event with no poster file falls back to a designed tile with its domain and initials — never a random image.

## Communities, alerts and fests

- Every domain is a community at `/domains/<slug>`: students join or leave, and members receive every new event published in that domain plus every admin alert in their dashboard notifications (the bell in the header shows unread count).
- Domain admins can post alerts from the Alerts tab in their console: an urgent call for volunteers or an update, optionally tied to an event. Alerts appear on the home page, the domain page and the event page.
- Events carry a format (`campus` or `inter_college`); inter-college fests get their own section on the home page, a filter on the events page and a chip on cards.
- Domain scoping still governs management: a domain admin edits only their own domain's events, alerts and records.
- Fest pages carry a photo gallery (seeded on the four inter-college fests) with a lightbox: click a photo to open it large, Previous/Next or arrow keys move through, Esc closes. Domain admins add or remove photos from the Photos button on their events table: pick from the poster library or upload one, with an optional caption.
- Community pages show an aggregated gallery under "Photos from <domain>", collected from every event in that domain (events with no gallery contribute their poster), with the same lightbox and a link back to the event.
- Students can send a photo from any event page ("Send a photo for review": upload plus optional caption). It stays out of the public gallery until a domain admin approves it from the Photos tab in their dashboard, which lists the queue with the uploader, event and caption; approving adds it to the event and community galleries, rejecting keeps it out, and the student is notified either way and can see each submission's state under "Photos you sent" on their dashboard.
- When a photo arrives, a student registers or a payment proof is submitted, the domain admin gets a notification (bell count in the header, and the Notifications panel at the top of their dashboard): photo submissions link to `/admin?tab=photos` (the review queue), registrations to `/admin?tab=events`, and payment proofs to `/admin?tab=payments` with the reference in the message. Registration notices say whether the student took a seat, joined the waitlist with their position, or started a paid registration. Admins of other domains are not notified.
- The interface uses a warm cream `#F5EFE5` page, paper `#FFFCF7` panels, ink `#241F1D` text and burgundy `#681F33` accents with brass `#B48A5A` detail; the tokens live in `src/styles/app.css` and `src/theme/campusTheme.ts`.
- Urgent calls sit in a paper "Notices from the domain admins" card between the fests and the communities, styled as a pinned notice rather than a banner. Fest cards and community tiles tilt gently toward the pointer (`src/components/Tilt.jsx`), disabled on touch and for reduced motion.

## Rules enforced on the server

- Registration deadlines and capacity (never only in the UI)
- One registration per student per event
- FIFO waitlist with automatic promotion when a seat frees up
- Payment states: `pending → submitted → verified | rejected`, all decided by the domain admin
- Volunteer roles with capacity and `pending → approved | rejected` applications
- Domain admins are scoped to their own domain (403 otherwise); super admins manage all
- CSV exports for attendees, payments and volunteers

## API

`POST /api/auth/login|register|logout|demo`, `GET /api/auth/me`
`GET /api/events`, `GET /api/events/:id`, `POST|PATCH /api/events/:id`
`POST /api/events/:id/register`, `DELETE /api/registrations/:id`
`POST /api/registrations/:id/proof`, `POST /api/registrations/:id/verify`
`POST /api/roles/:id/apply`, `PATCH /api/applications/:id`
`GET /api/me/dashboard`, `GET /api/admin/overview`
`GET /api/admin/events/:id/export/{attendees|payments|volunteers}`
`GET /api/domains`, `GET /api/domains/:slug` (includes `gallery`), `POST|DELETE /api/domains/:slug/join`
`GET /api/alerts`, `POST /api/admin/alerts`, `DELETE /api/admin/alerts/:id`
`GET /api/notifications`, `POST /api/notifications/read`
`POST /api/events/:id/photos` (admin), `POST /api/events/:id/photos/submit` (student, multipart), `DELETE /api/photos/:id`
`GET /api/me/photos`, `POST /api/photos/:id/review`
`GET /api/admin/domain-admins`, `PATCH /api/admin/domains/:id/admin`

## Checks

```bash
npm run lint      # eslint
npm run build     # vite production build
npm run smoke     # boots a throwaway server + database and exercises 50 API flows
```

## What is demo-only

- The database is SQLite inside the project; there is no MySQL server here. Swap `server/db.js` for a `mysql2` pool and load `schema/mysql.sql` to move it.
- Authentication is real in shape (bcrypt + JWT cookie) but the seeded passwords and accounts are demo values.
- No payment gateway. Paid events show instructions and a reference submission; an admin verifies by hand.
- Email notifications from the synopsis are not implemented; all state is visible in the dashboards.
- Deployment (Vercel/Render) is not set up; the app is served by Express in this sandbox.
