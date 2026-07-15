import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import {
  authed,
  createTestApp,
  loginAs,
  TEST_JWT_SECRET,
} from '../support/test-app';

/**
 * Adversarial suite: every test here plays an attacker and must come away
 * empty-handed. A failure means a real authorization hole, not a bug.
 */
describe('security hardening', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('token handling', () => {
    const protectedEndpoints = [
      ['get', '/api/tasks'],
      ['post', '/api/tasks'],
      ['get', '/api/audit-log'],
      ['get', '/api/auth/me'],
    ] as const;

    it.each(protectedEndpoints)(
      'rejects %s %s without a token',
      async (method, url) => {
        await request(app.getHttpServer())[method](url).expect(401);
      }
    );

    it('rejects a token signed with the wrong secret', async () => {
      const forged = new JwtService({ secret: 'guessed-secret' }).sign({
        sub: '00000000-0000-4000-8000-000000000000',
        email: 'owner@orbit.test',
      });
      await authed(app, forged).get('/api/tasks').expect(401);
    });

    it('rejects an unsigned (alg: none) token', async () => {
      const encode = (part: object) =>
        Buffer.from(JSON.stringify(part)).toString('base64url');
      const unsigned = `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
        sub: '00000000-0000-4000-8000-000000000000',
        email: 'owner@orbit.test',
      })}.`;
      await authed(app, unsigned).get('/api/tasks').expect(401);
    });

    it('rejects an expired token', async () => {
      const expired = new JwtService({ secret: TEST_JWT_SECRET }).sign(
        { sub: '00000000-0000-4000-8000-000000000000', email: 'x@x.test' },
        { expiresIn: '-1s' }
      );
      await authed(app, expired).get('/api/tasks').expect(401);
    });

    it('rejects a valid-looking token for a user that does not exist', async () => {
      const orphaned = new JwtService({ secret: TEST_JWT_SECRET }).sign({
        sub: '00000000-0000-4000-8000-000000000000',
        email: 'deleted@orbit.test',
      });
      await authed(app, orphaned).get('/api/tasks').expect(401);
    });

    it('rejects a tampered payload (role/claims are never client data)', async () => {
      const legit = await loginAs(app, 'viewer@orbit.test');
      const [header, , signature] = legit.split('.');
      const swapped = Buffer.from(
        JSON.stringify({ sub: 'anything', email: 'owner@orbit.test' })
      ).toString('base64url');
      await authed(app, `${header}.${swapped}.${signature}`)
        .get('/api/tasks')
        .expect(401);
    });
  });

  describe('privilege escalation attempts', () => {
    it('viewer cannot reach any mutating verb on tasks', async () => {
      const viewer = await loginAs(app, 'viewer@orbit.test');
      const listing = await authed(app, viewer).get('/api/tasks').expect(200);
      const someId = listing.body[0].id;

      await authed(app, viewer).post('/api/tasks').send({ title: 'x' }).expect(403);
      await authed(app, viewer).put(`/api/tasks/${someId}`).send({ title: 'x' }).expect(403);
      await authed(app, viewer).delete(`/api/tasks/${someId}`).expect(403);
    });

    it('admin cannot smuggle a task into another organization', async () => {
      const admin = await loginAs(app, 'admin@labs.test');
      // organizationId is not part of the DTO; whitelisting must reject it.
      await authed(app, admin)
        .post('/api/tasks')
        .send({ title: 'planted', organizationId: 'some-other-org' })
        .expect(400);
    });

    it('update payloads cannot reassign ownership or organization', async () => {
      const admin = await loginAs(app, 'admin@labs.test');
      const listing = await authed(app, admin).get('/api/tasks').expect(200);
      await authed(app, admin)
        .put(`/api/tasks/${listing.body[0].id}`)
        .send({ organizationId: 'elsewhere', createdById: 'someone' })
        .expect(400);
    });
  });

  describe('cross-organization probing (IDOR)', () => {
    let labsAdmin: string;
    let hqTaskId: string;

    beforeAll(async () => {
      labsAdmin = await loginAs(app, 'admin@labs.test');
      const hqAdmin = await loginAs(app, 'admin@orbit.test');
      const listing = await authed(app, hqAdmin).get('/api/tasks');
      hqTaskId = listing.body.find(
        (task: { organizationName: string }) =>
          task.organizationName === 'Orbit HQ'
      ).id;
    });

    it('a child-org admin cannot read, edit, or delete a parent-org task', async () => {
      await authed(app, labsAdmin)
        .put(`/api/tasks/${hqTaskId}`)
        .send({ title: 'grabbed' })
        .expect(404);
      await authed(app, labsAdmin).delete(`/api/tasks/${hqTaskId}`).expect(404);
    });

    it('an out-of-scope id is indistinguishable from a missing one', async () => {
      const missingId = '11111111-1111-4111-8111-111111111111';
      const missing = await authed(app, labsAdmin)
        .put(`/api/tasks/${missingId}`)
        .send({ title: 'x' })
        .expect(404);
      const outOfScope = await authed(app, labsAdmin)
        .put(`/api/tasks/${hqTaskId}`)
        .send({ title: 'x' })
        .expect(404);
      expect(outOfScope.body.message).toBe(missing.body.message);
    });

    it('parent-org tasks never appear in a child-org listing', async () => {
      const listing = await authed(app, labsAdmin).get('/api/tasks').expect(200);
      const ids = listing.body.map((task: { id: string }) => task.id);
      expect(ids).not.toContain(hqTaskId);
    });
  });

  describe('input handling', () => {
    it('search input is treated as data, not SQL', async () => {
      const admin = await loginAs(app, 'admin@orbit.test');
      const response = await authed(app, admin)
        .get('/api/tasks')
        .query({ search: "'; DROP TABLE tasks; --" })
        .expect(200);
      expect(response.body).toEqual([]);
      // The table is still there.
      await authed(app, admin).get('/api/tasks').expect(200);
    });

    it('unknown body fields are rejected outright', async () => {
      const admin = await loginAs(app, 'admin@orbit.test');
      await authed(app, admin)
        .post('/api/tasks')
        .send({ title: 'ok', isAdminOnly: true })
        .expect(400);
    });

    it('malformed ids are rejected before touching the database', async () => {
      const admin = await loginAs(app, 'admin@orbit.test');
      await authed(app, admin)
        .put('/api/tasks/not-a-uuid')
        .send({ title: 'x' })
        .expect(400);
    });
  });

  describe('audit trail of an attack', () => {
    it('denied attempts show up in the audit log for owners', async () => {
      const viewer = await loginAs(app, 'viewer@orbit.test');
      await authed(app, viewer).post('/api/tasks').send({ title: 'x' }).expect(403);

      const owner = await loginAs(app, 'owner@orbit.test');
      const log = await authed(app, owner).get('/api/audit-log').expect(200);
      const denial = log.body.entries.find(
        (entry: { actorEmail: string; outcome: string }) =>
          entry.actorEmail === 'viewer@orbit.test' && entry.outcome === 'denied'
      );
      expect(denial).toBeDefined();
      expect(denial.action).toContain('task:create');
    });

    it('viewers cannot read the audit log itself', async () => {
      const viewer = await loginAs(app, 'viewer@orbit.test');
      await authed(app, viewer).get('/api/audit-log').expect(403);
    });
  });
});
