// Fills an EXISTING SkillBridge account with realistic, connected presentation data.
//
//   npm run seed:account -- --email you@example.com            (writes)
//   npm run seed:account -- --email you@example.com --dry-run  (shows what it would add, writes nothing)
//
// Safety rules this script follows:
// - The account is looked up by email and is never created, renamed or modified:
//   its name, email, password and role stay exactly as they are.
// - Profile fields (bio, availability, interests) are only filled when they are empty.
// - Nothing is ever deleted or overwritten. Every record is looked up by a natural key first
//   (project title + leader, task title + project, and so on) and only created when missing,
//   so running the script again adds nothing new.
// - Everything runs in one database transaction: it either completes fully or changes nothing.
// - Teammate accounts are created only when an account with that email does not exist yet.
//   They get the password from SEED_TEAM_PASSWORD, or a random one that is not stored anywhere.
require('dotenv').config({ quiet: true });
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const ago = (days, hours = 0) => new Date(Date.now() - days * DAY - hours * HOUR);
const ahead = (days, hours = 0) => new Date(Date.now() + days * DAY + hours * HOUR);

// ---------- arguments ----------
const args = process.argv.slice(2);
const argValue = (name) => {
  const i = args.indexOf(name);
  if (i !== -1) return args[i + 1];
  const inline = args.find((a) => a.startsWith(`${name}=`));
  return inline ? inline.slice(name.length + 1) : undefined;
};
const EMAIL = (argValue('--email') || process.env.SEED_OWNER_EMAIL || '').trim();
const DRY_RUN = args.includes('--dry-run');

// ---------- data ----------
const SKILLS = [
  ['JavaScript', 'Programming'], ['TypeScript', 'Programming'], ['Python', 'Programming'], ['Java', 'Programming'],
  ['React', 'Frontend'], ['HTML/CSS', 'Frontend'], ['UI/UX Design', 'Design'], ['Figma', 'Design'],
  ['Node.js', 'Backend'], ['Express', 'Backend'], ['SQL', 'Database'], ['PostgreSQL', 'Database'],
  ['Machine Learning', 'Data'], ['Data Analysis', 'Data'], ['Flutter', 'Mobile'], ['Git', 'Tools'],
  ['Testing', 'Tools'], ['Teamwork', 'Soft Skills'], ['Project Management', 'Soft Skills'], ['Communication', 'Soft Skills'],
];

// Added to the owner only if they do not have the skill yet (existing levels are never changed).
const OWNER_SKILLS = {
  React: 'ADVANCED', JavaScript: 'ADVANCED', 'Node.js': 'INTERMEDIATE', 'UI/UX Design': 'INTERMEDIATE',
  PostgreSQL: 'INTERMEDIATE', 'Project Management': 'ADVANCED', Communication: 'ADVANCED',
};
const OWNER_PROFILE = {
  bio: 'Computer science student building SkillBridge. I enjoy leading small teams and shipping clean, useful web apps.',
  availability: 'PART_TIME',
  interests: ['web', 'education', 'ai', 'design'],
};

