import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../api/src/app/app.module';
import { DEMO_PASSWORD, seedDatabase } from '../../../api/src/seed/seed-data';

export { DEMO_PASSWORD };

export const TEST_JWT_SECRET = 'integration-test-secret-not-for-production';

interface TestAppOptions {
  /**
   * Rate limiting is disabled by default so suites can log in freely; the
   * dedicated rate-limit suite opts back in to exercise the real guard.
   */
  enableRateLimiting?: boolean;
}

/** Boots the real AppModule with the same pipes/prefix as main.ts. */
export async function createTestApp(
  options: TestAppOptions = {}
): Promise<INestApplication> {
  process.env.THROTTLE_DISABLED = options.enableRateLimiting ? 'false' : 'true';
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );
  app.setGlobalPrefix('api');
  await app.init();

  await seedDatabase(app.get(DataSource));
  return app;
}

export async function loginAs(
  app: INestApplication,
  email: string,
  password: string = DEMO_PASSWORD
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/auth/login')
    .send({ email, password })
    .expect(200);
  return response.body.accessToken;
}

export function authed(app: INestApplication, token: string) {
  const server = app.getHttpServer();
  const withAuth = (req: request.Test) =>
    req.set('Authorization', `Bearer ${token}`);
  return {
    get: (url: string) => withAuth(request(server).get(url)),
    post: (url: string) => withAuth(request(server).post(url)),
    put: (url: string) => withAuth(request(server).put(url)),
    delete: (url: string) => withAuth(request(server).delete(url)),
  };
}
