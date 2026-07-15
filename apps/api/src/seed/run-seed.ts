import { config as loadEnv } from 'dotenv';
import { DataSource } from 'typeorm';
import {
  buildDataSourceOptions,
  databaseSettingsFromEnv,
} from '../app/database/datasource-options';
import { DEMO_ACCOUNTS, DEMO_PASSWORD, seedDatabase } from './seed-data';

async function main() {
  loadEnv();
  const settings = databaseSettingsFromEnv();
  const target = settings.databaseUrl ? 'Postgres (DATABASE_URL)' : settings.databasePath;
  const dataSource = new DataSource(buildDataSourceOptions(settings));
  await dataSource.initialize();

  try {
    const result = await seedDatabase(dataSource);
    if (result === 'skipped') {
      console.log(`Database at ${target} already has users; nothing to do.`);
      console.log('Delete the file (or truncate the DB) and re-run to reseed.');
      return;
    }

    console.log(`Seeded ${target}. Demo accounts (password: ${DEMO_PASSWORD}):`);
    console.table(
      DEMO_ACCOUNTS.map((account) => ({
        email: account.email,
        role: account.role,
        organization: account.org === 'hq' ? 'Orbit HQ' : 'Orbit Labs',
      }))
    );
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error('Seed failed:', error);
  process.exitCode = 1;
});
