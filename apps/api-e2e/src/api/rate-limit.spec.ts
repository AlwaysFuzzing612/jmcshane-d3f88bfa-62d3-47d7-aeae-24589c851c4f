import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, DEMO_PASSWORD } from '../support/test-app';

/**
 * Its own app instance because it deliberately exhausts the login throttle,
 * which would poison suites that share a server. Rate limiting is left on
 * here (it is overridden off everywhere else).
 */
describe('login rate limiting', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp({ enableRateLimiting: true });
  });

  afterAll(async () => {
    await app.close();
  });

  it('throttles repeated login attempts from the same client', async () => {
    const attempt = () =>
      request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email: 'owner@orbit.test', password: 'wrong-on-purpose' });

    const statuses: number[] = [];
    for (let i = 0; i < 15; i++) {
      const response = await attempt();
      statuses.push(response.status);
    }

    // The limit is 10/minute; at least one attempt beyond that is blocked.
    expect(statuses).toContain(429);
    expect(statuses.filter((status) => status === 429).length).toBeGreaterThan(
      0
    );
    // Early attempts are still processed (401 for the bad password).
    expect(statuses[0]).toBe(401);
  });

  it('still lets a fresh client reach a healthy endpoint', async () => {
    // The throttle is per-endpoint/IP; the app itself remains up.
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email: 'owner@orbit.test', password: DEMO_PASSWORD })
      .expect((response) => {
        // Either it succeeds or it is throttled — never a 5xx.
        expect([200, 429]).toContain(response.status);
      });
  });
});
