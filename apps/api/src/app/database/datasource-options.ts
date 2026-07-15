import { mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { DataSourceOptions } from 'typeorm';
import {
  AuditLog,
  Organization,
  Permission,
  Role,
  Task,
  User,
} from '../entities';

export const ENTITIES = [Organization, Role, Permission, User, Task, AuditLog];

export const DEFAULT_DB_PATH = 'data/taskhive.sqlite';

export interface DatabaseSettings {
  /** Postgres connection string; when set, Postgres is used instead of SQLite. */
  databaseUrl?: string;
  /** SQLite file path (or ':memory:'); used when no Postgres URL is provided. */
  databasePath?: string;
}

/**
 * Shared between the app, the seed script, and the integration tests so they
 * all run against an identical schema. SQLite is the zero-setup default so a
 * reviewer can clone and run; pointing DATABASE_URL at a Postgres instance
 * (e.g. Supabase) switches drivers with no code changes. `synchronize` is
 * acceptable for a reviewable demo — production would use generated migrations.
 */
export function buildDataSourceOptions(
  settings: DatabaseSettings
): DataSourceOptions {
  if (settings.databaseUrl) {
    return {
      type: 'postgres',
      url: settings.databaseUrl,
      entities: ENTITIES,
      synchronize: true,
      // Managed Postgres (Supabase et al.) terminates TLS with its own CA.
      ssl: { rejectUnauthorized: false },
    };
  }

  const databasePath = settings.databasePath ?? DEFAULT_DB_PATH;
  if (databasePath !== ':memory:') {
    mkdirSync(dirname(resolve(databasePath)), { recursive: true });
  }

  return {
    type: 'better-sqlite3',
    database: databasePath,
    entities: ENTITIES,
    synchronize: true,
  };
}

/** Reads database configuration from the environment. */
export function databaseSettingsFromEnv(
  env: NodeJS.ProcessEnv = process.env
): DatabaseSettings {
  return {
    databaseUrl: env.DATABASE_URL,
    databasePath: env.DB_PATH ?? DEFAULT_DB_PATH,
  };
}
