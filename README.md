# SkillBridge Backend

REST API and real-time backend for **SkillBridge**, a platform to discover teammates by skills, build project teams, and manage tasks, chat, files and progress in one workspace.

Stack: Node.js, Express 5, PostgreSQL with Prisma, Zod validation, JWT in an HTTP-only cookie, Socket.IO, Cloudinary, Jest + Supertest.

- **API reference for the frontend:** [docs/API.md](docs/API.md), plus interactive Swagger UI at `/api/docs` when the server runs.
- **Health check:** `GET /api/health`

## Features

- Accounts with three roles (`ADMIN`, `LEADER`, `MEMBER`), bcrypt passwords, cookie sessions, API rate limiting (stricter on login and registration)
- Profiles with bio, availability, interests and skills with proficiency levels
- Member discovery with multi-criteria filters and pagination
- Projects with categories, required skills, status and public/private visibility
- Rule-based skill matching score with an explanation, and ranked teammate suggestions for leaders
- Invitations (send, cancel, accept, reject), team management, member roles and leadership transfer
- Join requests: members ask to join public projects, leaders accept or decline, with duplicate protection
- Recommendations: matching projects for members, and missing skills plus people who have them for leaders
- Task comments with @mentions that notify project members
- Global search across projects, people and tasks (Ctrl+K in the app)
- Kanban task data with priorities, deadlines, assignment, filters, and a cross-project "my tasks" list
- Project chat over REST and Socket.IO, with persisted history
- Notifications stored in the database and pushed live (invitations, responses, tasks, messages, roles, deadlines)
- File uploads to Cloudinary with type, size and content validation
- Dashboards: member summary, leader project analytics (progress, team performance, skill coverage), admin platform statistics
- Background deadline reminders
- Permissions enforced on every protected operation in backend middleware

## Requirements

- Node.js 20 or newer (22 LTS recommended)
- PostgreSQL 14 or newer (local, Docker, or a managed service such as Neon, Supabase, Render or Railway)
- Optional: a Cloudinary account for file uploads

## Local setup

```bash
git clone https://github.com/nagham245/skill-bridge-web-proj.git
cd skill-bridge-web-proj
npm install
cp .env.example .env        # then edit .env
```

Create the database (skip if you use a managed database):

```bash
createdb skillbridge
createdb skillbridge_test   # only needed for running tests
```

Apply the migrations and load demo data:

```bash
npx prisma migrate deploy   # applies every migration in prisma/migrations
npm run seed                # safe to run repeatedly; never deletes data
```

Start the API:

```bash
npm run dev                 # development, restarts on changes
npm start                   # production mode
```

The server checks its configuration at startup and exits with a list of problems if a required variable is missing or invalid.

### Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | yes | PostgreSQL connection string |
| `JWT_SECRET` | yes | Secret for signing session tokens; at least 32 characters in production |
| `CLIENT_URL` | in production | Frontend origin(s) allowed to call the API with cookies, comma-separated |
| `JWT_EXPIRES_IN` | no | Session lifetime, default `7d` |
| `PORT` | no | Default `5000` |
| `NODE_ENV` | no | `development`, `production` or `test` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | for uploads | Without them, upload requests return 503 and everything else works |
| `TEST_DATABASE_URL` | for tests | Dedicated database for `npm test` (wiped between tests, name must contain `test`) |
| `REMINDER_INTERVAL_MINUTES` | no | Deadline reminder interval, default 60 |
| `DISABLE_JOBS` | no | `true` to turn off the in-process reminder job |
| `TRUST_PROXY` | no | Proxies in front of the app; defaults to 1 in production |

See [.env.example](.env.example) for a ready-to-copy template.

### Demo accounts (from `npm run seed`)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@skillbridge.com` | `Admin12345` |
| Project leader | `leader@skillbridge.com` | `Leader12345` |
| Member | `member@skillbridge.com` | `Member12345` |
| Other demo users | `sara@`, `omar@`, `lina@`, `youssef@`, `mona@`, `karim@skillbridge.com` | `Demo12345` |

