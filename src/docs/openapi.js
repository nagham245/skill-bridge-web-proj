// OpenAPI 3.0 description of the SkillBridge REST API.
// Served at /api/docs (Swagger UI) and /api/docs/openapi.json.
// Socket.IO events are described in docs/API.md (OpenAPI cannot describe them).

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const arr = (items) => ({ type: 'array', items });
const obj = (properties, required) => ({ type: 'object', properties, ...(required && { required }) });
const str = (extra = {}) => ({ type: 'string', ...extra });
const int = (extra = {}) => ({ type: 'integer', ...extra });
const bool = { type: 'boolean' };
const num = { type: 'number' };
const date = { type: 'string', format: 'date-time' };
const nullable = (schema) => ({ ...schema, nullable: true });
const enumOf = (values, extra = {}) => ({ type: 'string', enum: values, ...extra });

const ROLE = ['ADMIN', 'LEADER', 'MEMBER'];
const PROFICIENCY = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const AVAILABILITY = ['FULL_TIME', 'PART_TIME', 'WEEKENDS', 'FLEXIBLE'];
const PROJECT_STATUS = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'];
const VISIBILITY = ['PUBLIC', 'PRIVATE'];
const PROJECT_ROLE = ['LEADER', 'MEMBER'];
const INVITATION_STATUS = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];
const TASK_STATUS = ['TODO', 'IN_PROGRESS', 'DONE'];
const TASK_PRIORITY = ['LOW', 'MEDIUM', 'HIGH'];
const NOTIFICATION_TYPE = [
  'INVITATION',
  'INVITATION_RESPONSE',
  'TASK_ASSIGNED',
  'TASK_UPDATED',
  'MESSAGE',
  'MEMBER_REMOVED',
  'ROLE_CHANGED',
  'TASK_DEADLINE',
  'JOIN_REQUEST',
  'JOIN_REQUEST_RESPONSE',
  'MENTION',
  'TASK_COMMENT',
];

// ---------- reusable parameters ----------

const path = (name, description) => ({ name, in: 'path', required: true, description, schema: int({ minimum: 1 }) });
const query = (name, schema, description) => ({ name, in: 'query', required: false, description, schema });
const page = query('page', int({ minimum: 1, default: 1 }), 'Page number, starting at 1');
const limit = (max, def) => query('limit', int({ minimum: 1, maximum: max, default: def }), `Items per page (max ${max})`);
const P = {
  id: path('id', 'Project id'),
  userIdParam: path('id', 'User id'),
  taskId: path('taskId', 'Task id'),
  userId: path('userId', 'User id of the project member'),
  invitationId: path('invitationId', 'Invitation id'),
  attachmentId: path('attachmentId', 'Attachment id'),
  skillId: path('skillId', 'Skill id'),
  notificationId: path('id', 'Notification id'),
  invitationIdParam: path('id', 'Invitation id'),
  requestId: path('requestId', 'Join request id'),
  commentId: path('commentId', 'Comment id'),
};

// ---------- responses ----------

const json = (schema) => ({ 'application/json': { schema } });
const ok = (data, description = 'Success') => ({
  description,
  content: json(obj({ success: { type: 'boolean', example: true }, ...(data && { data }) }, ['success'])),
});
const okPaged = (data, description = 'Success') => ({
  description,
  content: json(obj({ success: { type: 'boolean', example: true }, data, pagination: ref('Pagination') })),
});
const okMessage = (example) => ({
  description: 'Success',
  content: json(obj({ success: { type: 'boolean', example: true }, message: str({ example }) })),
});
const err = (description) => ({ description, content: json(ref('Error')) });
const E = {
  400: { description: 'Validation failed or invalid request', content: json(ref('ValidationError')) },
  401: err('Not authenticated: missing, invalid or expired session cookie'),
  403: err('Authenticated but not allowed (role or project permission), or request origin not allowed'),
  404: err('Resource not found (private projects also return 404 to outsiders)'),
  409: err('Conflict with the current state (duplicate, already responded, still in use)'),
  413: err('File is too large (max 5 MB)'),
  429: err('Too many attempts (20 per 15 minutes)'),
  502: err('Cloud file storage failed'),
  503: err('File storage is not configured on the server'),
};

// operation builder: documents who may call it in the description
function op({ tag, summary, access, description = '', params = [], body, bodyRequired = true, responses, errors = [], multipart }) {
  const auth = access !== 'Public';
  const operation = {
    tags: [tag],
    summary,
    description: `**Access:** ${access}${description ? `\n\n${description}` : ''}`,
    parameters: params,
    responses: { ...responses },
  };
  if (!auth) operation.security = [];
  if (body) operation.requestBody = { required: bodyRequired, content: json(body) };
  if (multipart) operation.requestBody = { required: true, content: { 'multipart/form-data': { schema: multipart } } };
  const codes = [...(auth ? [401] : []), ...errors];
  for (const code of codes) operation.responses[code] = E[code];
  return operation;
}

// ---------- schemas ----------

