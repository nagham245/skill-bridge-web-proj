# SkillBridge API reference

This is the contract for frontend integration. The interactive, complete reference (every request body, query parameter and response schema) is served by the backend:

- Swagger UI: `GET /api/docs`
- OpenAPI JSON: `GET /api/docs/openapi.json` (import into Postman or Insomnia)

This page covers the conventions, every endpoint at a glance, and the Socket.IO events, which OpenAPI cannot describe.

## Conventions

**Base URL.** All REST endpoints are under `/api/v1`, except the health check at `/api/health`.

**Authentication.** `POST /auth/login` and `POST /auth/register` set an HTTP-only cookie named `token` (a JWT, lifetime `JWT_EXPIRES_IN`, default 7 days). The frontend never reads the token. Every request must include credentials:

```js
fetch(`${API_URL}/api/v1/projects`, { credentials: 'include' });
// axios: axios.create({ baseURL: API_URL, withCredentials: true })
```

**Allowed origins.** The frontend's origin must be listed in the backend's `CLIENT_URL` (comma-separated for several). Other origins get no CORS headers, and their `POST`/`PUT`/`PATCH`/`DELETE` requests are rejected with `403 Request origin is not allowed` (CSRF protection).

**Response shape.**

```json
{ "success": true, "data": { "project": { } } }
{ "success": true, "data": { "projects": [ ] }, "pagination": { "page": 1, "limit": 10, "total": 42, "totalPages": 5 } }
{ "success": false, "message": "Project not found" }
{ "success": false, "message": "Validation failed", "errors": [ { "field": "email", "message": "Invalid email address" } ] }
```

**Status codes.** `200` OK, `201` created, `400` validation or bad request, `401` not signed in, `403` signed in but not allowed, `404` not found (private projects are also 404 for outsiders), `409` conflict with the current state, `413` file too large, `429` too many login/register attempts, `500` server error (details are never leaked), `502` file storage failed, `503` file storage not configured.

**Pagination and filtering.** List endpoints accept `page` (from 1) and `limit` and return the `pagination` object above. Chat history uses a cursor instead: `limit` plus `before=<pagination.nextBefore>` to load older messages. Filters are query parameters listed per endpoint; lists of ids are comma-separated (`skills=1,4,7`). Boolean filters are the strings `true`/`false`.

**Roles.**