// Teammates. The emails match the main demo seed, so existing demo accounts are reused as they are.
const TEAM = [
  { key: 'sara', name: 'Sara Mahmoud', email: 'sara@skillbridge.com', role: 'LEADER', availability: 'FULL_TIME', bio: 'Full-stack developer and hackathon organiser.', interests: ['web', 'startups'], skills: { 'Node.js': 'ADVANCED', JavaScript: 'ADVANCED', React: 'INTERMEDIATE', SQL: 'INTERMEDIATE', 'Project Management': 'INTERMEDIATE' } },
  { key: 'omar', name: 'Omar Khaled', email: 'omar@skillbridge.com', role: 'MEMBER', availability: 'WEEKENDS', bio: 'Data science enthusiast and Kaggle competitor.', interests: ['ai', 'data'], skills: { Python: 'ADVANCED', 'Machine Learning': 'ADVANCED', 'Data Analysis': 'ADVANCED', SQL: 'INTERMEDIATE' } },
  { key: 'lina', name: 'Lina Adel', email: 'lina@skillbridge.com', role: 'MEMBER', availability: 'FLEXIBLE', bio: 'Backend developer who likes clean APIs and databases.', interests: ['web', 'data'], skills: { 'Node.js': 'INTERMEDIATE', Express: 'ADVANCED', PostgreSQL: 'ADVANCED', Git: 'ADVANCED' } },
  { key: 'youssef', name: 'Youssef Ali', email: 'youssef@skillbridge.com', role: 'MEMBER', availability: 'PART_TIME', bio: 'UI/UX designer who also writes React.', interests: ['design', 'web'], skills: { 'UI/UX Design': 'ADVANCED', Figma: 'ADVANCED', React: 'INTERMEDIATE', 'HTML/CSS': 'ADVANCED' } },
  { key: 'mona', name: 'Mona Hassan', email: 'mona@skillbridge.com', role: 'MEMBER', availability: 'WEEKENDS', bio: 'Java and mobile developer, robotics club member.', interests: ['mobile', 'robotics'], skills: { Java: 'ADVANCED', Flutter: 'INTERMEDIATE', Testing: 'INTERMEDIATE' } },
  { key: 'karim', name: 'Karim Fathy', email: 'karim@skillbridge.com', role: 'MEMBER', availability: 'PART_TIME', bio: 'Data analyst who loves dashboards.', interests: ['data', 'sustainability'], skills: { 'Data Analysis': 'ADVANCED', Python: 'INTERMEDIATE', SQL: 'ADVANCED' } },
  { key: 'hana', name: 'Hana Mostafa', email: 'hana@skillbridge.com', role: 'MEMBER', availability: 'PART_TIME', bio: 'Mobile developer focused on Flutter apps.', interests: ['mobile', 'education'], skills: { Flutter: 'ADVANCED', 'UI/UX Design': 'INTERMEDIATE', Testing: 'INTERMEDIATE', Teamwork: 'ADVANCED' } },
  { key: 'ziad', name: 'Ziad Samir', email: 'ziad@skillbridge.com', role: 'MEMBER', availability: 'FULL_TIME', bio: 'Python developer exploring computer vision.', interests: ['ai', 'robotics'], skills: { Python: 'ADVANCED', 'Machine Learning': 'INTERMEDIATE', Git: 'INTERMEDIATE' } },
];

