// Cloudinary is mocked: these tests check our validation, permissions and
// database/storage consistency without real credentials or network calls.
jest.mock('../../src/config/cloudinary', () => ({
  uploader: { upload_stream: jest.fn(), destroy: jest.fn() },
}));

const cloudinary = require('../../src/config/cloudinary');
const { prisma, resetDb, createUser, loginAs, userWithAgent, createProject, addMember } = require('../helpers');

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
let counter = 0;

const mockUploadSuccess = () =>
  cloudinary.uploader.upload_stream.mockImplementation((options, cb) => ({
    end: () => {
      counter += 1;
      cb(null, {
        secure_url: `https://res.cloudinary.com/demo/image/upload/${counter}.png`,
        public_id: `${options.folder}/${counter}`,
        resource_type: 'image',
      });
    },
  }));

let leaderAgent, project, member, memberAgent;
beforeEach(async () => {
  await resetDb();
  jest.clearAllMocks();
  cloudinary.uploader.destroy.mockResolvedValue({ result: 'ok' });
  mockUploadSuccess();
  Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'demo', CLOUDINARY_API_KEY: 'k', CLOUDINARY_API_SECRET: 's' });
  ({ agent: leaderAgent } = await userWithAgent({ role: 'LEADER' }));
  project = await createProject(leaderAgent);
  ({ user: member, agent: memberAgent } = await userWithAgent());
  await addMember(project.id, member.id);
});
afterAll(() => prisma.$disconnect());

const url = () => `/api/v1/projects/${project.id}/attachments`;
const upload = (agent, buf = PNG, name = 'shot.png', contentType = 'image/png') =>
  agent.post(url()).attach('file', buf, { filename: name, contentType });

describe('uploading', () => {
  test('a member uploads a file: stored in Cloudinary and recorded in the database', async () => {
    const res = await upload(memberAgent);
    expect(res.status).toBe(201);
    expect(res.body.data.attachment).toMatchObject({
      fileName: 'shot.png',
      mimeType: 'image/png',
      size: PNG.length,
      uploadedBy: { id: member.id },
    });
    expect(res.body.data.attachment.fileUrl).toMatch(/^https:\/\//);
    expect(cloudinary.uploader.upload_stream.mock.calls[0][0].folder).toBe(`skillbridge/projects/${project.id}`);

    const list = await leaderAgent.get(url());
    expect(list.body.data.attachments).toHaveLength(1);
    expect(list.body.pagination.total).toBe(1);
  });

  test('rejects disallowed types, spoofed content, empty files and oversized files', async () => {
    expect((await upload(memberAgent, Buffer.from('MZ'), 'x.exe', 'application/x-msdownload')).status).toBe(400);
    expect((await upload(memberAgent, PNG, 'shot.pdf', 'image/png')).status).toBe(400); // extension mismatch
    const spoof = await upload(memberAgent, Buffer.from('MZ not a png'), 'fake.png', 'image/png');
    expect(spoof.status).toBe(400);
    expect(spoof.body.message).toBe('File content does not match its type');
    expect((await upload(memberAgent, Buffer.alloc(0), 'empty.txt', 'text/plain')).status).toBe(400);
    const big = Buffer.concat([PNG, Buffer.alloc(5 * 1024 * 1024)]);
    expect((await upload(memberAgent, big)).status).toBe(413);
    expect((await memberAgent.post(url())).status).toBe(400); // no file
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    expect(await prisma.attachment.count()).toBe(0);
  });

  test('a storage failure returns 502 and leaves no database row', async () => {
    cloudinary.uploader.upload_stream.mockImplementation((options, cb) => ({ end: () => cb(new Error('down')) }));
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect((await upload(memberAgent)).status).toBe(502);
    spy.mockRestore();
    expect(await prisma.attachment.count()).toBe(0);
  });

  test('a database failure removes the already-uploaded file', async () => {
    const spy = jest.spyOn(prisma.attachment, 'create').mockRejectedValue(new Error('db down'));
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect((await upload(memberAgent)).status).toBe(500);
    spy.mockRestore();
    log.mockRestore();
    expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(1);
  });

  test('returns 503 without buffering when storage is not configured', async () => {
    delete process.env.CLOUDINARY_API_SECRET;
    const res = await upload(memberAgent);
    expect(res.status).toBe(503);
    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });

  test('outsiders cannot upload or list', async () => {
    const outsider = await loginAs(await createUser());
    expect((await upload(outsider)).status).toBe(403);
    expect((await outsider.get(url())).status).toBe(403);
  });
});

describe('deleting', () => {
  test('only the uploader or the leader can delete; the stored file is removed too', async () => {
    const id = (await upload(memberAgent)).body.data.attachment.id;
    const { user: other, agent: otherAgent } = await userWithAgent();
    await addMember(project.id, other.id);

    expect((await otherAgent.delete(`${url()}/${id}`)).status).toBe(403);
    expect((await memberAgent.delete(`${url()}/${id}`)).status).toBe(200);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(expect.stringContaining('skillbridge/projects/'), {
      resource_type: 'image',
    });
    expect((await memberAgent.delete(`${url()}/${id}`)).status).toBe(404);

    const id2 = (await upload(memberAgent)).body.data.attachment.id;
    expect((await leaderAgent.delete(`${url()}/${id2}`)).status).toBe(200);
  });

  test('deleting a project removes its stored files', async () => {
    await upload(memberAgent);
    await upload(memberAgent);
    expect((await leaderAgent.delete(`/api/v1/projects/${project.id}`)).status).toBe(200);
    expect(cloudinary.uploader.destroy).toHaveBeenCalledTimes(2);
    expect(await prisma.attachment.count()).toBe(0);
  });
});
