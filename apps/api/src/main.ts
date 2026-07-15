import { existsSync, rmSync } from 'fs';
import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';
import helmet from 'helmet';
import { AppModule } from './app/app.module';
import { seedDatabase } from './seed/seed-data';

/**
 * Drops the SQLite files before the connection opens. Used by the e2e run so
 * each pass starts from a known, freshly seeded state. Never touches Postgres.
 */
function resetSqliteIfRequested(): void {
  const dbPath = process.env.DB_PATH;
  if (
    process.env.RESET_DB !== 'true' ||
    process.env.DATABASE_URL ||
    !dbPath ||
    dbPath === ':memory:'
  ) {
    return;
  }
  for (const suffix of ['', '-shm', '-wal']) {
    const file = `${dbPath}${suffix}`;
    if (existsSync(file)) {
      rmSync(file);
    }
  }
}

async function bootstrap() {
  resetSqliteIfRequested();
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  // Opt-in convenience for demos and e2e: seed on an empty database.
  if (config.get('SEED_ON_BOOT') === 'true') {
    const result = await seedDatabase(app.get(DataSource));
    Logger.log(`Seed on boot: ${result}`);
  }

  app.use(helmet());
  app.enableCors({
    origin: config.get('CORS_ORIGIN') ?? 'http://localhost:4200',
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    })
  );
  app.setGlobalPrefix('api');

  const port = config.get('API_PORT') ?? 3000;
  await app.listen(port);
  Logger.log(`API listening on http://localhost:${port}/api`);
}

bootstrap();