const schemas = {
  Error: obj({ success: { type: 'boolean', example: false }, message: str({ example: 'Project not found' }) }),
  ValidationError: obj({
    success: { type: 'boolean', example: false },
    message: str({ example: 'Validation failed' }),
    errors: arr(obj({ field: str({ example: 'email' }), message: str({ example: 'Invalid email address' }) })),
  }),
  Pagination: obj({ page: int({ example: 1 }), limit: int({ example: 10 }), total: int({ example: 42 }), totalPages: int({ example: 5 }) }),
  UserBasic: obj({ id: int(), name: str() }),
  AuthUser: obj({ id: int(), name: str(), email: str({ format: 'email' }), role: enumOf(ROLE) }),
  Skill: obj({ id: int(), name: str({ example: 'Python' }), category: nullable(str({ example: 'Programming' })) }),
  UserSkill: obj({ proficiency: enumOf(PROFICIENCY), skill: ref('Skill') }),
  PublicUser: obj({
    id: int(),
    name: str(),
    role: enumOf(ROLE),
    bio: nullable(str()),
    availability: nullable(enumOf(AVAILABILITY)),
    interests: arr(str({ example: 'ai' })),
    createdAt: date,
    skills: arr(ref('UserSkill')),
  }),
  OwnUser: { allOf: [ref('PublicUser'), obj({ email: str({ format: 'email' }) })] },
  AdminUser: obj({ id: int(), name: str(), email: str(), role: enumOf(ROLE), createdAt: date }),
  Match: obj({
    score: int({ minimum: 0, maximum: 100, example: 75 }),
    matchedCount: int({ example: 3 }),
    totalRequired: int({ example: 4 }),
    matched: arr(str()),
    missing: arr(str()),
    explanation: str({ example: '3 of 4 required skills matched' }),
  }),
  Project: obj({
    id: int(),
    title: str(),
    description: str(),
    category: nullable(str()),
    status: enumOf(PROJECT_STATUS),
    visibility: enumOf(VISIBILITY),
    createdAt: date,
    updatedAt: date,
    leader: ref('UserBasic'),
    skills: arr(obj({ requiredLevel: enumOf(PROFICIENCY), skill: ref('Skill') })),
    memberCount: int(),
    match: { ...ref('Match'), description: "The current user's match against this project's required skills" },
  }),
  ProjectDetail: {
    allOf: [
      ref('Project'),
      obj({
        members: arr(obj({ projectRole: enumOf(PROJECT_ROLE), joinedAt: date, user: ref('UserBasic') })),
        viewer: obj({
          projectRole: nullable(enumOf(PROJECT_ROLE)),
          canManage: { type: 'boolean', description: 'True for the project leader and admins' },
        }),
      }),
    ],
  },
  Candidate: obj({
    id: int(),
    name: str(),
    bio: nullable(str()),
    availability: nullable(enumOf(AVAILABILITY)),
    interests: arr(str()),
    skills: arr(ref('UserSkill')),
    match: ref('Match'),
  }),
  Member: obj({
    projectRole: enumOf(PROJECT_ROLE),
    joinedAt: date,
    user: obj({ id: int(), name: str(), bio: nullable(str()), availability: nullable(enumOf(AVAILABILITY)), skills: arr(ref('UserSkill')) }),
  }),
  MemberBasic: obj({ projectRole: enumOf(PROJECT_ROLE), joinedAt: date, user: ref('UserBasic') }),
  Invitation: obj({
    id: int(),
    status: enumOf(INVITATION_STATUS),
    message: nullable(str()),
    createdAt: date,
    respondedAt: nullable(date),
    project: obj({ id: int(), title: str(), category: nullable(str()) }),
    sender: ref('UserBasic'),
    receiver: ref('UserBasic'),
  }),
  Task: obj({
    id: int(),
    projectId: int(),
    title: str(),
    description: nullable(str()),
    status: enumOf(TASK_STATUS),
    priority: enumOf(TASK_PRIORITY),
    deadline: nullable(date),
    assignedToId: nullable(int()),
    createdAt: date,
    updatedAt: date,
    assignee: nullable(ref('UserBasic')),
    createdBy: nullable(ref('UserBasic')),
  }),
  MyTask: {
    allOf: [ref('Task'), obj({ project: obj({ id: int(), title: str(), status: enumOf(PROJECT_STATUS) }) })],
  },
  Message: obj({
    id: int(),
    projectId: int(),
    content: str(),
    createdAt: date,
    sender: nullable({ ...ref('UserBasic'), description: 'null when the sender account was deleted' }),
  }),
  Notification: obj({
    id: int(),
    userId: int(),
    type: enumOf(NOTIFICATION_TYPE),
    message: str({ example: 'Leader Demo invited you to join "StudyBuddy"' }),
    link: nullable(str({ example: '/invitations', description: 'Suggested frontend route' })),
    isRead: bool,
    createdAt: date,
  }),
  Attachment: obj({
    id: int(),
    projectId: int(),
    fileName: str(),
    fileUrl: str({ format: 'uri', description: 'Cloudinary HTTPS URL' }),
    mimeType: str(),
    size: int({ description: 'Bytes' }),
    createdAt: date,
    uploadedBy: nullable(ref('UserBasic')),
  }),
  StatusCounts: obj(Object.fromEntries(TASK_STATUS.map((s) => [s, int()]))),
  TaskSummary: obj({
    total: int(),
    byStatus: ref('StatusCounts'),
    overdue: int({ description: 'Not DONE and deadline in the past' }),
    dueNext7Days: int(),
    completionRate: { ...num, description: 'Percent of tasks DONE, one decimal', example: 66.7 },
  }),
  MyDashboard: obj({
    tasks: ref('TaskSummary'),
    upcomingTasks: arr(obj({ id: int(), title: str(), status: enumOf(TASK_STATUS), priority: enumOf(TASK_PRIORITY), deadline: date, project: ref('UserBasic') })),
    projects: obj({ memberOf: int(), leading: int() }),
    pendingInvitations: int(),
    unreadNotifications: int(),
  }),
  LedProjectsAnalytics: obj({
    summary: obj({ projects: int(), tasks: int(), overdueTasks: int(), completionRate: num }),
    projects: arr(
      obj({
        id: int(),
        title: str(),
        status: enumOf(PROJECT_STATUS),
        memberCount: int(),
        pendingInvitations: int(),
        tasks: obj({ total: int(), byStatus: ref('StatusCounts'), overdue: int(), completionRate: num }),
      })
    ),
  }),
  ProjectAnalytics: obj({
    project: obj({ id: int(), title: str(), status: enumOf(PROJECT_STATUS) }),
    tasks: {
      allOf: [
        ref('TaskSummary'),
        obj({ byPriority: obj(Object.fromEntries(TASK_PRIORITY.map((p) => [p, int()]))), unassigned: int() }),
      ],
    },
    team: obj({
      memberCount: int(),
      performance: {
        description: 'Leader and admins only',
        ...arr(
          obj({
            userId: int(),
            name: str(),
            projectRole: enumOf(PROJECT_ROLE),
            assigned: int(),
            byStatus: ref('StatusCounts'),
            overdue: int(),
            completionRate: num,
          })
        ),
      },
    }),
    skills: obj({
      required: int(),
      covered: int({ description: 'Required skills that at least one member has at the required level or higher' }),
      coverageRate: num,
      details: arr(obj({ skillId: int(), name: str(), requiredLevel: enumOf(PROFICIENCY), covered: bool, coveredBy: arr(ref('UserBasic')) })),
    }),
    activity: obj({ messages: int(), messagesLast7Days: int(), attachments: int() }),
    invitations: { description: 'Leader and admins only', ...obj(Object.fromEntries(INVITATION_STATUS.map((s) => [s, int()]))) },
  }),
  PlatformStats: obj({
    users: obj({ total: int(), byRole: obj(Object.fromEntries(ROLE.map((r) => [r, int()]))), newLast30Days: int() }),
    projects: obj({
      total: int(),
      byStatus: obj(Object.fromEntries(PROJECT_STATUS.map((s) => [s, int()]))),
      byVisibility: obj({ PUBLIC: int(), PRIVATE: int() }),
      newLast30Days: int(),
    }),
    tasks: obj({ total: int(), byStatus: ref('StatusCounts'), overdue: int(), completionRate: num }),
    invitations: obj({
      total: int(),
      byStatus: obj(Object.fromEntries(INVITATION_STATUS.map((s) => [s, int()]))),
      acceptanceRate: { ...num, description: 'ACCEPTED / (ACCEPTED + REJECTED), percent' },
    }),
    messages: obj({ total: int(), last30Days: int() }),
    attachments: obj({ total: int(), totalSizeBytes: int() }),
    skills: obj({
      total: int(),
      mostCommonAmongUsers: arr(obj({ skillId: int(), name: str(), count: int() })),
      mostRequiredByProjects: arr(obj({ skillId: int(), name: str(), count: int() })),
    }),
    generatedAt: date,
  }),
};

