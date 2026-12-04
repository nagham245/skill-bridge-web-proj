# SkillBridge web app

The SkillBridge frontend: a marketing site plus the full application for members, project leaders and admins, built on the existing SkillBridge API in the repository root. It changes no backend file.

Stack: React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, React Hook Form + Zod, socket.io-client, lucide-react. End-to-end tests use Playwright.

## Run it locally

You need Node.js 20+ and the backend running with a migrated, seeded database (see the root [README](../README.md)).

```bash
# 1. Backend (repository root), in one terminal
npm install
cp .env.example .env            # set DATABASE_URL and JWT_SECRET; keep CLIENT_URL=http://localhost:5173
npx prisma migrate deploy
npm run seed
npm run dev                     # API on http://localhost:5000

# 2. Frontend, in a second terminal
cd client
npm install
npm run dev                     # app on http://localhost:5173
```

Open http://localhost:5173 and sign in with a demo account from the seed:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@skillbridge.com` | `Admin12345` |
| Project leader | `leader@skillbridge.com` | `Leader12345` |
| Member | `member@skillbridge.com` | `Member12345` |

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5173, proxying `/api` and `/socket.io` to the backend |
| `npm run build` | Type check and production build into `dist/` |
| `npm run preview` | Serve the production build on port 4173 (same proxy) |
| `npm run typecheck` | TypeScript only |
| `npm run test:e2e` | Playwright end-to-end tests against the running backend (starts the dev server if needed). Afterwards it deletes the test users (`@e2e.test`), their projects and the `E2E skill …` entries it created |

First time only, for the tests: `npx playwright install chromium`.

### Configuration

Copy `.env.example` to `.env.local` only if you need to change something.

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_DEV_API_TARGET` | `http://localhost:5000` | Backend the dev and preview servers proxy to |
| `VITE_API_URL` | empty (same origin) | API origin for a split deployment, for example `https://skillbridge-api.onrender.com`. That frontend origin must be in the backend's `CLIENT_URL`. |

In development the API is proxied, so the HTTP-only session cookie is first-party. In production on separate domains the backend already sends `SameSite=None; Secure` cookies; every request is sent with `credentials: 'include'` and the socket connects with `withCredentials: true`.

Deploying as a static site (Vercel, Netlify, Render static): build command `npm run build`, output `dist`, set `VITE_API_URL`, and add a rewrite of all paths to `/index.html` so client-side routes load on refresh.

## What is included

**Public site:** animated landing page (navbar with scroll-spy and mobile menu, hero with a live collaboration scene, how it works, interactive feature cards, why SkillBridge with a team-forming visualisation, call to action, footer; every animation respects `prefers-reduced-motion`), login and registration (as Member or Project leader).

**Everyone signed in:** dashboard with task summary and deadlines, explore projects with skill match scores and filters, project pages, my projects, my tasks across projects, people search, public profiles, my profile, edit profile and skills, invitations, notifications (live), messages (real-time project chat), settings.

**Project workspace** (`/projects/:id`): overview with match details, task board (board and list views, drag and drop for permitted users, filters, task details, create, edit, delete), team (members with skills, role change, leadership transfer, remove, leave, invitations with cancel, invite from suggested candidates or search), chat, files, analytics (progress, priority, skill coverage, activity, invitations, team performance for leaders).

**Leaders:** leader dashboard across led projects, create and edit projects with required skills, delete projects.

**Admins:** platform overview, user management (search, change global role, delete), project management (all projects including private, change status, edit, delete), skill catalogue (add skills).

Role handling: navigation shows only what the current role can use, routes are guarded (`RequireAuth`, `RequireRole`), and project actions follow `project.viewer.canManage` from the API. The backend enforces every permission regardless.

## Structure

```
client/
  e2e/                  Playwright tests (real API + Socket.IO)
  public/favicon.svg    brand icon
  src/
    api/                fetch client (cookies, error mapping), every endpoint, query keys
    assets/brand/       logo system: full logo on dark/light, mark, mono mark
    components/ui/      buttons, form fields, dialogs, badges, tabs, toasts, empty/error states
    components/charts/  status bar, progress ring, bar list (validated colours, no chart library)
    components/layout/  app shell (sidebar, top bar, mobile drawer)
    context/            session (AuthProvider) and Socket.IO (SocketProvider, project rooms)
    features/           pages by area: marketing, auth, dashboard, projects, tasks, messages,
                        people, profile, invitations, notifications, settings, admin
    lib/                API types, enum labels, formatting, form helpers
    routes/             route table and guards
  docs/PLAN.md          analysis and implementation plan
```

## Backend integration

All 49 `/api/v1` endpoints in `docs/API.md` are used through `src/api/endpoints.ts` (the health check is the only endpoint the UI does not call). Socket.IO: the client sends `project:join`, `project:leave` and `message:send`, and handles `notification:new`, `message:new`, `task:created`, `task:updated`, `task:deleted`, `member:removed` and `project:leader-changed`. Notifications update the bell, sidebar counts and relevant pages live, and task changes move cards on open boards.

Validation errors from the API (`errors: [{ field, message }]`) are shown on the matching form fields; other errors appear as clear messages with a retry where it makes sense.

## Known limitations (backend does not support these)

- **No forgot or reset password:** the API has no password-reset endpoint of any kind (self-service or admin), so the login page says reset is not available. Supporting it needs backend work: either `POST /auth/forgot-password` + `POST /auth/reset-password` (single-use, expiring token sent by email, which also needs an email provider), or an admin-only `POST /admin/users/:id/reset-password` that sets a temporary password. Either one should invalidate the user's existing sessions.
- **No "apply to join":** members join only through a leader's invitation. Project pages say so and surface a pending invitation if there is one.
- **No change of email or password, no avatar upload, no account self-deletion:** Settings states this. Avatars are generated from initials.
- **File uploads need Cloudinary:** without `CLOUDINARY_*` the API answers 503 and the Files tab switches to an "Uploads are unavailable" state; listing and the rest of the app keep working. Whether uploads work can only be known by trying one.
- **No conversation list endpoint:** Messages lists your projects and opens each team chat; there are no unread counts per chat beyond notifications.
- **Skill catalogue:** admins can add skills but not rename or delete them.
- **Task board:** loads up to 100 tasks per project (the API maximum per page) and says so when a project has more.
- **Login and registration are rate limited** by the backend (20 attempts per 15 minutes per IP), which also applies when running the e2e suite repeatedly.
