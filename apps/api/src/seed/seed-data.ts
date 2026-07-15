import { hash } from 'bcryptjs';
import { DataSource } from 'typeorm';
import {
  ROLE_LEVELS,
  RoleName,
  TaskCategory,
  TaskStatus,
} from '@taskhive/data';
import { PERMISSION_CATALOG, PermissionName } from '@taskhive/auth';
import {
  Organization,
  Permission,
  Role,
  Task,
  User,
} from '../app/entities';

export const DEMO_PASSWORD = 'Demo123!';

export const DEMO_ACCOUNTS = [
  { email: 'owner@orbit.test', name: 'Olivia Winters', role: RoleName.Owner, org: 'hq' },
  { email: 'admin@orbit.test', name: 'Andre Okafor', role: RoleName.Admin, org: 'hq' },
  { email: 'viewer@orbit.test', name: 'Vik Chandra', role: RoleName.Viewer, org: 'hq' },
  { email: 'owner@labs.test', name: 'Lena Osei', role: RoleName.Owner, org: 'labs' },
  { email: 'admin@labs.test', name: 'Aisha Bell', role: RoleName.Admin, org: 'labs' },
  { email: 'viewer@labs.test', name: 'Victor Ruiz', role: RoleName.Viewer, org: 'labs' },
] as const;

const SAMPLE_TASKS: Array<{
  title: string;
  description: string;
  status: TaskStatus;
  category: TaskCategory;
  org: 'hq' | 'labs';
  creator: string;
}> = [
  {
    title: 'Quarterly access review',
    description: 'Re-certify role assignments across both organizations.',
    status: TaskStatus.InProgress,
    category: TaskCategory.Work,
    org: 'hq',
    creator: 'owner@orbit.test',
  },
  {
    title: 'Draft on-call rotation',
    description: 'Cover the release week and the holiday gap.',
    status: TaskStatus.Todo,
    category: TaskCategory.Work,
    org: 'hq',
    creator: 'admin@orbit.test',
  },
  {
    title: 'Book team offsite venue',
    description: 'Somewhere within an hour of the office, capacity 40.',
    status: TaskStatus.Done,
    category: TaskCategory.Other,
    org: 'hq',
    creator: 'admin@orbit.test',
  },
  {
    title: 'Renew gym membership',
    description: '',
    status: TaskStatus.Todo,
    category: TaskCategory.Personal,
    org: 'hq',
    creator: 'owner@orbit.test',
  },
  {
    title: 'Prototype sensor calibration rig',
    description: 'Bench setup for the new pressure sensors.',
    status: TaskStatus.InProgress,
    category: TaskCategory.Work,
    org: 'labs',
    creator: 'admin@labs.test',
  },
  {
    title: 'Write up field trial results',
    description: 'Summarize the May trial data for the HQ review.',
    status: TaskStatus.Todo,
    category: TaskCategory.Work,
    org: 'labs',
    creator: 'owner@labs.test',
  },
  {
    title: 'Order replacement filament',
    description: 'PETG, two spools.',
    status: TaskStatus.Done,
    category: TaskCategory.Other,
    org: 'labs',
    creator: 'admin@labs.test',
  },
];

/**
 * Populates a database with two organizations (Orbit HQ → Orbit Labs), one
 * user per role in each, and a handful of tasks. Safe to run repeatedly:
 * it refuses to touch a database that already has users.
 */
export async function seedDatabase(
  dataSource: DataSource
): Promise<'seeded' | 'skipped'> {
  const userRepo = dataSource.getRepository(User);
  if ((await userRepo.count()) > 0) {
    return 'skipped';
  }

  const roleRepo = dataSource.getRepository(Role);
  const roles = new Map<RoleName, Role>();
  for (const name of Object.values(RoleName)) {
    roles.set(name, await roleRepo.save({ name, level: ROLE_LEVELS[name] }));
  }

  const permissionRepo = dataSource.getRepository(Permission);
  for (const [name, spec] of Object.entries(PERMISSION_CATALOG)) {
    await permissionRepo.save({
      name: name as PermissionName,
      description: spec.description,
      minLevel: spec.minLevel,
    });
  }

  const orgRepo = dataSource.getRepository(Organization);
  const hq = await orgRepo.save({ name: 'Orbit HQ', parentId: null });
  const labs = await orgRepo.save({ name: 'Orbit Labs', parentId: hq.id });
  const orgs = { hq, labs };

  const passwordHash = await hash(DEMO_PASSWORD, 10);
  const usersByEmail = new Map<string, User>();
  for (const account of DEMO_ACCOUNTS) {
    const user = await userRepo.save({
      email: account.email,
      displayName: account.name,
      passwordHash,
      roleId: roles.get(account.role)!.id,
      organizationId: orgs[account.org].id,
    });
    usersByEmail.set(account.email, user);
  }

  const taskRepo = dataSource.getRepository(Task);
  const positions = new Map<string, number>();
  for (const sample of SAMPLE_TASKS) {
    const key = `${sample.org}:${sample.status}`;
    const sortOrder = (positions.get(key) ?? 0) + 1;
    positions.set(key, sortOrder);
    await taskRepo.save({
      title: sample.title,
      description: sample.description,
      status: sample.status,
      category: sample.category,
      sortOrder,
      createdById: usersByEmail.get(sample.creator)!.id,
      organizationId: orgs[sample.org].id,
    });
  }

  return 'seeded';
}