// ---------- request bodies ----------

const requiredSkill = obj({ skillId: int(), requiredLevel: enumOf(PROFICIENCY, { default: 'BEGINNER' }) }, ['skillId']);
const B = {
  register: obj(
    {
      name: str({ minLength: 2, maxLength: 100 }),
      email: str({ format: 'email' }),
      password: str({ minLength: 8, maxLength: 72 }),
      role: enumOf(['MEMBER', 'LEADER'], { default: 'MEMBER' }),
    },
    ['name', 'email', 'password']
  ),
  login: obj({ email: str({ format: 'email', example: 'leader@skillbridge.com' }), password: str({ example: 'Leader12345' }) }, ['email', 'password']),
  profile: {
    ...obj({
      name: str({ minLength: 2, maxLength: 100 }),
      bio: nullable(str({ maxLength: 500 })),
      availability: nullable(enumOf(AVAILABILITY)),
      interests: { ...arr(str({ maxLength: 40 })), maxItems: 15, description: 'Stored lower-case and de-duplicated' },
    }),
    description: 'At least one field. Unknown fields are rejected.',
  },
  proficiency: obj({ proficiency: enumOf(PROFICIENCY, { default: 'BEGINNER' }) }),
  skill: obj({ name: str({ maxLength: 50 }), category: str({ maxLength: 50 }) }, ['name']),
  createProject: obj(
    {
      title: str({ minLength: 3, maxLength: 120 }),
      description: str({ minLength: 10, maxLength: 2000 }),
      category: str({ maxLength: 50 }),
      visibility: enumOf(VISIBILITY, { default: 'PUBLIC' }),
      skills: { ...arr(requiredSkill), maxItems: 15, description: 'Required skills, no duplicates' },
    },
    ['title', 'description']
  ),
  updateProject: {
    ...obj({
      title: str({ minLength: 3, maxLength: 120 }),
      description: str({ minLength: 10, maxLength: 2000 }),
      category: nullable(str({ maxLength: 50 })),
      status: enumOf(PROJECT_STATUS),
      visibility: enumOf(VISIBILITY),
      skills: { ...arr(requiredSkill), maxItems: 15, description: 'Replaces the whole required-skill list' },
    }),
    description: 'At least one field. Leadership is changed with transfer-leadership, not here.',
  },
  invite: obj({ receiverId: int(), message: str({ maxLength: 300 }) }, ['receiverId']),
  role: obj({ projectRole: enumOf(PROJECT_ROLE) }, ['projectRole']),
  transfer: obj({ userId: int({ description: 'An existing member of the project' }) }, ['userId']),
  createTask: obj(
    {
      title: str({ minLength: 2, maxLength: 150 }),
      description: nullable(str({ maxLength: 2000 })),
      deadline: nullable(date),
      assignedToId: nullable(int({ description: 'Must be a project member' })),
      priority: enumOf(TASK_PRIORITY, { default: 'MEDIUM' }),
      status: enumOf(TASK_STATUS, { default: 'TODO' }),
    },
    ['title']
  ),
  updateTask: {
    ...obj({
      title: str({ minLength: 2, maxLength: 150 }),
      description: nullable(str({ maxLength: 2000 })),
      deadline: nullable(date),
      assignedToId: nullable(int()),
      priority: enumOf(TASK_PRIORITY),
      status: enumOf(TASK_STATUS),
    }),
    description: 'At least one field. The assignee (non-leader) may only send `status`.',
  },
  message: obj({ content: str({ minLength: 1, maxLength: 2000 }) }, ['content']),
  adminRole: obj({ role: enumOf(ROLE) }, ['role']),
};

