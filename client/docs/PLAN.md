# SkillBridge frontend: analysis and implementation plan

## 1. What exists

- The repository root is the backend (Express 5, Prisma, PostgreSQL, Socket.IO). It is frozen: the frontend lives in `client/` and changes no backend file.
- Contract: `docs/API.md` and `src/docs/openapi.js` (Swagger at `/api/docs`). 50 REST endpoints under `/api/v1`, plus Socket.IO.
- Auth: `POST /auth/login|register` set an HTTP-only `token` cookie. `GET /auth/me` restores the session. Every request is sent with credentials. Mutating requests are checked against `CLIENT_URL` (CSRF origin check).
- Global roles: `ADMIN`, `LEADER` (may create projects), `MEMBER`. Project roles: one `LEADER` per project plus `MEMBER`s. `project.viewer.canManage` says whether the viewer may manage a project (leader or admin).
- Real time: personal room for `notification:new`; project rooms (`project:join`) for `message:new`, `task:created|updated|deleted`, `member:removed`, `project:leader-changed`.
- Uploads: `POST /projects/:id/attachments` (multipart field `file`, 5 MB, PDF/PNG/JPG/WEBP/TXT/DOCX/PPTX/XLSX). Returns 503 when Cloudinary is not configured.

## 2. Stack

React 19 + TypeScript + Vite, Tailwind CSS 4 (design tokens in `src/styles/index.css`), React Router, TanStack Query (server state and cache), React Hook Form + Zod (forms mirror backend validation), socket.io-client, lucide-react icons. Charts are small hand-built SVG/HTML components, so no charting library is needed.

Dev server proxies `/api` and `/socket.io` to the backend, so the cookie is first-party. For a split deployment set `VITE_API_URL` to the API origin.

## 3. Structure

```
client/src
  api/          http client (credentials, error mapping), typed endpoint modules, query keys
  lib/          types, enum labels, formatting, socket
  context/      AuthProvider (session), SocketProvider (connection + live notifications)
  components/   ui/ (buttons, inputs, dialogs, tabs, badges, states), brand/, layout/, charts/
  features/     pages grouped by area: marketing, auth, dashboard, projects, tasks, people,
                profile, notifications, invitations, messages, settings, admin
  routes.tsx    route table with RequireAuth / RequireRole guards
```

## 4. Routes

| Route | Page | Access |
| --- | --- | --- |
| `/` | Marketing landing page | Public |
| `/login`, `/register` | Sign in, create account (Member or Leader) | Guests |
| `/dashboard` | Role-aware dashboard (my summary; leading projects; link to admin) | Signed in |
| `/projects` | Explore projects with filters and match scores | Signed in |
| `/projects/mine` | My projects | Signed in |
| `/projects/new`, `/projects/:id/edit` | Create / edit project | Global LEADER/ADMIN; edit needs `canManage` |
| `/projects/:id` | Overview | Public projects or members |
| `/projects/:id/tasks` (+ `/:taskId`) | Task board, task details | Members, admins |
| `/projects/:id/team` | Members, roles, transfer leadership, remove/leave, invitations, suggested teammates | Members; actions need `canManage` |
| `/projects/:id/files` | Attachments | Members |
| `/projects/:id/messages` | Project chat | Members |
| `/projects/:id/analytics` | Project analytics | Members (performance for managers) |
| `/tasks` | My tasks across projects | Signed in |
| `/people`, `/users/:id` | Explore members, public profile | Signed in |
| `/invitations` | Received invitations | Signed in |
| `/messages` | Project conversations | Signed in |
| `/notifications` | Notification centre | Signed in |
| `/profile`, `/profile/edit` | My profile, edit profile and skills | Signed in |
| `/settings` | Account and session | Signed in |
| `/leader` | Leader dashboard (analytics of projects I lead) | Signed in, shown when leading |
| `/admin`, `/admin/users`, `/admin/projects`, `/admin/skills` | Admin area | ADMIN |

## 5. Backend gaps (documented, not invented)

- No forgot/reset password endpoints: no reset page, and the login page does not offer one.
- No "apply to join" endpoint: members join through invitations only. Project pages explain this.
- No change-password, change-email, delete-own-account or avatar endpoints: Settings shows what exists.
- No endpoint lists all conversations with unread counts: `/messages` lists my projects and opens each chat.
- No admin endpoint to edit users' profiles or delete skills from the catalogue.
- Upload availability cannot be probed without uploading; the Files tab shows an "uploads unavailable" state after the server answers 503.