- Global role (`user.role`): `ADMIN`, `LEADER` (may create projects), `MEMBER`. Users can self-register as `MEMBER` or `LEADER`; only an admin can grant `ADMIN`.
- Project role (`projectRole`): each project has exactly one `LEADER` (the project's `leader`) and any number of `MEMBER`s. A user can lead one project and be a member of another. Project permissions come from the project role, not the global role. Admins can act as leader on every project.
- `project.viewer.canManage` in `GET /projects/:id` tells the frontend whether to show leader-only actions. The backend enforces every permission regardless.

**Enums.**

| Name | Values |
| --- | --- |
| Availability | `FULL_TIME`, `PART_TIME`, `WEEKENDS`, `FLEXIBLE` |
| Proficiency | `BEGINNER`, `INTERMEDIATE`, `ADVANCED` |
| Project status | `OPEN`, `IN_PROGRESS`, `COMPLETED`, `ARCHIVED` |
| Visibility | `PUBLIC`, `PRIVATE` |
| Invitation status | `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED` |
| Task status | `TODO`, `IN_PROGRESS`, `DONE` |
| Task priority | `LOW`, `MEDIUM`, `HIGH` |
| Notification type | `INVITATION`, `INVITATION_RESPONSE`, `TASK_ASSIGNED`, `TASK_UPDATED`, `MESSAGE`, `MEMBER_REMOVED`, `ROLE_CHANGED`, `TASK_DEADLINE` |

**Matching score.** Projects and candidates include `match`: `score` = required skills the user has ÷ required skills × 100, plus `matched`, `missing` and a ready-to-show `explanation` such as "3 of 4 required skills matched".

## Endpoints

| Method | Path | What it does | Who can call it |
| --- | --- | --- | --- |
| GET | `/api/health` | Health check (database connectivity) | Public |
| POST | `/api/v1/auth/register` | Register and sign in | Public. Rate limited. |
| POST | `/api/v1/auth/login` | Sign in | Public. Rate limited. |
| POST | `/api/v1/auth/logout` | Sign out (clears the cookie) | Public |
| GET | `/api/v1/auth/me` | Current session user (basic fields) | Any signed-in user |
| GET | `/api/v1/auth/session` | Session check: the user, or `null` when signed out (always 200) | Public |
| GET | `/api/v1/users/me` | My full profile | Any signed-in user |
| PATCH | `/api/v1/users/me` | Update my profile | Any signed-in user |
| GET | `/api/v1/users/me/tasks` | Tasks assigned to me across all projects | Any signed-in user |
| PUT | `/api/v1/users/me/skills/{skillId}` | Add a skill to my profile or change its proficiency | Any signed-in user |
| DELETE | `/api/v1/users/me/skills/{skillId}` | Remove a skill from my profile | Any signed-in user |
| GET | `/api/v1/users` | Explore members | Any signed-in user |
| GET | `/api/v1/users/{id}` | Public profile of a member | Any signed-in user |
| GET | `/api/v1/skills` | Skill catalogue | Any signed-in user |
| POST | `/api/v1/skills` | Add a skill to the catalogue | Signed-in ADMIN only |
| GET | `/api/v1/projects` | Explore projects | Any signed-in user |
| POST | `/api/v1/projects` | Create a project | Signed-in ADMIN or LEADER (global role) |
| GET | `/api/v1/projects/{id}` | Project details | Any signed-in user for public projects; members and admins for private ones |
| PATCH | `/api/v1/projects/{id}` | Update a project | The project leader or an admin |
| DELETE | `/api/v1/projects/{id}` | Delete a project | The project leader or an admin |
| GET | `/api/v1/projects/{id}/candidates` | Suggested teammates ranked by match score | The project leader or an admin |
| GET | `/api/v1/projects/{id}/analytics` | Project progress, skill coverage and team performance | Project members and admins. Private projects return 404 to non-members. `team.performance` and `invitations` are included only for the leader and admins. |
| GET | `/api/v1/projects/{id}/members` | Team members with skills | Project members and admins. Private projects return 404 to non-members. |
| DELETE | `/api/v1/projects/{id}/members/{userId}` | Remove a member, or leave the project | The project leader or an admin (anyone), or a member removing themselves |
| PATCH | `/api/v1/projects/{id}/members/{userId}/role` | Change a member's project role | The project leader or an admin |
| POST | `/api/v1/projects/{id}/transfer-leadership` | Transfer project leadership to another member | The project leader or an admin |
| GET | `/api/v1/projects/{id}/invitations` | List a project's invitations | The project leader or an admin |
| POST | `/api/v1/projects/{id}/invitations` | Invite a user to the project | The project leader or an admin |
| DELETE | `/api/v1/projects/{id}/invitations/{invitationId}` | Cancel a pending invitation | The project leader or an admin |
| GET | `/api/v1/invitations` | Invitations I received | Any signed-in user |
| POST | `/api/v1/invitations/{id}/accept` | Accept an invitation (joins the project as MEMBER) | The invitation receiver |
| POST | `/api/v1/invitations/{id}/reject` | Decline an invitation | The invitation receiver |
| POST | `/api/v1/projects/{id}/join-requests` | Ask to join a public project (optional `message`) | Any signed-in user except admins and existing members. 409 while a request or invitation is pending. |
| GET | `/api/v1/projects/{id}/join-requests` | A project's join requests, each with the applicant's skill `match` | The project leader or an admin |
| POST | `/api/v1/projects/{id}/join-requests/{requestId}/accept` | Accept (adds the user as MEMBER) | The project leader or an admin |
| POST | `/api/v1/projects/{id}/join-requests/{requestId}/reject` | Decline | The project leader or an admin |
| GET | `/api/v1/join-requests` | My join requests with their status | Any signed-in user |
| DELETE | `/api/v1/join-requests/{requestId}` | Withdraw my pending request | The user who sent it |
| GET | `/api/v1/users/me/recommendations` | Recommended projects for my skills, and team gaps (missing skills and people who have them) for projects I lead | Any signed-in user |
| GET | `/api/v1/search?q=` | Global search: projects, people and tasks I may see | Any signed-in user |
| GET | `/api/v1/projects/{id}/tasks` | Project task board | Project members and admins. Private projects return 404 to non-members. |
| POST | `/api/v1/projects/{id}/tasks` | Create a task | The project leader or an admin |
| GET | `/api/v1/projects/{id}/tasks/{taskId}` | Task details | Project members and admins. Private projects return 404 to non-members. |
| PATCH | `/api/v1/projects/{id}/tasks/{taskId}` | Update a task | The project leader or an admin (any field); the assignee (status only) |
| DELETE | `/api/v1/projects/{id}/tasks/{taskId}` | Delete a task | The project leader or an admin |
| GET | `/api/v1/projects/{id}/tasks/{taskId}/comments` | Task discussion, oldest first | Project members and admins |
| POST | `/api/v1/projects/{id}/tasks/{taskId}/comments` | Comment, with `mentions: [userId]` (only project members are kept; they get a MENTION notification) | Project members and admins |
| DELETE | `/api/v1/projects/{id}/tasks/{taskId}/comments/{commentId}` | Delete a comment | The author, the project leader or an admin |
| GET | `/api/v1/projects/{id}/messages` | Chat history (cursor pagination) | Project members and admins. Private projects return 404 to non-members. |
| POST | `/api/v1/projects/{id}/messages` | Send a message (REST alternative to the message:send socket event) | Project members and admins. Private projects return 404 to non-members. |
| GET | `/api/v1/projects/{id}/attachments` | Project files | Project members and admins. Private projects return 404 to non-members. |
| POST | `/api/v1/projects/{id}/attachments` | Upload a file | Project members and admins. Private projects return 404 to non-members. |
| DELETE | `/api/v1/projects/{id}/attachments/{attachmentId}` | Delete a file | The uploader, the project leader or an admin |
| GET | `/api/v1/notifications` | My notifications, newest first | Any signed-in user |
| PATCH | `/api/v1/notifications/read-all` | Mark all my notifications as read | Any signed-in user |
| PATCH | `/api/v1/notifications/{id}/read` | Mark one notification as read | The notification owner |
| GET | `/api/v1/analytics/me` | My dashboard: own task summary, upcoming deadlines, projects, invitations, notifications | Any signed-in user |
| GET | `/api/v1/analytics/projects` | Progress of every project I lead | Any signed-in user (returns only projects where they are the leader) |
| GET | `/api/v1/admin/stats` | Platform-wide statistics | Signed-in ADMIN only |
| GET | `/api/v1/admin/users` | List all users (with emails) | Signed-in ADMIN only |
| PATCH | `/api/v1/admin/users/{id}/role` | Change a user's global role | Signed-in ADMIN only. Cannot change their own role. |
| DELETE | `/api/v1/admin/users/{id}` | Delete a user | Signed-in ADMIN only. Cannot delete themselves. |

## Socket.IO (real-time)

Connect to the backend URL with credentials so the `token` cookie is sent. The connection is refused (`connect_error` with message `Not authenticated`) without a valid session, and refused for origins not in `CLIENT_URL`.

```js
import { io } from 'socket.io-client';
const socket = io(API_URL, { withCredentials: true });
socket.on('connect_error', (err) => console.log(err.message)); // "Not authenticated"
```

On connection, every user automatically joins a personal room, so notifications arrive without any further call. To receive a project's chat and task events, join the project's room.

### Events the client sends

| Event | Payload | Acknowledgement (callback) |
| --- | --- | --- |
| `project:join` | `projectId` (number) | `{ ok: true }` or `{ ok: false, message }` (not a member, invalid id, not found) |
| `project:leave` | `projectId` (number) | none |
| `message:send` | `{ projectId, content }` (content 1 to 2000 characters) | `{ ok: true }` or `{ ok: false, message }` (`Invalid input`, not a member) |

`message:send` saves the message exactly like `POST /projects/:id/messages`; either can be used.

### Events the server sends

| Event | Sent to | Payload |
| --- | --- | --- |
| `notification:new` | the recipient's personal room | a Notification, the same shape as items of `GET /notifications` |
| `message:new` | project room | a Message: `{ id, projectId, content, createdAt, sender: { id, name } or null }` |
| `task:created` | project room | a Task, the same shape as `GET /projects/:id/tasks/:taskId` |
| `task:updated` | project room | a Task |
| `task:deleted` | project room | `{ id }` |
| `member:removed` | project room | `{ userId }` (the removed user is also taken out of the room) |
| `member:added` | project room | `{ userId }` (a join request was accepted) |
| `task:comment` | project room | a task comment: `{ id, taskId, body, mentions, createdAt, author }` |
| `task:comment-deleted` | project room | `{ id, taskId }` |
| `project:leader-changed` | project room | `{ projectId, previousLeaderId, leaderId }` |

Chat notifications are collapsed: while a user has an unread `MESSAGE` notification for a project, further messages in that project do not create new notifications (users inside the chat still receive every `message:new`). Once it is read, the next message creates a new one.

## Background job

Deadline reminders: every `REMINDER_INTERVAL_MINUTES` (default 60), assignees of unfinished tasks due within 24 hours receive one `TASK_DEADLINE` notification per task. Changing a task's deadline re-arms its reminder. Set `DISABLE_JOBS=true` to turn the in-process scheduler off and run `npm run jobs:reminders` from a platform cron job instead.