const ACCESS = {
  public: 'Public',
  user: 'Any signed-in user',
  admin: 'Signed-in ADMIN only',
  creator: 'Signed-in ADMIN or LEADER (global role)',
  member: 'Project members and admins. Private projects return 404 to non-members.',
  leader: 'The project leader or an admin',
};

// ---------- paths ----------

const JOIN_REQUEST = obj({
  id: int(),
  status: enumOf(INVITATION_STATUS),
  message: nullable(str()),
  createdAt: date,
  respondedAt: nullable(date),
  project: obj({ id: int(), title: str(), category: nullable(str()), status: enumOf(PROJECT_STATUS) }),
  user: obj({ id: int(), name: str(), availability: nullable(enumOf(AVAILABILITY)), skills: arr(obj({ proficiency: enumOf(PROFICIENCY), skill: obj({ id: int(), name: str(), category: nullable(str()) }) })) }),
});
const COMMENT = obj({ id: int(), taskId: int(), body: str(), mentions: arr(int()), createdAt: date, author: nullable(obj({ id: int(), name: str() })) });

const paths = {
  '/api/health': {
    get: op({
      tag: 'System',
      summary: 'Health check (database connectivity)',
      access: ACCESS.public,
      responses: {
        200: { description: 'Healthy', content: json(obj({ status: str({ example: 'ok' }), database: str({ example: 'connected' }), uptime: num, timestamp: date })) },
        503: { description: 'Database unreachable', content: json(obj({ status: str({ example: 'error' }), database: str({ example: 'disconnected' }) })) },
      },
    }),
  },

  // ----- auth -----
  '/api/v1/auth/register': {
    post: op({
      tag: 'Auth',
      summary: 'Register and sign in',
      access: `${ACCESS.public}. Rate limited.`,
      description: 'Creates a MEMBER (default) or LEADER account and sets the `token` HTTP-only cookie. ADMIN cannot self-register.',
      body: B.register,
      responses: { 201: ok(obj({ user: ref('AuthUser') }), 'Registered; session cookie set') },
      errors: [400, 409, 429],
    }),
  },
  '/api/v1/auth/login': {
    post: op({
      tag: 'Auth',
      summary: 'Sign in',
      access: `${ACCESS.public}. Rate limited.`,
      description: 'Sets the `token` HTTP-only cookie. Wrong email and wrong password return the same 401 message.',
      body: B.login,
      responses: { 200: ok(obj({ user: ref('AuthUser') }), 'Signed in; session cookie set') },
      errors: [400, 429],
    }),
  },
  '/api/v1/auth/logout': {
    post: op({ tag: 'Auth', summary: 'Sign out (clears the cookie)', access: ACCESS.public, responses: { 200: okMessage('Logged out') } }),
  },
  '/api/v1/auth/me': {
    get: op({
      tag: 'Auth',
      summary: 'Current session user (basic fields)',
      access: ACCESS.user,
      description: 'For the full profile with skills and interests use GET /users/me.',
      responses: { 200: ok(obj({ user: obj({ id: int(), name: str(), email: str(), role: enumOf(ROLE), bio: nullable(str()), availability: nullable(enumOf(AVAILABILITY)), createdAt: date }) })) },
    }),
  },
  '/api/v1/auth/session': {
    get: op({
      tag: 'Auth',
      summary: 'Session check for the frontend',
      access: ACCESS.public,
      description: 'Always 200: the signed-in user, or null when there is no valid session cookie.',
      responses: { 200: ok(obj({ user: nullable(obj({ id: int(), name: str(), email: str(), role: enumOf(ROLE) })) })) },
    }),
  },

  // ----- users -----
  '/api/v1/users/me': {
    get: op({ tag: 'Users', summary: 'My full profile', access: ACCESS.user, responses: { 200: ok(obj({ user: ref('OwnUser') })) } }),
    patch: op({ tag: 'Users', summary: 'Update my profile', access: ACCESS.user, body: B.profile, responses: { 200: ok(obj({ user: ref('OwnUser') })) }, errors: [400] }),
  },
  '/api/v1/users/me/tasks': {
    get: op({
      tag: 'Users',
      summary: 'Tasks assigned to me across all projects',
      access: ACCESS.user,
      params: [
        page,
        limit(100, 20),
        query('status', enumOf(TASK_STATUS)),
        query('priority', enumOf(TASK_PRIORITY)),
        query('projectId', int(), 'Only this project'),
        query('search', str(), 'Title contains (case-insensitive)'),
        query('overdue', enumOf(['true', 'false']), 'Only unfinished tasks past their deadline'),
        query('sort', enumOf(['deadline', 'newest', 'priority'], { default: 'deadline' }), 'deadline = nearest first, no deadline last'),
      ],
      responses: { 200: okPaged(obj({ tasks: arr(ref('MyTask')) })) },
      errors: [400],
    }),
  },
  '/api/v1/users/me/skills/{skillId}': {
    put: op({
      tag: 'Users',
      summary: 'Add a skill to my profile or change its proficiency',
      access: ACCESS.user,
      params: [P.skillId],
      body: B.proficiency,
      bodyRequired: false,
      responses: { 200: ok(obj({ userSkill: ref('UserSkill') })) },
      errors: [400, 404],
    }),
    delete: op({ tag: 'Users', summary: 'Remove a skill from my profile', access: ACCESS.user, params: [P.skillId], responses: { 200: okMessage('Skill removed') }, errors: [400, 404] }),
  },
  '/api/v1/users': {
    get: op({
      tag: 'Users',
      summary: 'Explore members',
      access: ACCESS.user,
      description: 'Admins and the current user are excluded. Emails are never returned.',
      params: [
        page,
        limit(50, 10),
        query('search', str(), 'Name or bio contains'),
        query('skills', str({ example: '1,3' }), 'Comma-separated skill ids (max 10); the member must have ALL of them'),
        query('availability', enumOf(AVAILABILITY)),
        query('interest', str(), 'Exact interest tag (case-insensitive)'),
      ],
      responses: { 200: okPaged(obj({ members: arr(ref('PublicUser')) })) },
      errors: [400],
    }),
  },
  '/api/v1/users/{id}': {
    get: op({ tag: 'Users', summary: 'Public profile of a member', access: ACCESS.user, params: [P.userIdParam], responses: { 200: ok(obj({ user: ref('PublicUser') })) }, errors: [400, 404] }),
  },

  // ----- skills -----
  '/api/v1/skills': {
    get: op({
      tag: 'Skills',
      summary: 'Skill catalogue',
      access: ACCESS.user,
      params: [query('category', str()), query('search', str(), 'Name contains')],
      responses: { 200: ok(obj({ skills: arr(ref('Skill')) })) },
    }),
    post: op({ tag: 'Skills', summary: 'Add a skill to the catalogue', access: ACCESS.admin, body: B.skill, responses: { 201: ok(obj({ skill: ref('Skill') })) }, errors: [400, 403, 409] }),
  },

  // ----- projects -----
  '/api/v1/projects': {
    get: op({
      tag: 'Projects',
      summary: 'Explore projects',
      access: ACCESS.user,
      description: 'Non-admins see public projects plus private projects they belong to. Each project includes the caller\'s match score.',
      params: [
        page,
        limit(50, 10),
        query('search', str(), 'Title or description contains'),
        query('category', str(), 'Exact category (case-insensitive)'),
        query('status', enumOf(PROJECT_STATUS)),
        query('skills', str({ example: '1,3' }), 'Comma-separated skill ids (max 10); project requires at least one'),
        query('mine', enumOf(['true', 'false']), 'Only projects I am a member of'),
      ],
      responses: { 200: okPaged(obj({ projects: arr(ref('Project')) })) },
      errors: [400],
    }),
    post: op({
      tag: 'Projects',
      summary: 'Create a project',
      access: ACCESS.creator,
      description: 'The creator becomes the project leader and its first member.',
      body: B.createProject,
      responses: { 201: ok(obj({ project: ref('Project') })) },
      errors: [400, 403],
    }),
  },
  '/api/v1/projects/{id}': {
    get: op({ tag: 'Projects', summary: 'Project details', access: 'Any signed-in user for public projects; members and admins for private ones', params: [P.id], responses: { 200: ok(obj({ project: ref('ProjectDetail') })) }, errors: [400, 404] }),
    patch: op({ tag: 'Projects', summary: 'Update a project', access: ACCESS.leader, params: [P.id], body: B.updateProject, responses: { 200: ok(obj({ project: ref('Project') })) }, errors: [400, 403, 404] }),
    delete: op({
      tag: 'Projects',
      summary: 'Delete a project',
      access: ACCESS.leader,
      description: 'Deletes its members, invitations, tasks, messages and attachments, and removes stored files from Cloudinary.',
      params: [P.id],
      responses: { 200: okMessage('Project deleted') },
      errors: [400, 403, 404],
    }),
  },
  '/api/v1/projects/{id}/candidates': {
    get: op({
      tag: 'Projects',
      summary: 'Suggested teammates ranked by match score',
      access: ACCESS.leader,
      description: 'Users (not admins, not already members) who have at least one required skill, sorted by score then name.',
      params: [P.id, page, limit(50, 10), query('minScore', int({ minimum: 0, maximum: 100, default: 0 }))],
      responses: { 200: okPaged(obj({ candidates: arr(ref('Candidate')) })) },
      errors: [400, 403, 404],
    }),
  },
  '/api/v1/projects/{id}/analytics': {
    get: op({
      tag: 'Analytics',
      summary: 'Project progress, skill coverage and team performance',
      access: `${ACCESS.member} \`team.performance\` and \`invitations\` are included only for the leader and admins.`,
      params: [P.id],
      responses: { 200: ok(ref('ProjectAnalytics')) },
      errors: [400, 403, 404],
    }),
  },

  // ----- team -----
  '/api/v1/projects/{id}/members': {
    get: op({ tag: 'Team', summary: 'Team members with skills', access: ACCESS.member, params: [P.id], responses: { 200: ok(obj({ members: arr(ref('Member')) })) }, errors: [400, 403, 404] }),
  },
  '/api/v1/projects/{id}/members/{userId}': {
    delete: op({
      tag: 'Team',
      summary: 'Remove a member, or leave the project',
      access: 'The project leader or an admin (anyone), or a member removing themselves',
      description: 'The leader cannot be removed (transfer leadership first). Tasks assigned to the member become unassigned.',
      params: [P.id, P.userId],
      responses: { 200: okMessage('Member removed') },
      errors: [400, 403, 404],
    }),
  },
  '/api/v1/projects/{id}/members/{userId}/role': {
    patch: op({
      tag: 'Team',
      summary: "Change a member's project role",
      access: ACCESS.leader,
      description:
        'A project has exactly one LEADER. Setting `LEADER` transfers leadership to this member (the previous leader becomes MEMBER). ' +
        'Setting the current leader to `MEMBER` is rejected with 400: transfer leadership instead. Setting a MEMBER to `MEMBER` is a no-op.',
      params: [P.id, P.userId],
      body: B.role,
      responses: { 200: ok(obj({ members: arr(ref('MemberBasic')), member: ref('MemberBasic') }), 'Leadership transferred (members) or role unchanged (member)') },
      errors: [400, 403, 404, 409],
    }),
  },
  '/api/v1/projects/{id}/transfer-leadership': {
    post: op({
      tag: 'Team',
      summary: 'Transfer project leadership to another member',
      access: ACCESS.leader,
      description: 'Updates Project.leaderId and both members\' projectRole in one transaction, notifies the new leader (and the old leader when an admin acts), and emits `project:leader-changed`.',
      params: [P.id],
      body: B.transfer,
      responses: { 200: ok(obj({ members: arr(ref('MemberBasic')) })) },
      errors: [400, 403, 404, 409],
    }),
  },
  '/api/v1/projects/{id}/invitations': {
    get: op({
      tag: 'Invitations',
      summary: "List a project's invitations",
      access: ACCESS.leader,
      params: [P.id, page, limit(50, 10), query('status', enumOf(INVITATION_STATUS))],
      responses: { 200: okPaged(obj({ invitations: arr(ref('Invitation')) })) },
      errors: [400, 403, 404],
    }),
    post: op({
      tag: 'Invitations',
      summary: 'Invite a user to the project',
      access: ACCESS.leader,
      description: 'Not allowed for completed/archived projects, yourself, admins or existing members. One active invitation per user and project; a declined or cancelled invitation can be sent again.',
      params: [P.id],
      body: B.invite,
      responses: { 201: ok(obj({ invitation: ref('Invitation') })) },
      errors: [400, 403, 404, 409],
    }),
  },
  '/api/v1/projects/{id}/invitations/{invitationId}': {
    delete: op({ tag: 'Invitations', summary: 'Cancel a pending invitation', access: ACCESS.leader, params: [P.id, P.invitationId], responses: { 200: ok(obj({ invitation: ref('Invitation') })) }, errors: [400, 403, 404, 409] }),
  },
  '/api/v1/invitations': {
    get: op({
      tag: 'Invitations',
      summary: 'Invitations I received',
      access: ACCESS.user,
      params: [page, limit(50, 10), query('status', enumOf(INVITATION_STATUS))],
      responses: { 200: okPaged(obj({ invitations: arr(ref('Invitation')) })) },
      errors: [400],
    }),
  },
  '/api/v1/invitations/{id}/accept': {
    post: op({ tag: 'Invitations', summary: 'Accept an invitation (joins the project as MEMBER)', access: 'The invitation receiver', params: [P.invitationIdParam], responses: { 200: ok(obj({ invitation: ref('Invitation') })) }, errors: [400, 404, 409] }),
  },
  '/api/v1/invitations/{id}/reject': {
    post: op({ tag: 'Invitations', summary: 'Decline an invitation', access: 'The invitation receiver', params: [P.invitationIdParam], responses: { 200: ok(obj({ invitation: ref('Invitation') })) }, errors: [400, 404, 409] }),
  },

  // ----- tasks -----
  '/api/v1/projects/{id}/tasks': {
    get: op({
      tag: 'Tasks',
      summary: 'Project task board',
      access: ACCESS.member,
      params: [
        P.id,
        page,
        limit(100, 20),
        query('status', enumOf(TASK_STATUS)),
        query('priority', enumOf(TASK_PRIORITY)),
        query('assignee', str({ example: 'me' }), '`me` or a user id'),
        query('search', str(), 'Title contains'),
        query('overdue', enumOf(['true', 'false'])),
        query('sort', enumOf(['newest', 'deadline', 'priority'], { default: 'newest' })),
      ],
      responses: { 200: okPaged(obj({ tasks: arr(ref('Task')) })) },
      errors: [400, 403, 404],
    }),
    post: op({ tag: 'Tasks', summary: 'Create a task', access: ACCESS.leader, params: [P.id], body: B.createTask, responses: { 201: ok(obj({ task: ref('Task') })) }, errors: [400, 403, 404] }),
  },
  '/api/v1/projects/{id}/tasks/{taskId}': {
    get: op({ tag: 'Tasks', summary: 'Task details', access: ACCESS.member, params: [P.id, P.taskId], responses: { 200: ok(obj({ task: ref('Task') })) }, errors: [400, 403, 404] }),
    patch: op({
      tag: 'Tasks',
      summary: 'Update a task',
      access: 'The project leader or an admin (any field); the assignee (status only)',
      description: 'Changing the deadline re-arms the deadline reminder.',
      params: [P.id, P.taskId],
      body: B.updateTask,
      responses: { 200: ok(obj({ task: ref('Task') })) },
      errors: [400, 403, 404],
    }),
    delete: op({ tag: 'Tasks', summary: 'Delete a task', access: ACCESS.leader, params: [P.id, P.taskId], responses: { 200: okMessage('Task deleted') }, errors: [400, 403, 404] }),
  },

  // ----- messages -----
  '/api/v1/projects/{id}/messages': {
    get: op({
      tag: 'Messages',
      summary: 'Chat history (cursor pagination)',
      access: ACCESS.member,
      description: 'Returns the newest `limit` messages, oldest first. To load older ones pass `before=pagination.nextBefore`.',
      params: [P.id, limit(100, 30), query('before', int(), 'Return messages with id lower than this')],
      responses: {
        200: {
          description: 'Success',
          content: json(obj({ success: bool, data: obj({ messages: arr(ref('Message')) }), pagination: obj({ limit: int(), hasMore: bool, nextBefore: nullable(int()) }) })),
        },
      },
      errors: [400, 403, 404],
    }),
    post: op({
      tag: 'Messages',
      summary: 'Send a message (REST alternative to the message:send socket event)',
      access: ACCESS.member,
      params: [P.id],
      body: B.message,
      responses: { 201: ok(obj({ message: ref('Message') })) },
      errors: [400, 403, 404],
    }),
  },

  // ----- attachments -----
  '/api/v1/projects/{id}/attachments': {
    get: op({ tag: 'Attachments', summary: 'Project files', access: ACCESS.member, params: [P.id, page, limit(50, 10)], responses: { 200: okPaged(obj({ attachments: arr(ref('Attachment')) })) }, errors: [400, 403, 404] }),
    post: op({
      tag: 'Attachments',
      summary: 'Upload a file',
      access: ACCESS.member,
      description: 'multipart/form-data with one field `file`. Max 5 MB. Allowed: PDF, PNG, JPG, WEBP, TXT, DOCX, PPTX, XLSX. The MIME type, extension and file content must agree.',
      params: [P.id],
      multipart: obj({ file: str({ format: 'binary' }) }, ['file']),
      responses: { 201: ok(obj({ attachment: ref('Attachment') })) },
      errors: [400, 403, 404, 413, 502, 503],
    }),
  },
  '/api/v1/projects/{id}/attachments/{attachmentId}': {
    delete: op({ tag: 'Attachments', summary: 'Delete a file', access: 'The uploader, the project leader or an admin', params: [P.id, P.attachmentId], responses: { 200: okMessage('File deleted') }, errors: [400, 403, 404] }),
  },

  // ----- notifications -----
  '/api/v1/notifications': {
    get: op({
      tag: 'Notifications',
      summary: 'My notifications, newest first',
      access: ACCESS.user,
      params: [page, limit(50, 20), query('unread', enumOf(['true', 'false']), 'Only unread')],
      responses: { 200: okPaged(obj({ notifications: arr(ref('Notification')), unreadCount: int() })) },
      errors: [400],
    }),
  },
  '/api/v1/notifications/read-all': {
    patch: op({ tag: 'Notifications', summary: 'Mark all my notifications as read', access: ACCESS.user, responses: { 200: ok(obj({ updated: int() })) } }),
  },
  '/api/v1/notifications/{id}/read': {
    patch: op({ tag: 'Notifications', summary: 'Mark one notification as read', access: 'The notification owner', params: [P.notificationId], responses: { 200: okMessage('Marked as read') }, errors: [400, 404] }),
  },

  // ----- analytics -----
  '/api/v1/analytics/me': {
    get: op({ tag: 'Analytics', summary: 'My dashboard: own task summary, upcoming deadlines, projects, invitations, notifications', access: ACCESS.user, responses: { 200: ok(ref('MyDashboard')) } }),
  },
  '/api/v1/analytics/projects': {
    get: op({ tag: 'Analytics', summary: 'Progress of every project I lead', access: `${ACCESS.user} (returns only projects where they are the leader)`, responses: { 200: ok(ref('LedProjectsAnalytics')) } }),
  },

  // ----- join requests -----
  '/api/v1/projects/{id}/join-requests': {
    post: op({
      tag: 'Join requests',
      summary: 'Ask to join a public project',
      access: `${ACCESS.user} (not admins, not existing members). Private projects return 404.`,
      description: 'One request per user and project. Asking again after a rejection or withdrawal resets the request to PENDING. Refused with 409 while a request or an invitation is pending. The leader is notified (JOIN_REQUEST).',
      params: [P.id],
      body: obj({ message: str({ maxLength: 300 }) }),
      responses: { 201: ok(obj({ request: JOIN_REQUEST })) },
      errors: [400, 404, 409],
    }),
    get: op({
      tag: 'Join requests',
      summary: 'Join requests for a project, with each applicant\'s skill match',
      access: ACCESS.leader,
      params: [P.id, page, limit(50, 20), query('status', enumOf(INVITATION_STATUS))],
      responses: { 200: okPaged(obj({ requests: arr({ ...JOIN_REQUEST, properties: { ...JOIN_REQUEST.properties, match: ref('Match') } }) })) },
      errors: [400, 403, 404],
    }),
  },
  '/api/v1/projects/{id}/join-requests/{requestId}/accept': {
    post: op({ tag: 'Join requests', summary: 'Accept a request (adds the user as MEMBER)', access: ACCESS.leader, params: [P.id, P.requestId], responses: { 200: ok(obj({ request: JOIN_REQUEST })) }, errors: [400, 403, 404, 409] }),
  },
  '/api/v1/projects/{id}/join-requests/{requestId}/reject': {
    post: op({ tag: 'Join requests', summary: 'Decline a request', access: ACCESS.leader, params: [P.id, P.requestId], responses: { 200: ok(obj({ request: JOIN_REQUEST })) }, errors: [400, 403, 404, 409] }),
  },
  '/api/v1/join-requests': {
    get: op({ tag: 'Join requests', summary: 'My join requests', access: ACCESS.user, params: [page, limit(50, 20), query('status', enumOf(INVITATION_STATUS))], responses: { 200: okPaged(obj({ requests: arr(JOIN_REQUEST) })) }, errors: [400] }),
  },
  '/api/v1/join-requests/{requestId}': {
    delete: op({ tag: 'Join requests', summary: 'Withdraw my pending request', access: 'The user who sent the request', params: [P.requestId], responses: { 200: ok(obj({ request: JOIN_REQUEST })) }, errors: [400, 404, 409] }),
  },

  // ----- task comments -----
  '/api/v1/projects/{id}/tasks/{taskId}/comments': {
    get: op({ tag: 'Tasks', summary: 'Discussion on a task (oldest first)', access: ACCESS.member, params: [P.id, P.taskId, limit(100, 100)], responses: { 200: ok(obj({ comments: arr(COMMENT) })) }, errors: [400, 403, 404] }),
    post: op({
      tag: 'Tasks',
      summary: 'Comment on a task, with optional @mentions',
      access: ACCESS.member,
      description: '`mentions` lists user ids; only current project members are kept. Mentioned users get a MENTION notification; the assignee gets TASK_COMMENT unless they wrote or were mentioned.',
      params: [P.id, P.taskId],
      body: obj({ body: str({ minLength: 1, maxLength: 1000 }), mentions: { ...arr(int()), maxItems: 20 } }, ['body']),
      responses: { 201: ok(obj({ comment: COMMENT })) },
      errors: [400, 403, 404],
    }),
  },
  '/api/v1/projects/{id}/tasks/{taskId}/comments/{commentId}': {
    delete: op({ tag: 'Tasks', summary: 'Delete a comment', access: 'The comment author, the project leader or an admin', params: [P.id, P.taskId, P.commentId], responses: { 200: okMessage('Comment deleted') }, errors: [400, 403, 404] }),
  },

  // ----- recommendations and search -----
  '/api/v1/users/me/recommendations': {
    get: op({
      tag: 'Users',
      summary: 'Recommended projects, and team gaps for projects I lead',
      access: ACCESS.user,
      description: '`projects`: public OPEN/IN_PROGRESS projects I am not in that need at least one of my skills, best match first (max 6). `leader`: for each active project I lead, required skills no member covers at the required level and up to 4 people outside the team who have them.',
      responses: {
        200: ok(
          obj({
            needsSkills: bool,
            projects: arr(obj({ id: int(), title: str(), description: str(), category: nullable(str()), status: enumOf(PROJECT_STATUS), memberCount: int(), joinRequestStatus: nullable(enumOf(INVITATION_STATUS)), match: ref('Match') })),
            leader: arr(obj({ project: obj({ id: int(), title: str(), status: enumOf(PROJECT_STATUS) }), requiredCount: int(), missingSkills: arr(obj({ id: int(), name: str(), requiredLevel: enumOf(PROFICIENCY) })), pendingJoinRequests: int(), people: arr(obj({ id: int(), name: str(), covers: arr(str()), match: ref('Match') })) })),
          })
        ),
      },
    }),
  },
  '/api/v1/search': {
    get: op({
      tag: 'Search',
      summary: 'Global search across projects, people and tasks',
      access: `${ACCESS.user}. Only returns projects and tasks the user may see; never admins or emails.`,
      params: [{ ...query('q', str({ minLength: 1, maxLength: 100 }), 'Search text'), required: true }, query('limit', int({ minimum: 1, maximum: 10, default: 5 }), 'Results per group')],
      responses: {
        200: ok(
          obj({
            projects: arr(obj({ id: int(), title: str(), category: nullable(str()), status: enumOf(PROJECT_STATUS), memberCount: int() })),
            users: arr(obj({ id: int(), name: str(), role: enumOf(ROLE), skills: arr(str()) })),
            tasks: arr(obj({ id: int(), title: str(), status: enumOf(TASK_STATUS), priority: enumOf(TASK_PRIORITY), project: obj({ id: int(), title: str() }) })),
          })
        ),
      },
      errors: [400],
    }),
  },

  // ----- admin -----
  '/api/v1/admin/stats': {
    get: op({ tag: 'Admin', summary: 'Platform-wide statistics', access: ACCESS.admin, responses: { 200: ok(ref('PlatformStats')) }, errors: [403] }),
  },
  '/api/v1/admin/users': {
    get: op({
      tag: 'Admin',
      summary: 'List all users (with emails)',
      access: ACCESS.admin,
      params: [page, limit(100, 10), query('role', enumOf(ROLE)), query('search', str(), 'Name or email contains')],
      responses: { 200: okPaged(obj({ users: arr(ref('AdminUser')) })) },
      errors: [400, 403],
    }),
  },
  '/api/v1/admin/users/{id}/role': {
    patch: op({ tag: 'Admin', summary: "Change a user's global role", access: `${ACCESS.admin}. Cannot change their own role.`, params: [P.userIdParam], body: B.adminRole, responses: { 200: ok(obj({ user: ref('AdminUser') })) }, errors: [400, 403, 404] }),
  },
  '/api/v1/admin/users/{id}': {
    delete: op({
      tag: 'Admin',
      summary: 'Delete a user',
      access: `${ACCESS.admin}. Cannot delete themselves.`,
      description: 'Refused with 409 while the user leads any project. Their memberships, skills, invitations and notifications are deleted; their messages and files stay with an empty sender/uploader; their tasks become unassigned.',
      params: [P.userIdParam],
      responses: { 200: okMessage('User deleted') },
      errors: [400, 403, 404, 409],
    }),
  },
};

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'SkillBridge API',
    version: '1.0.0',
    description:
      'REST API for SkillBridge. Authentication uses the HTTP-only `token` cookie set by login/register: browsers must send requests with credentials (`fetch(..., { credentials: "include" })`). ' +
      'State-changing requests from a browser must come from an origin listed in `CLIENT_URL`. ' +
      'Every response is JSON with `success`; errors carry `message` (and `errors[]` for validation). ' +
      'Real-time Socket.IO events are documented in docs/API.md.',
  },
  servers: [{ url: '/', description: 'This server' }],
  tags: [
    { name: 'System' },
    { name: 'Auth' },
    { name: 'Users' },
    { name: 'Skills' },
    { name: 'Projects' },
    { name: 'Team' },
    { name: 'Invitations' },
    { name: 'Join requests' },
    { name: 'Search' },
    { name: 'Tasks' },
    { name: 'Messages' },
    { name: 'Attachments' },
    { name: 'Notifications' },
    { name: 'Analytics' },
    { name: 'Admin' },
  ],
  security: [{ cookieAuth: [] }],
  components: {
    securitySchemes: {
      cookieAuth: { type: 'apiKey', in: 'cookie', name: 'token', description: 'JWT set by /auth/login or /auth/register' },
    },
    schemas,
  },
  paths,
};
