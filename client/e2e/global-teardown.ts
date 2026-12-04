import { createRequire } from 'node:module';
import path from 'node:path';
import type { FullConfig } from '@playwright/test';

// Removes everything the end-to-end suite created, so repeated runs leave the database as the seed made it.
// Test data is recognisable by convention: accounts use @e2e.test emails and catalogue skills are named "E2E skill …".
// Deleting those users and the projects they lead cascades to memberships, invitations, tasks, messages,
// attachments and notifications. The API has no endpoint to delete skills, so cleanup talks to the database
// directly through the backend's own Prisma client (read from the repository root; nothing in the backend changes).
export default async function globalTeardown(config: FullConfig) {
  const repoRoot = path.resolve(path.dirname(config.configFile ?? process.cwd()), '..');
  const requireFromRoot = createRequire(path.join(repoRoot, 'package.json'));

  let prisma: { $disconnect(): Promise<void>; [model: string]: any };
  try {
    requireFromRoot('dotenv').config({ path: path.join(repoRoot, '.env'), quiet: true });
    const { PrismaClient } = requireFromRoot('@prisma/client');
    prisma = new PrismaClient();
  } catch (err) {
    console.warn(`[e2e cleanup] skipped: could not load the backend's Prisma client (${(err as Error).message})`);
    return;
  }

  try {
    const users: { id: number }[] = await prisma.user.findMany({ where: { email: { endsWith: '@e2e.test' } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    const [projects, deletedUsers, skills] = await prisma.$transaction([
      prisma.project.deleteMany({ where: { leaderId: { in: ids } } }),
      prisma.user.deleteMany({ where: { id: { in: ids } } }),
      prisma.skill.deleteMany({ where: { name: { startsWith: 'E2E skill ' } } }),
    ]);
    console.log(`[e2e cleanup] removed ${deletedUsers.count} test users, ${projects.count} test projects and ${skills.count} test skills`);
  } catch (err) {
    console.warn(`[e2e cleanup] failed: ${(err as Error).message}`);
  } finally {
    await prisma.$disconnect();
  }
}
