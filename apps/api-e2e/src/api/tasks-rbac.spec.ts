import { INestApplication } from '@nestjs/common';
import { TaskDto } from '@taskhive/data';
import { authed, createTestApp, loginAs } from '../support/test-app';

describe('task endpoints under RBAC', () => {
  let app: INestApplication;
  let tokens: Record<string, string>;

  beforeAll(async () => {
    app = await createTestApp();
    tokens = {
      hqOwner: await loginAs(app, 'owner@orbit.test'),
      hqAdmin: await loginAs(app, 'admin@orbit.test'),
      hqViewer: await loginAs(app, 'viewer@orbit.test'),
      labsOwner: await loginAs(app, 'owner@labs.test'),
      labsAdmin: await loginAs(app, 'admin@labs.test'),
      labsViewer: await loginAs(app, 'viewer@labs.test'),
    };
  });

  afterAll(async () => {
    await app.close();
  });

  describe('visibility scoping', () => {
    it('lets HQ members see HQ and Labs tasks (parent reaches children)', async () => {
      const response = await authed(app, tokens.hqViewer)
        .get('/api/tasks')
        .expect(200);
      const orgNames = new Set(
        response.body.map((task: TaskDto) => task.organizationName)
      );
      expect(orgNames).toEqual(new Set(['Orbit HQ', 'Orbit Labs']));
    });

    it('limits Labs members to Labs tasks (children never reach up)', async () => {
      const response = await authed(app, tokens.labsOwner)
        .get('/api/tasks')
        .expect(200);
      const orgNames = new Set(
        response.body.map((task: TaskDto) => task.organizationName)
      );
      expect(orgNames).toEqual(new Set(['Orbit Labs']));
    });

    it('applies status, category, and search filters', async () => {
      const byStatus = await authed(app, tokens.hqAdmin)
        .get('/api/tasks?status=done')
        .expect(200);
      expect(
        byStatus.body.every((task: TaskDto) => task.status === 'done')
      ).toBe(true);

      const byCategory = await authed(app, tokens.hqAdmin)
        .get('/api/tasks?category=personal')
        .expect(200);
      expect(
        byCategory.body.every((task: TaskDto) => task.category === 'personal')
      ).toBe(true);

      const bySearch = await authed(app, tokens.hqAdmin)
        .get('/api/tasks?search=offsite')
        .expect(200);
      expect(bySearch.body.length).toBeGreaterThan(0);
      expect(bySearch.body[0].title.toLowerCase()).toContain('offsite');
    });

    it('rejects unknown filter values', async () => {
      await authed(app, tokens.hqAdmin)
        .get('/api/tasks?status=exploded')
        .expect(400);
    });
  });

  describe('create', () => {
    it.each([
      ['hqOwner', 'Orbit HQ'],
      ['hqAdmin', 'Orbit HQ'],
      ['labsAdmin', 'Orbit Labs'],
    ])('%s can create a task in their own org', async (who, orgName) => {
      const response = await authed(app, tokens[who])
        .post('/api/tasks')
        .send({ title: `created by ${who}`, category: 'work' })
        .expect(201);
      expect(response.body.organizationName).toBe(orgName);
      expect(response.body.status).toBe('todo');
      expect(response.body.sortOrder).toBeGreaterThan(0);
    });

    it.each(['hqViewer', 'labsViewer'])(
      '%s cannot create tasks',
      async (who) => {
        await authed(app, tokens[who])
          .post('/api/tasks')
          .send({ title: 'should not exist' })
          .expect(403);
      }
    );

    it('rejects a blank title', async () => {
      await authed(app, tokens.hqAdmin)
        .post('/api/tasks')
        .send({ title: '' })
        .expect(400);
    });
  });

  describe('update and delete', () => {
    async function labsTaskId(): Promise<string> {
      const response = await authed(app, tokens.labsAdmin).get('/api/tasks');
      return response.body[0].id;
    }

    it('lets an admin edit tasks in their org', async () => {
      const id = await labsTaskId();
      const response = await authed(app, tokens.labsAdmin)
        .put(`/api/tasks/${id}`)
        .send({ status: 'done' })
        .expect(200);
      expect(response.body.status).toBe('done');
    });

    it('lets an HQ admin edit a child-org task', async () => {
      const id = await labsTaskId();
      await authed(app, tokens.hqAdmin)
        .put(`/api/tasks/${id}`)
        .send({ description: 'reviewed from HQ' })
        .expect(200);
    });

    it('blocks viewers from editing anything they can see', async () => {
      const id = await labsTaskId();
      await authed(app, tokens.labsViewer)
        .put(`/api/tasks/${id}`)
        .send({ title: 'defaced' })
        .expect(403);
    });

    it('deletes a task and returns 404 for a repeat delete', async () => {
      const created = await authed(app, tokens.hqAdmin)
        .post('/api/tasks')
        .send({ title: 'temporary' })
        .expect(201);
      await authed(app, tokens.hqAdmin)
        .delete(`/api/tasks/${created.body.id}`)
        .expect(204);
      await authed(app, tokens.hqAdmin)
        .delete(`/api/tasks/${created.body.id}`)
        .expect(404);
    });

    it('blocks viewers from deleting', async () => {
      const id = await labsTaskId();
      await authed(app, tokens.hqViewer)
        .delete(`/api/tasks/${id}`)
        .expect(403);
    });
  });
});
