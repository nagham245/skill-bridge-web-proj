// Demo data for development and the live demo.
// Safe to run repeatedly: users and skills are upserted, and each demo project is
// created only if a project with the same title and leader does not exist yet.
// It never deletes or overwrites existing data.
require('dotenv').config({ quiet: true });
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const fromNow = (days, hours = 0) => new Date(Date.now() + days * DAY + hours * 60 * 60 * 1000);

const skills = [
  { name: 'JavaScript', category: 'Programming' },
  { name: 'TypeScript', category: 'Programming' },
  { name: 'Python', category: 'Programming' },
  { name: 'Java', category: 'Programming' },
  { name: 'C++', category: 'Programming' },
  { name: 'React', category: 'Frontend' },
  { name: 'HTML/CSS', category: 'Frontend' },
  { name: 'UI/UX Design', category: 'Design' },
  { name: 'Node.js', category: 'Backend' },
  { name: 'SQL', category: 'Database' },
  { name: 'MongoDB', category: 'Database' },
  { name: 'Machine Learning', category: 'Data' },
  { name: 'Data Analysis', category: 'Data' },
  { name: 'Git', category: 'Tools' },
  { name: 'Teamwork', category: 'Soft Skills' },
  { name: 'Project Management', category: 'Soft Skills' },
  { name: 'Communication', category: 'Soft Skills' },
];

// The three role accounts keep their original credentials; other demo users share DEMO_PASSWORD
const DEMO_PASSWORD = 'Demo12345';

const users = [
  {
    key: 'admin', name: 'Admin User', email: 'admin@skillbridge.com', password: 'Admin12345', role: 'ADMIN',
  },
  {
    key: 'leader', name: 'Leader Demo', email: 'leader@skillbridge.com', password: 'Leader12345', role: 'LEADER',
    bio: 'Final-year CS student who enjoys turning ideas into shipped products.',
    availability: 'PART_TIME', interests: ['ai', 'education', 'web'],
    skills: { Python: 'ADVANCED', 'Project Management': 'ADVANCED', 'Machine Learning': 'INTERMEDIATE', Communication: 'ADVANCED' },
  },
  {
    key: 'member', name: 'Member Demo', email: 'member@skillbridge.com', password: 'Member12345', role: 'MEMBER',
    bio: 'Frontend developer who loves clean interfaces.',
    availability: 'PART_TIME', interests: ['web', 'design', 'ai'],
    skills: { React: 'ADVANCED', JavaScript: 'ADVANCED', 'HTML/CSS': 'ADVANCED', 'UI/UX Design': 'INTERMEDIATE', Teamwork: 'ADVANCED' },
  },
  {
    key: 'sara', name: 'Sara Mahmoud', email: 'sara@skillbridge.com', role: 'LEADER',
    bio: 'Full-stack developer and hackathon organiser.',
    availability: 'FULL_TIME', interests: ['web', 'sustainability', 'startups'],
    skills: { 'Node.js': 'ADVANCED', JavaScript: 'ADVANCED', SQL: 'INTERMEDIATE', 'Project Management': 'INTERMEDIATE' },
  },
  {
    key: 'omar', name: 'Omar Khaled', email: 'omar@skillbridge.com', role: 'MEMBER',
    bio: 'Data science enthusiast, Kaggle competitor.',
    availability: 'WEEKENDS', interests: ['ai', 'data', 'education'],
    skills: { Python: 'ADVANCED', 'Machine Learning': 'ADVANCED', 'Data Analysis': 'ADVANCED', SQL: 'INTERMEDIATE' },
  },
  {
    key: 'lina', name: 'Lina Adel', email: 'lina@skillbridge.com', role: 'MEMBER',
    bio: 'Backend developer interested in APIs and databases.',
    availability: 'FLEXIBLE', interests: ['web', 'data'],
    skills: { 'Node.js': 'INTERMEDIATE', SQL: 'ADVANCED', Python: 'INTERMEDIATE', Git: 'ADVANCED' },
  },
  {
    key: 'youssef', name: 'Youssef Ali', email: 'youssef@skillbridge.com', role: 'MEMBER',
    bio: 'UI/UX designer who also writes React.',
    availability: 'PART_TIME', interests: ['design', 'web', 'startups'],
    skills: { 'UI/UX Design': 'ADVANCED', React: 'INTERMEDIATE', 'HTML/CSS': 'ADVANCED', Communication: 'INTERMEDIATE' },
  },
  {
    key: 'mona', name: 'Mona Hassan', email: 'mona@skillbridge.com', role: 'MEMBER',
    bio: 'Java and C++ developer, robotics club member.',
    availability: 'WEEKENDS', interests: ['robotics', 'embedded'],
    skills: { Java: 'ADVANCED', 'C++': 'ADVANCED', Git: 'INTERMEDIATE' },
  },
  {
    key: 'karim', name: 'Karim Fathy', email: 'karim@skillbridge.com', role: 'MEMBER',
    bio: 'Data analyst who likes dashboards and clear charts.',
    availability: 'FULL_TIME', interests: ['data', 'sustainability', 'robotics'],
    skills: { 'Data Analysis': 'ADVANCED', SQL: 'ADVANCED', Python: 'INTERMEDIATE', 'C++': 'BEGINNER' },
  },
];

