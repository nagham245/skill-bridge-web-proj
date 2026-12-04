// Helpers shared by analytics and admin statistics

// [{ status: 'TODO', _count: { _all: 3 } }] -> { TODO: 3, IN_PROGRESS: 0, DONE: 0 }
const countBy = (rows, key, keys) => {
  const out = Object.fromEntries(keys.map((k) => [k, 0]));
  for (const row of rows) out[row[key]] = row._count._all;
  return out;
};

// percentage with one decimal, 0 when there is nothing to measure
const percent = (part, total) => (total ? Math.round((part / total) * 1000) / 10 : 0);

const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'];
const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const PROJECT_STATUSES = ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'];
const INVITATION_STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED'];
const ROLES = ['ADMIN', 'LEADER', 'MEMBER'];
const PROFICIENCY_RANK = { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3 };

module.exports = {
  countBy,
  percent,
  TASK_STATUSES,
  TASK_PRIORITIES,
  PROJECT_STATUSES,
  INVITATION_STATUSES,
  ROLES,
  PROFICIENCY_RANK,
};