// Projects the owner leads. members: teammate keys. tasks: assignee 'owner' or a teammate key.
const OWNED = [
  {
    title: 'SkillBridge Mobile Companion',
    description: 'A lightweight mobile app for SkillBridge so members can check tasks, answer invitations and chat with their team on the go. Built with Flutter on top of the existing REST API.',
    category: 'Mobile', status: 'IN_PROGRESS', visibility: 'PUBLIC', createdAt: ago(34),
    skills: { Flutter: 'INTERMEDIATE', 'UI/UX Design': 'INTERMEDIATE', 'Node.js': 'BEGINNER', Testing: 'BEGINNER' },
    members: [['youssef', 30], ['lina', 29], ['hana', 12]],
    tasks: [
      { title: 'Define the mobile MVP scope', status: 'DONE', priority: 'HIGH', assignee: 'owner', deadline: ago(26), createdAt: ago(33) },
      { title: 'Design onboarding and task screens in Figma', status: 'DONE', priority: 'HIGH', assignee: 'youssef', deadline: ago(18), createdAt: ago(30) },
      { title: 'Add token refresh endpoint for mobile clients', status: 'DONE', priority: 'MEDIUM', assignee: 'lina', deadline: ago(12), createdAt: ago(25) },
      { title: 'Build the task list and task detail screens', status: 'IN_PROGRESS', priority: 'HIGH', assignee: 'hana', deadline: ahead(3), createdAt: ago(11) },
      { title: 'Push notifications for mentions and invitations', status: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'owner', deadline: ahead(6), createdAt: ago(9) },
      { title: 'Write widget tests for the login flow', status: 'TODO', priority: 'MEDIUM', assignee: 'hana', deadline: ahead(10), createdAt: ago(6) },
      { title: 'Review API error messages on small screens', status: 'TODO', priority: 'LOW', assignee: 'youssef', deadline: ago(1), createdAt: ago(8) },
      { title: 'Prepare the app store screenshots', status: 'TODO', priority: 'LOW', assignee: null, deadline: ahead(20), createdAt: ago(4) },
    ],
  },
  {
    title: 'Smart Campus Navigation',
    description: 'An indoor and outdoor campus map that finds the fastest route between lecture halls, shows room availability and suggests quiet study spots using live occupancy data.',
    category: 'Web App', status: 'OPEN', visibility: 'PUBLIC', createdAt: ago(10),
    skills: { React: 'INTERMEDIATE', 'Node.js': 'INTERMEDIATE', 'Machine Learning': 'INTERMEDIATE', Python: 'INTERMEDIATE', 'UI/UX Design': 'BEGINNER' },
    members: [['lina', 8]],
    tasks: [
      { title: 'Collect building floor plans', status: 'DONE', priority: 'MEDIUM', assignee: 'owner', deadline: ago(4), createdAt: ago(9) },
      { title: 'Choose the map library', status: 'IN_PROGRESS', priority: 'HIGH', assignee: 'owner', deadline: ahead(2), createdAt: ago(7) },
      { title: 'Design the routing API', status: 'TODO', priority: 'HIGH', assignee: 'lina', deadline: ahead(5), createdAt: ago(6) },
      { title: 'Prototype the occupancy prediction model', status: 'TODO', priority: 'MEDIUM', assignee: null, deadline: ahead(14), createdAt: ago(5) },
    ],
  },
  {
    title: 'Graduation Projects Showcase',
    description: 'A public gallery where final-year students publish their graduation projects with demos, posters and team pages. Visitors can filter by faculty, technology and year.',
    category: 'Web App', status: 'COMPLETED', visibility: 'PUBLIC', createdAt: ago(80),
    skills: { React: 'INTERMEDIATE', 'HTML/CSS': 'INTERMEDIATE', PostgreSQL: 'BEGINNER' },
    members: [['youssef', 75], ['karim', 70]],
    tasks: [
      { title: 'Build the project gallery page', status: 'DONE', priority: 'HIGH', assignee: 'owner', deadline: ago(55), createdAt: ago(78) },
      { title: 'Design poster upload flow', status: 'DONE', priority: 'MEDIUM', assignee: 'youssef', deadline: ago(50), createdAt: ago(74) },
      { title: 'Import last year\'s projects', status: 'DONE', priority: 'MEDIUM', assignee: 'karim', deadline: ago(45), createdAt: ago(70) },
      { title: 'Launch and collect feedback', status: 'DONE', priority: 'LOW', assignee: 'owner', deadline: ago(30), createdAt: ago(60) },
    ],
  },
  {
    title: 'Peer Tutoring Network',
    description: 'Matches students who need help in a course with peers who passed it with a high grade. Private while we test it with one faculty.',
    category: 'Education', status: 'OPEN', visibility: 'PRIVATE', createdAt: ago(5),
    skills: { React: 'BEGINNER', 'Node.js': 'BEGINNER', Communication: 'INTERMEDIATE' },
    members: [['sara', 4]],
    tasks: [
      { title: 'Interview five tutors about their needs', status: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'owner', deadline: ahead(4), createdAt: ago(4) },
      { title: 'Draft the matching rules', status: 'TODO', priority: 'MEDIUM', assignee: 'sara', deadline: ahead(8), createdAt: ago(3) },
    ],
  },
];