const projects = [
  {
    title: 'StudyBuddy: AI Study Planner',
    description: 'A web app that builds personalised study schedules from course syllabi using machine learning.',
    category: 'AI', status: 'IN_PROGRESS', visibility: 'PUBLIC', leader: 'leader',
    skills: { Python: 'ADVANCED', 'Machine Learning': 'INTERMEDIATE', React: 'INTERMEDIATE', SQL: 'BEGINNER' },
    members: ['member', 'omar', 'lina'],
    invitations: [
      { to: 'member', status: 'ACCEPTED' },
      { to: 'omar', status: 'ACCEPTED' },
      { to: 'lina', status: 'ACCEPTED' },
      { to: 'youssef', status: 'PENDING', message: 'We could use your design skills on the planner UI!' },
    ],
    tasks: [
      { title: 'Collect sample syllabi dataset', status: 'DONE', priority: 'HIGH', assignee: 'omar', deadline: fromNow(-10) },
      { title: 'Design database schema', status: 'DONE', priority: 'MEDIUM', assignee: 'lina', deadline: fromNow(-7) },
      { title: 'Train schedule recommendation model', status: 'IN_PROGRESS', priority: 'HIGH', assignee: 'omar', deadline: fromNow(5) },
      { title: 'Build planner calendar view', status: 'IN_PROGRESS', priority: 'MEDIUM', assignee: 'member', deadline: fromNow(0, 20) },
      { title: 'Write REST endpoints for schedules', status: 'TODO', priority: 'MEDIUM', assignee: 'lina', deadline: fromNow(-1) },
      { title: 'Prepare demo presentation', status: 'TODO', priority: 'LOW', assignee: null, deadline: fromNow(14) },
    ],
    messages: [
      ['leader', 'Welcome to the team! Kick-off notes are in the attachments.'],
      ['omar', 'Dataset is cleaned and uploaded, 240 syllabi so far.'],
      ['member', 'Calendar view is almost ready, will push tonight.'],
      ['lina', 'Schema migration is done. Endpoints next.'],
    ],
  },
  {
    title: 'Campus Marketplace',
    description: 'A marketplace where students buy, sell and swap textbooks and equipment on campus.',
    category: 'Web', status: 'OPEN', visibility: 'PUBLIC', leader: 'sara',
    skills: { JavaScript: 'INTERMEDIATE', React: 'INTERMEDIATE', 'Node.js': 'INTERMEDIATE', SQL: 'BEGINNER', 'UI/UX Design': 'BEGINNER' },
    members: ['youssef'],
    invitations: [
      { to: 'youssef', status: 'ACCEPTED' },
      { to: 'member', status: 'PENDING', message: 'Your React experience would be perfect for our listings page.' },
      { to: 'mona', status: 'REJECTED' },
    ],
    tasks: [
      { title: 'Create wireframes for listing pages', status: 'IN_PROGRESS', priority: 'HIGH', assignee: 'youssef', deadline: fromNow(3) },
      { title: 'Set up project repository', status: 'DONE', priority: 'MEDIUM', assignee: 'sara', deadline: fromNow(-3) },
      { title: 'Define payment-free swap flow', status: 'TODO', priority: 'MEDIUM', assignee: null, deadline: null },
    ],
    messages: [
      ['sara', 'Looking for one more React developer, invitations are out.'],
      ['youssef', 'First wireframes are up for review.'],
    ],
  },
  {
    title: 'Green Energy Dashboard',
    description: 'Dashboard visualising the university solar panels output and energy savings.',
    category: 'Data', status: 'COMPLETED', visibility: 'PUBLIC', leader: 'sara',
    skills: { 'Data Analysis': 'INTERMEDIATE', SQL: 'INTERMEDIATE', Python: 'BEGINNER' },
    members: ['karim', 'lina'],
    invitations: [
      { to: 'karim', status: 'ACCEPTED' },
      { to: 'lina', status: 'ACCEPTED' },
    ],
    tasks: [
      { title: 'Import sensor readings', status: 'DONE', priority: 'HIGH', assignee: 'lina', deadline: fromNow(-30) },
      { title: 'Build monthly savings charts', status: 'DONE', priority: 'MEDIUM', assignee: 'karim', deadline: fromNow(-21) },
      { title: 'Write final report', status: 'DONE', priority: 'LOW', assignee: 'karim', deadline: fromNow(-14) },
    ],
    messages: [
      ['karim', 'Charts are final, report draft shared.'],
      ['sara', 'Great work everyone, marking the project as completed.'],
    ],
  },
  {
    title: 'Robotics Club Portal',
    description: 'Private portal for the robotics club to plan builds, track parts and schedule workshops.',
    category: 'Robotics', status: 'OPEN', visibility: 'PRIVATE', leader: 'leader',
    skills: { 'C++': 'INTERMEDIATE', Java: 'BEGINNER', Git: 'BEGINNER' },
    members: ['karim'],
    invitations: [
      { to: 'karim', status: 'ACCEPTED' },
      { to: 'mona', status: 'PENDING', message: 'Join us to build the parts tracker!' },
    ],
    tasks: [
      { title: 'List workshop topics for next term', status: 'TODO', priority: 'LOW', assignee: 'karim', deadline: fromNow(10) },
    ],
    messages: [['leader', 'Private space for the club organisers.']],
  },
];

