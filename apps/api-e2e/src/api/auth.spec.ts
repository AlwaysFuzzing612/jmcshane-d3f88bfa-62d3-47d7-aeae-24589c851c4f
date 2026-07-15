import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { authed, createTestApp, DEMO_PASSWORD, loginAs } from '../support/test-app';

describe('authentication', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('issues a token and the user profile on valid credentials', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'owner@orbit.test', password: DEMO_PASSWORD })
      .expect(200);

    expect(response.body.accessToken).toEqual(expect.any(String));
    expect(response.body.user).toMatchObject({
      email: 'owner@orbit.test',
      role: 'owner',
      organization: expect.objectContaining({ name: 'Orbit HQ' }),
    });
    expect(response.body.user.permissions).toContain('task:create');
    // The credential hash must never leave the server.
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('normalizes email casing and whitespace on login', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: '  Owner@Orbit.TEST ', password: DEMO_PASSWORD })
      .expect(200);
  });

  it('rejects a wrong password with a generic message', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'owner@orbit.test', password: 'not-the-password' })
      .expect(401);
    expect(response.body.message).toBe('Invalid email or password');
  });

  it('rejects an unknown email with the same generic message', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'ghost@orbit.test', password: DEMO_PASSWORD })
      .expect(401);
    expect(response.body.message).toBe('Invalid email or password');
  });

  it('validates the login payload shape', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'not-an-email', password: DEMO_PASSWORD })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'owner@orbit.test' })
      .expect(400);
  });

  it('returns the hydrated profile from /auth/me', async () => {
    const token = await loginAs(app, 'viewer@labs.test');
    const response = await authed(app, token).get('/api/auth/me').expect(200);
    expect(response.body).toMatchObject({
      email: 'viewer@labs.test',
      role: 'viewer',
      roleLevel: 1,
      organization: expect.objectContaining({ name: 'Orbit Labs' }),
      permissions: ['task:read'],
    });
  });
});