// Projects led by teammates. ownerMember: the owner is on the team (with the given join date).
const OTHERS = [
  {
    title: 'EcoTrack Carbon Calculator', leader: 'sara',
    description: 'A web app that helps students estimate and reduce their carbon footprint with weekly challenges and campus-wide leaderboards.',
    category: 'Sustainability', status: 'IN_PROGRESS', visibility: 'PUBLIC', createdAt: ago(25),
    skills: { React: 'INTERMEDIATE', 'Node.js': 'INTERMEDIATE', 'Data Analysis': 'BEGINNER' },
    members: [['karim', 22]], ownerMember: 15,
    tasks: [
      { title: 'Build the weekly challenge cards', status: 'IN_PROGRESS', priority: 'HIGH', assignee: 'owner', deadline: ahead(1, 6), createdAt: ago(14) },
      { title: 'Fix the leaderboard sorting bug', status: 'TODO', priority: 'HIGH', assignee: 'owner', deadline: ago(2), createdAt: ago(6) },
      { title: 'Emission factors dataset', status: 'DONE', priority: 'MEDIUM', assignee: 'karim', deadline: ago(10), createdAt: ago(20) },
      { title: 'Add dark mode to the charts', status: 'DONE', priority: 'LOW', assignee: 'owner', deadline: ago(5), createdAt: ago(12) },
    ],
  },
  {
    title: 'Volunteer Match Platform', leader: 'sara',
    description: 'Connects student volunteers with local NGOs based on skills and free time, with simple sign-up and hour tracking.',
    category: 'Social Impact', status: 'OPEN', visibility: 'PUBLIC', createdAt: ago(7),
    skills: { React: 'INTERMEDIATE', 'Node.js': 'BEGINNER', 'UI/UX Design': 'BEGINNER', Communication: 'BEGINNER' },
    members: [], tasks: [],
  },
  {
    title: 'AI Resume Reviewer', leader: 'omar',
    description: 'Gives students instant feedback on their CVs using language models, with suggestions tailored to the job they apply for.',
    category: 'AI', status: 'OPEN', visibility: 'PUBLIC', createdAt: ago(9),
    skills: { Python: 'INTERMEDIATE', 'Machine Learning': 'INTERMEDIATE', React: 'BEGINNER', 'UI/UX Design': 'BEGINNER' },
    members: [['ziad', 6]], tasks: [],
  },
  {
    title: 'Club Events Ticketing', leader: 'sara',
    description: 'Free ticketing and QR check-in for student club events, with attendance stats for organisers.',
    category: 'Web App', status: 'IN_PROGRESS', visibility: 'PUBLIC', createdAt: ago(20),
    skills: { JavaScript: 'INTERMEDIATE', 'Node.js': 'INTERMEDIATE', PostgreSQL: 'INTERMEDIATE' },
    members: [['lina', 18], ['mona', 16]], tasks: [],
  },
];

// ---------- helpers ----------
const created = {};
const count = (what) => (created[what] = (created[what] || 0) + 1);