async function seedSkills() {
  for (const skill of skills) {
    await prisma.skill.upsert({ where: { name: skill.name }, update: {}, create: skill });
  }
  const rows = await prisma.skill.findMany({ select: { id: true, name: true } });
  return Object.fromEntries(rows.map((s) => [s.name, s.id]));
}

async function seedUsers(skillIds) {
  const ids = {};
  for (const u of users) {
    const passwordHash = await bcrypt.hash(u.password ?? DEMO_PASSWORD, 12);
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        name: u.name,
        email: u.email,
        passwordHash,
        role: u.role,
        bio: u.bio,
        availability: u.availability,
        interests: u.interests ?? [],
      },
    });
    ids[u.key] = user.id;

    // only fill an empty profile, never overwrite what a user has edited
    const hasSkills = await prisma.userSkill.count({ where: { userId: user.id } });
    if (!hasSkills && u.skills) {
      await prisma.userSkill.createMany({
        data: Object.entries(u.skills).map(([name, proficiency]) => ({
          userId: user.id,
          skillId: skillIds[name],
          proficiency,
        })),
      });
    }
  }
  return ids;
}

async function seedProject(p, userIds, skillIds) {
  const leaderId = userIds[p.leader];
  const existing = await prisma.project.findFirst({ where: { title: p.title, leaderId } });
  if (existing) return false;

  await prisma.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        title: p.title,
        description: p.description,
        category: p.category,
        status: p.status,
        visibility: p.visibility,
        leaderId,
        skills: {
          create: Object.entries(p.skills).map(([name, requiredLevel]) => ({ skillId: skillIds[name], requiredLevel })),
        },
        members: {
          create: [
            { userId: leaderId, projectRole: 'LEADER' },
            ...p.members.map((key) => ({ userId: userIds[key], projectRole: 'MEMBER' })),
          ],
        },
      },
    });

    for (const inv of p.invitations) {
      await tx.invitation.create({
        data: {
          projectId: project.id,
          senderId: leaderId,
          receiverId: userIds[inv.to],
          status: inv.status,
          message: inv.message,
          respondedAt: inv.status === 'PENDING' ? null : fromNow(-5),
        },
      });
      if (inv.status === 'PENDING') {
        await tx.notification.create({
          data: {
            userId: userIds[inv.to],
            type: 'INVITATION',
            message: `${users.find((u) => u.key === p.leader).name} invited you to join "${p.title}"`,
            link: '/invitations',
          },
        });
      }
    }

    for (const t of p.tasks) {
      const assignedToId = t.assignee ? userIds[t.assignee] : null;
      await tx.task.create({
        data: {
          projectId: project.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          deadline: t.deadline,
          assignedToId,
          createdById: leaderId,
        },
      });
      if (assignedToId && assignedToId !== leaderId && t.status !== 'DONE') {
        await tx.notification.create({
          data: {
            userId: assignedToId,
            type: 'TASK_ASSIGNED',
            message: `${users.find((u) => u.key === p.leader).name} assigned you a task: "${t.title}"`,
            link: `/projects/${project.id}/tasks`,
            isRead: t.status === 'IN_PROGRESS',
          },
        });
      }
    }

    for (const [i, [sender, content]] of p.messages.entries()) {
      await tx.message.create({
        data: {
          projectId: project.id,
          senderId: userIds[sender],
          content,
          createdAt: new Date(Date.now() - (p.messages.length - i) * 60 * 60 * 1000),
        },
      });
    }
  });
  return true;
}

async function main() {
  const skillIds = await seedSkills();
  const userIds = await seedUsers(skillIds);

  let created = 0;
  for (const p of projects) {
    if (await seedProject(p, userIds, skillIds)) created += 1;
  }

  console.log(
    `Seed complete: ${skills.length} skills, ${users.length} users, ${created} new demo project(s) ` +
      `(${projects.length - created} already present)`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