The seed creates 17 skills, 9 users with profiles and skills, and 4 projects (in progress, open, completed and private) with members, invitations in every state, tasks with past and upcoming deadlines, chat messages and notifications. Change these passwords, or do not seed, on a public deployment that holds real data.

### Presentation data for your own account

`npm run seed:account -- --email you@example.com` fills an account that already exists with connected data: projects you lead (in progress, open, completed, private), a project you joined, teammates, tasks with every status and priority, task comments that mention you, join requests and invitations in every state, chat messages and notifications.

- Your account is found by email and never changed: name, email, password and role stay as they are. Only empty profile fields (bio, availability, interests) are filled, and skills you don't have yet are added.
- Nothing is deleted or overwritten. Running it again adds nothing new.
- It runs in one transaction, so it either finishes or changes nothing. Add `--dry-run` to see what it would add first.
- Teammates reuse the demo accounts above when they exist. New ones get a random password unless you set `SEED_TEAM_PASSWORD`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start with auto-reload (nodemon) |
| `npm start` | Start the server |
| `npm test` | Run the automated test suite (needs `TEST_DATABASE_URL`) |
| `npm run test:coverage` | Tests with a coverage report in `coverage/` |
| `npm run check` | Validate the Prisma schema and syntax-check all JavaScript |
| `npm run db:migrate` | Create and apply a new migration after editing `schema.prisma` (development) |
| `npm run db:deploy` | Apply pending migrations (production, CI) |
| `npm run db:reset` | Drop, re-create, migrate and seed the development database |
| `npm run seed` | Load demo data (idempotent) |
| `npm run seed:account -- --email you@example.com` | Fill an existing account with presentation data (idempotent, see below) |
| `npm run jobs:reminders` | Run the deadline reminder job once (for cron) |

## Tests

```bash
createdb skillbridge_test
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/skillbridge_test npm test
```

The suite applies migrations to the test database, then runs unit tests and API integration tests against a real PostgreSQL: authentication, role and project permissions, projects, invitations, team roles and leadership transfer, tasks, chat, notifications, analytics, admin statistics, uploads (with Cloudinary mocked), Socket.IO authentication and events, the reminder job, and the API documentation itself.

## Project structure

```
prisma/
  schema.prisma         data model
  migrations/           migration history (never edit applied migrations)
  seed.js               demo data
src/
  server.js             entry point: env check, HTTP + Socket.IO, jobs, graceful shutdown
  app.js                Express app, security middleware, routes
  config/               env validation, Prisma, Cloudinary, Socket.IO
  routes/               URL to controller mapping and permission middleware
  controllers/          request handling and business logic
  services/             shared logic (messages, notifications)
  middleware/           auth, RBAC, project access, uploads, CSRF origin check, errors
  jobs/                 deadline reminder job
  docs/openapi.js       OpenAPI document served at /api/docs
  utils/                helpers (matching score, stats, errors)
tests/                  Jest unit and integration tests
docs/API.md             API reference for frontend developers
```

## Deployment

The blueprint's target is a managed PostgreSQL plus a Node web service (Render or Railway) and the frontend on Vercel.

**Render (recommended, config included):** `render.yaml` defines the web service and a PostgreSQL database. In Render choose *New > Blueprint*, pick this repository, then set `CLIENT_URL` (the deployed frontend URL) and the `CLOUDINARY_*` variables. Each deploy runs `npm ci`, `prisma generate` and `prisma migrate deploy`, then `npm start`; Render checks `/api/health`. To load demo accounts, run `npm run seed` once from the Render shell.

**Any other host:** set the environment variables above with `NODE_ENV=production`, then

```bash
npm ci
npx prisma migrate deploy
npm start
```

Production notes:

- The frontend and API are usually on different domains, so the session cookie is sent with `SameSite=None; Secure`, which requires HTTPS (all managed hosts provide it). CSRF is blocked by the origin check, so `CLIENT_URL` must list the exact frontend origin(s).
- The reminder job runs inside the web process. On hosts that sleep idle services, set `DISABLE_JOBS=true` and schedule `npm run jobs:reminders` hourly instead.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request: install, `npm run check`, apply migrations to a fresh PostgreSQL 16 and verify they match the schema, run the seed twice, then the full test suite with coverage.