async function main() {
  if (!EMAIL) {
    console.error('Usage: npm run seed:account -- --email you@example.com [--dry-run]');
    process.exit(1);
  }

  const owner = await prisma.user.findFirst({
    where: { email: { equals: EMAIL, mode: 'insensitive' } },
    select: { id: true, name: true, email: true, role: true, bio: true, availability: true, interests: true },
  });
  if (!owner) {
    console.error(`No account with the email ${EMAIL} was found. Register it in the app first; this script never creates it.`);
    process.exit(1);
  }
  console.log(`Account: ${owner.name} <${owner.email}> (id ${owner.id}, role ${owner.role})${DRY_RUN ? ' — dry run, nothing will be saved' : ''}`);

  const teamPassword = process.env.SEED_TEAM_PASSWORD || crypto.randomBytes(18).toString('base64url');
  const teamHash = await bcrypt.hash(teamPassword, 12);

  try {
    await prisma.$transaction(
      async (tx) => {
        // skills
        const skillIds = {};
        for (const [name, category] of SKILLS) {
          let skill = await tx.skill.findUnique({ where: { name } });
          if (!skill) {
            skill = await tx.skill.create({ data: { name, category } });
            count('skills');
          }
          skillIds[name] = skill.id;
        }

        const addSkills = async (userId, map) => {
          for (const [name, proficiency] of Object.entries(map)) {
            const exists = await tx.userSkill.findUnique({ where: { userId_skillId: { userId, skillId: skillIds[name] } } });
            if (!exists) {
              await tx.userSkill.create({ data: { userId, skillId: skillIds[name], proficiency } });
              count('user skills');
            }
          }
        };

        // owner: only empty profile fields are filled; identity and credentials are untouched
        const profile = {};
        if (!owner.bio) profile.bio = OWNER_PROFILE.bio;
        if (!owner.availability) profile.availability = OWNER_PROFILE.availability;
        if (!owner.interests?.length) profile.interests = OWNER_PROFILE.interests;
        if (Object.keys(profile).length) {
          await tx.user.update({ where: { id: owner.id }, data: profile });
          count('empty profile fields filled');
        }
        await addSkills(owner.id, OWNER_SKILLS);

        // teammates: reused when the email exists, otherwise created
        const ids = { owner: owner.id };
        const names = { owner: owner.name };
        for (const t of TEAM) {
          let user = await tx.user.findUnique({ where: { email: t.email }, select: { id: true, name: true } });
          if (!user) {
            user = await tx.user.create({
              data: { name: t.name, email: t.email, passwordHash: teamHash, role: t.role, bio: t.bio, availability: t.availability, interests: t.interests },
              select: { id: true, name: true },
            });
            count('teammate accounts');
            await addSkills(user.id, t.skills);
          } else if (!(await tx.userSkill.count({ where: { userId: user.id } }))) {
            await addSkills(user.id, t.skills);
          }
          if (user.id === owner.id) throw new Error(`The owner email matches teammate ${t.email}; use your own account email.`);
          ids[t.key] = user.id;
          names[t.key] = user.name;
        }

        // ---- projects, memberships, tasks ----
        const projectIds = {};
        const taskIds = {};

        const ensureProject = async (p, leaderKey) => {
          const leaderId = ids[leaderKey];
          let project = await tx.project.findFirst({ where: { title: p.title, leaderId }, select: { id: true } });
          if (!project) {
            project = await tx.project.create({
              data: {
                title: p.title, description: p.description, category: p.category, status: p.status, visibility: p.visibility,
                leaderId, createdAt: p.createdAt, updatedAt: ago(1),
                skills: { create: Object.entries(p.skills).map(([name, requiredLevel]) => ({ skillId: skillIds[name], requiredLevel })) },
              },
              select: { id: true },
            });
            count('projects');
          }
          projectIds[p.title] = project.id;

          const ensureMember = async (userId, role, joinedAt) => {
            const m = await tx.projectMember.findUnique({ where: { projectId_userId: { projectId: project.id, userId } } });
            if (!m) {
              await tx.projectMember.create({ data: { projectId: project.id, userId, projectRole: role, joinedAt } });
              count('memberships');
            }
          };
          await ensureMember(leaderId, 'LEADER', p.createdAt);
          for (const [key, daysAgo] of p.members) await ensureMember(ids[key], 'MEMBER', ago(daysAgo));
          if (p.ownerMember) await ensureMember(owner.id, 'MEMBER', ago(p.ownerMember));

          for (const t of p.tasks) {
            let task = await tx.task.findFirst({ where: { projectId: project.id, title: t.title }, select: { id: true } });
            if (!task) {
              task = await tx.task.create({
                data: {
                  projectId: project.id, title: t.title, status: t.status, priority: t.priority, deadline: t.deadline,
                  assignedToId: t.assignee ? ids[t.assignee] : null, createdById: leaderId, createdAt: t.createdAt,
                  updatedAt: t.status === 'TODO' ? t.createdAt : new Date(Math.min(Date.now() - HOUR, t.createdAt.getTime() + 2 * DAY)),
                  // past deadlines already "reminded", so the reminder job does not flood the account
                  reminderSentAt: t.deadline && t.deadline < new Date() ? t.deadline : null,
                },
                select: { id: true },
              });
              count('tasks');
            }
            taskIds[t.title] = task.id;
          }
          return project.id;
        };

        for (const p of OWNED) await ensureProject(p, 'owner');
        for (const p of OTHERS) await ensureProject(p, p.leader);

        // ---- join requests ----
        const ensureJoinRequest = async (projectTitle, userKey, status, message, daysAgo) => {
          const projectId = projectIds[projectTitle];
          const userId = ids[userKey];
          const exists = await tx.joinRequest.findUnique({ where: { projectId_userId: { projectId, userId } } });
          if (exists) return;
          await tx.joinRequest.create({
            data: { projectId, userId, status, message, createdAt: ago(daysAgo), respondedAt: status === 'PENDING' ? null : ago(daysAgo - 1) },
          });
          count('join requests');
        };
        // to the owner's projects
        await ensureJoinRequest('Smart Campus Navigation', 'ziad', 'PENDING', 'I have built two route-finding prototypes in Python and can own the prediction model.', 2);
        await ensureJoinRequest('Smart Campus Navigation', 'omar', 'PENDING', 'Happy to help with the occupancy data and ML side.', 1);
        await ensureJoinRequest('Smart Campus Navigation', 'karim', 'REJECTED', 'I can help with data cleaning.', 6);
        await ensureJoinRequest('SkillBridge Mobile Companion', 'hana', 'ACCEPTED', 'Flutter is my main stack, I would love to build the app screens.', 13);
        // from the owner
        await ensureJoinRequest('EcoTrack Carbon Calculator', 'owner', 'ACCEPTED', 'I can build the React front end and charts.', 16);
        await ensureJoinRequest('Volunteer Match Platform', 'owner', 'PENDING', 'I can design and build the volunteer sign-up flow.', 1);
        await ensureJoinRequest('Club Events Ticketing', 'owner', 'REJECTED', 'I would like to help with the check-in page.', 9);

        // ---- invitations ----
        const ensureInvitation = async (projectTitle, senderKey, receiverKey, status, message, daysAgo) => {
          const projectId = projectIds[projectTitle];
          const receiverId = ids[receiverKey];
          const exists = await tx.invitation.findUnique({ where: { projectId_receiverId: { projectId, receiverId } } });
          if (exists) return;
          await tx.invitation.create({
            data: { projectId, senderId: ids[senderKey], receiverId, status, message, createdAt: ago(daysAgo), respondedAt: status === 'PENDING' ? null : ago(daysAgo - 1) },
          });
          count('invitations');
        };
        await ensureInvitation('SkillBridge Mobile Companion', 'owner', 'youssef', 'ACCEPTED', 'Your Figma work would be perfect for the app.', 31);
        await ensureInvitation('SkillBridge Mobile Companion', 'owner', 'lina', 'ACCEPTED', 'We need your API skills for the mobile endpoints.', 30);
        await ensureInvitation('Smart Campus Navigation', 'owner', 'youssef', 'PENDING', 'Would you design the map screens?', 3);
        await ensureInvitation('Smart Campus Navigation', 'owner', 'mona', 'REJECTED', 'Interested in the mobile version?', 8);
        await ensureInvitation('AI Resume Reviewer', 'omar', 'owner', 'PENDING', 'We need someone strong in React for the review screen.', 1);

        // ---- task comments with @mentions ----
        const ensureComment = async (taskTitle, authorKey, body, mentionKeys, hoursAgo) => {
          const taskId = taskIds[taskTitle];
          const authorId = ids[authorKey];
          const exists = await tx.taskComment.findFirst({ where: { taskId, authorId, body } });
          if (exists) return;
          await tx.taskComment.create({
            data: { taskId, authorId, body, mentions: mentionKeys.map((k) => ids[k]), createdAt: new Date(Date.now() - hoursAgo * HOUR) },
          });
          count('task comments');
        };
        const at = (key) => `@${names[key]}`;
        await ensureComment('Build the task list and task detail screens', 'hana', `List screen is done. ${at('owner')} should the detail screen show comments too?`, ['owner'], 30);
        await ensureComment('Build the task list and task detail screens', 'owner', `Yes, read-only for now. ${at('youssef')} can you share the comment bubble design?`, ['youssef'], 28);
        await ensureComment('Build the task list and task detail screens', 'youssef', 'Shared in the Files tab, same style as the web app.', [], 26);
        await ensureComment('Push notifications for mentions and invitations', 'lina', `The API now sends a push payload for mentions. ${at('owner')} the token is in the user settings response.`, ['owner'], 20);
        await ensureComment('Push notifications for mentions and invitations', 'owner', 'Great, testing it on Android today.', [], 18);
        await ensureComment('Review API error messages on small screens', 'owner', `${at('youssef')} this is a day late, can you pick it up after the Figma review?`, ['youssef'], 10);
        await ensureComment('Design the routing API', 'lina', `Drafted two options in the doc. ${at('owner')} which one do you prefer?`, ['owner'], 6);
        await ensureComment('Fix the leaderboard sorting bug', 'sara', `${at('owner')} users with equal points swap places on refresh. Could you sort by name as a tie-breaker?`, ['owner'], 40);
        await ensureComment('Build the weekly challenge cards', 'karim', 'The emission numbers for each challenge are ready in the dataset.', [], 50);

        // ---- project chat ----
        const ensureMessage = async (projectTitle, senderKey, content, hoursAgo) => {
          const projectId = projectIds[projectTitle];
          const exists = await tx.message.findFirst({ where: { projectId, senderId: ids[senderKey], content } });
          if (exists) return;
          await tx.message.create({ data: { projectId, senderId: ids[senderKey], content, createdAt: new Date(Date.now() - hoursAgo * HOUR) } });
          count('chat messages');
        };
        await ensureMessage('SkillBridge Mobile Companion', 'owner', 'Welcome Hana! The task board has everything for this sprint.', 290);
        await ensureMessage('SkillBridge Mobile Companion', 'hana', 'Thanks! Starting with the task list screen.', 288);
        await ensureMessage('SkillBridge Mobile Companion', 'youssef', 'New screens are uploaded, feedback welcome.', 50);
        await ensureMessage('SkillBridge Mobile Companion', 'lina', 'Token refresh is deployed to the dev server.', 22);
        await ensureMessage('SkillBridge Mobile Companion', 'owner', 'Nice work everyone. Demo on Thursday.', 4);
        await ensureMessage('Smart Campus Navigation', 'owner', 'Floor plans for buildings A to D are in Files.', 90);
        await ensureMessage('Smart Campus Navigation', 'lina', 'I will start on the routing API this week.', 30);
        await ensureMessage('EcoTrack Carbon Calculator', 'sara', 'Leaderboard launch is next week, let us close the open bugs.', 26);
        await ensureMessage('EcoTrack Carbon Calculator', 'owner', 'On it, the challenge cards are almost done.', 24);

        // ---- notifications for the owner ----
        const ensureNotification = async (type, message, link, hoursAgo, isRead) => {
          const exists = await tx.notification.findFirst({ where: { userId: owner.id, type, message } });
          if (exists) return;
          await tx.notification.create({ data: { userId: owner.id, type, message, link, isRead, createdAt: new Date(Date.now() - hoursAgo * HOUR) } });
          count('notifications');
        };
        const p = projectIds;
        const tk = taskIds;
        await ensureNotification('JOIN_REQUEST', `${names.omar} asked to join "Smart Campus Navigation"`, `/projects/${p['Smart Campus Navigation']}/team`, 1, false);
        await ensureNotification('JOIN_REQUEST', `${names.ziad} asked to join "Smart Campus Navigation"`, `/projects/${p['Smart Campus Navigation']}/team`, 2 * 24, false);
        await ensureNotification('INVITATION', `${names.omar} invited you to join "AI Resume Reviewer"`, '/invitations', 1 * 24, false);
        await ensureNotification('MENTION', `${names.lina} mentioned you on "Design the routing API"`, `/projects/${p['Smart Campus Navigation']}/tasks/${tk['Design the routing API']}`, 6, false);
        await ensureNotification('MENTION', `${names.lina} mentioned you on "Push notifications for mentions and invitations"`, `/projects/${p['SkillBridge Mobile Companion']}/tasks/${tk['Push notifications for mentions and invitations']}`, 20, true);
        await ensureNotification('MENTION', `${names.hana} mentioned you on "Build the task list and task detail screens"`, `/projects/${p['SkillBridge Mobile Companion']}/tasks/${tk['Build the task list and task detail screens']}`, 30, true);
        await ensureNotification('MENTION', `${names.sara} mentioned you on "Fix the leaderboard sorting bug"`, `/projects/${p['EcoTrack Carbon Calculator']}/tasks/${tk['Fix the leaderboard sorting bug']}`, 40, false);
        await ensureNotification('TASK_ASSIGNED', `${names.sara} assigned you a task: "Fix the leaderboard sorting bug"`, `/projects/${p['EcoTrack Carbon Calculator']}/tasks`, 6 * 24, true);
        await ensureNotification('TASK_UPDATED', `${names.hana} moved "Build the task list and task detail screens" to in progress`, `/projects/${p['SkillBridge Mobile Companion']}/tasks`, 3 * 24, true);
        // same wording as the deadline reminder job, built from the stored deadline so re-runs match
        const bugTask = await tx.task.findUnique({ where: { id: tk['Fix the leaderboard sorting bug'] }, select: { deadline: true } });
        await ensureNotification(
          'TASK_DEADLINE',
          `"Fix the leaderboard sorting bug" in "EcoTrack Carbon Calculator" is due ${bugTask.deadline.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
          `/projects/${p['EcoTrack Carbon Calculator']}/tasks`,
          3 * 24,
          false
        );
        await ensureNotification('JOIN_REQUEST_RESPONSE', 'Your request to join "Club Events Ticketing" was declined', '/projects', 8 * 24, true);
        await ensureNotification('JOIN_REQUEST_RESPONSE', 'Your request to join "EcoTrack Carbon Calculator" was accepted', `/projects/${p['EcoTrack Carbon Calculator']}`, 15 * 24, true);
        await ensureNotification('INVITATION_RESPONSE', `${names.youssef} accepted your invitation to "SkillBridge Mobile Companion"`, `/projects/${p['SkillBridge Mobile Companion']}`, 30 * 24, true);
        await ensureNotification('MESSAGE', 'New messages in "SkillBridge Mobile Companion"', `/messages/${p['SkillBridge Mobile Companion']}`, 4, false);

        if (DRY_RUN) throw new DryRunDone();
      },
      { timeout: 120_000, maxWait: 20_000 }
    );
  } catch (err) {
    if (!(err instanceof DryRunDone)) throw err;
  }

  const summary = Object.entries(created);
  console.log(
    summary.length
      ? `${DRY_RUN ? 'Would add' : 'Added'}:\n${summary.map(([k, v]) => `  ${v} ${k}`).join('\n')}`
      : 'Nothing to add: the account already has all the presentation data.'
  );
  if (!DRY_RUN && created['teammate accounts'] && !process.env.SEED_TEAM_PASSWORD) {
    console.log('New teammate accounts got a random password. Set SEED_TEAM_PASSWORD before the first run if you want to sign in as them.');
  }
}

class DryRunDone extends Error {}

main()
  .catch((e) => {
    console.error('Seeding failed, nothing was changed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
