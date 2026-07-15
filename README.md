# TaskHive — Secure Task Management

A role-based task manager built as an NX monorepo: a NestJS API with JWT
authentication and organization-scoped RBAC, and an Angular dashboard. Every
request is authenticated, every mutation is authorized on the server, and every
task change and denied attempt is written to an audit log.

The stack is TypeScript end to end. SQLite is the default database so the
project runs with no external services; it swaps to Postgres (Supabase or
anything else) by setting one environment variable.

---

## Quick start

Requirements: Node 20+ and npm.

```bash
npm install
cp .env.example .env          # then set JWT_SECRET (see below)
npm run seed                  # create + seed the SQLite database
npm run api                   # http://localhost:3000/api
npm run dashboard             # http://localhost:4200  (separate terminal)
```

Open http://localhost:4200 and sign in. The login screen has one-click buttons
for the seeded accounts; every account uses the password `Demo123!`.

| Email | Role | Organization |
|-------|------|--------------|
| owner@orbit.test | Owner | Orbit HQ (parent) |
| admin@orbit.test | Admin | Orbit HQ (parent) |
| viewer@orbit.test | Viewer | Orbit HQ (parent) |
| owner@labs.test | Owner | Orbit Labs (child of HQ) |
| admin@labs.test | Admin | Orbit Labs (child of HQ) |
| viewer@labs.test | Viewer | Orbit Labs (child of HQ) |

Signing in as an HQ account and then a Labs account is the fastest way to see
organization scoping: HQ users see tasks from both organizations, Labs users see
only their own.

### Environment variables

Copy `.env.example` to `.env`. Generate a real secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

| Variable | Default | Purpose |
|----------|---------|---------|
| `JWT_SECRET` | — (required) | Signing key for access tokens. The app refuses to start without it. |
| `JWT_EXPIRES_IN` | `15m` | Access-token lifetime. |
| `API_PORT` | `3000` | API port. |
| `CORS_ORIGIN` | `http://localhost:4200` | Allowed browser origin. |
| `DB_PATH` | `data/taskhive.sqlite` | SQLite file path. Ignored when `DATABASE_URL` is set. |
| `DATABASE_URL` | — | Postgres connection string. When present, the API uses Postgres instead of SQLite. |

### Running on Postgres (Supabase)

Set `DATABASE_URL` to a Supabase connection string (use the connection
**pooler** URI from the dashboard) and the API switches drivers with no code
change:

```bash
DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres" npm run seed
DATABASE_URL="postgresql://..." npm run api
```

The schema is generated from the same TypeORM entities either way.

---

## Testing

```bash
npm test                      # all unit + integration suites (Jest)
npm run e2e                   # full-stack browser tests (Playwright)
```

- **`libs/auth`** — the RBAC engine: the full role × permission truth table and
  the organization-scope resolver.
- **`apps/api-e2e`** — the API booted against an in-memory database:
  - `auth.spec.ts` — login, `/auth/me`, generic error messages.
  - `tasks-rbac.spec.ts` — every endpoint exercised by every role, plus scoping.
  - `security.spec.ts` — the adversarial suite: forged / expired / `alg:none` /
    tampered tokens, privilege-escalation attempts, cross-organization IDOR
    probes (which must return 404 identically to a missing id), over-posting,
    and SQL injection treated as data.
  - `rate-limit.spec.ts` — the login throttle.
- **`apps/dashboard`** — SignalStore logic (filtering, optimistic move/delete
  rollback) and the login component.
- **`apps/dashboard-e2e`** — Playwright driving real login, task CRUD, status
  change, search, viewer read-only enforcement, audit-log gating, and org
  scoping against a freshly seeded API.

The e2e project starts both servers itself; the API resets and reseeds a
dedicated SQLite database on boot for a deterministic run.

---

## Architecture

### Monorepo layout

```
apps/
  api/            NestJS backend
  api-e2e/        API integration + security suites (Jest + supertest)
  dashboard/      Angular frontend
  dashboard-e2e/  Playwright end-to-end tests
libs/
  data/           Shared interfaces, DTO types, and enums
  auth/           RBAC engine + NestJS decorators and guards
```

**Why a monorepo.** The API and the dashboard share the exact same request and
response shapes. Putting those types in `libs/data` means a change to, say, the
task DTO is a single edit that both sides compile against — there is no second
copy of the contract to drift. `libs/auth` holds the permission catalog and the
scope resolver as framework-neutral functions, so the same rules that the API
enforces also drive which controls the UI renders. The two apps never import
each other; they only depend on the libs.

- **`libs/data`** — enums (`RoleName`, `TaskStatus`, `TaskCategory`,
  `AuditOutcome`), entity-facing interfaces, and the login / task / filter DTO
  types. No framework dependencies, so both Angular and Nest consume it.
- **`libs/auth`** — the permission catalog (permission → minimum role level),
  `roleHasPermission` / `permissionsForRole`, and `accessibleOrgIds`. A separate
  `@taskhive/auth/nest` entry point exports the `@Public()` /
  `@RequirePermissions()` decorators and the `JwtAuthGuard` / `PermissionsGuard`
  so the Nest-specific code stays out of the framework-neutral surface the
  frontend imports.

### Request lifecycle

Three guards run on every request, registered globally and in order:

1. **ThrottlerGuard** — rate limiting (stricter on login).
2. **JwtAuthGuard** — verifies the bearer token and rehydrates the user from the
   database on every request, so a role or membership change takes effect
   immediately instead of living on inside an old token. Routes marked
   `@Public()` (only login) skip it.
3. **PermissionsGuard** — checks the `@RequirePermissions(...)` metadata on the
   handler against the user's permissions, and records a denial to the audit
   log before rejecting.

Object-level authorization (does this task belong to a organization you can
reach?) happens in the service layer, because it needs to load the resource.

---

## Data model

Six entities. Users belong to one organization and hold one role; organizations
form a two-level tree; tasks belong to an organization; every action lands in the
audit log.

```mermaid
erDiagram
    ORGANIZATION ||--o{ ORGANIZATION : "parent of"
    ORGANIZATION ||--o{ USER : "has members"
    ORGANIZATION ||--o{ TASK : "owns"
    ROLE        ||--o{ USER : "assigned to"
    USER        ||--o{ TASK : "created"
    USER        ||--o{ AUDIT_LOG : "acted"

    ORGANIZATION {
        uuid id PK
        string name
        uuid parentId FK "null for top level"
    }
    ROLE {
        uuid id PK
        string name "owner | admin | viewer"
        int level "3 | 2 | 1"
    }
    PERMISSION {
        uuid id PK
        string name "e.g. task:create"
        int minLevel
    }
    USER {
        uuid id PK
        string email UK
        string displayName
        string passwordHash "bcrypt, never selected by default"
        uuid roleId FK
        uuid organizationId FK
    }
    TASK {
        uuid id PK
        string title
        string description
        string status "todo | in_progress | done"
        string category "work | personal | other"
        int sortOrder
        uuid createdById FK
        uuid organizationId FK
        datetime createdAt
        datetime updatedAt
    }
    AUDIT_LOG {
        uuid id PK
        uuid actorId FK
        string actorEmail
        string action
        string resourceType
        uuid resourceId
        string outcome "allowed | denied"
        string detail
        datetime createdAt
    }
```

Notes:

- **Organizations** are two levels deep. `parentId` is null at the top; a child
  points to its parent. The seed builds Orbit HQ → Orbit Labs.
- **Roles** carry a numeric `level`. Inheritance is the level comparison:
  Owner (3) holds everything Admin (2) holds, which holds everything
  Viewer (1) holds.
- **Permissions** are persisted for inspectability, but authorization decisions
  run against the code catalog in `libs/auth` (see below) so a check never costs
  a query.
- **Password hashes** use a `select: false` column, so they are excluded from
  ordinary reads and only loaded on the login path.

---

## Access control

### Roles and permissions

The permission catalog lives in `libs/auth/src/lib/permissions.ts` and is the
single source of truth:

| Permission | Min level | Viewer (1) | Admin (2) | Owner (3) |
|------------|:---------:|:----------:|:---------:|:---------:|
| `task:read` | 1 | ✓ | ✓ | ✓ |
| `task:create` | 2 | | ✓ | ✓ |
| `task:update` | 2 | | ✓ | ✓ |
| `task:delete` | 2 | | ✓ | ✓ |
| `audit:read` | 2 | | ✓ | ✓ |
| `org:manage` | 3 | | | ✓ |

A role holds a permission when its level meets the permission's minimum, which
is how inheritance falls out for free. The catalog is seeded into the
`permissions` table too, so it is visible in the database, but runtime checks use
the in-memory map.

### Organization scoping

Task visibility is resolved by `accessibleOrgIds(userOrgId, orgs)`: your own
organization plus any organization whose parent is yours. Because the hierarchy
is two levels, one pass over the organization list is enough. Members of a child
organization never gain access upward or sideways.

Every task query filters on that list. A single-task lookup (edit/delete) that
falls outside the list returns **404 — identical to a genuinely missing id** —
so a caller cannot use the response to learn whether a task exists in another
organization.

### How JWT ties in

Login verifies the bcrypt hash and issues a short-lived JWT whose subject is the
user id. On each subsequent request the `JwtAuthGuard` verifies the signature and
loads the user — role, organization, and computed permission list — fresh from
the database, attaching it to the request. Controllers read that hydrated user;
the token itself only ever carries an id, never a role or permission, so a
tampered payload buys an attacker nothing.

The dashboard mirrors permissions for presentation only: a structural
`*appHasPermission` directive hides controls a role lacks. This is never the
security boundary — the API rejects a forged write independently, and there is
an e2e test that logs in as a viewer and confirms a hand-made POST still gets a
403.

---

## API

Base URL `http://localhost:3000/api`. All routes except login require an
`Authorization: Bearer <token>` header.

| Method | Path | Permission | Description |
|--------|------|------------|-------------|
| POST | `/auth/login` | public | Exchange credentials for a token. |
| GET | `/auth/me` | authenticated | The current user, role, org, and permissions. |
| GET | `/tasks` | `task:read` | List accessible tasks. Filters: `status`, `category`, `search`. |
| POST | `/tasks` | `task:create` | Create a task in the caller's organization. |
| PUT | `/tasks/:id` | `task:update` | Update a task within scope. |
| DELETE | `/tasks/:id` | `task:delete` | Delete a task within scope. |
| GET | `/audit-log` | `audit:read` | Paged audit entries (Owner/Admin only). |

### Samples

**Login**

```http
POST /api/auth/login
Content-Type: application/json

{ "email": "admin@orbit.test", "password": "Demo123!" }
```

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "…",
    "email": "admin@orbit.test",
    "displayName": "Andre Okafor",
    "role": "admin",
    "roleLevel": 2,
    "organization": { "id": "…", "name": "Orbit HQ", "parentId": null },
    "permissions": ["task:read", "task:create", "task:update", "task:delete", "audit:read"]
  }
}
```

**Create a task**

```http
POST /api/tasks
Authorization: Bearer <token>
Content-Type: application/json

{ "title": "Rotate signing keys", "description": "Quarterly", "category": "work" }
```

```json
{
  "id": "…",
  "title": "Rotate signing keys",
  "description": "Quarterly",
  "status": "todo",
  "category": "work",
  "sortOrder": 3,
  "organizationId": "…",
  "organizationName": "Orbit HQ",
  "createdById": "…",
  "createdByName": "Andre Okafor",
  "createdAt": "2026-07-15T…",
  "updatedAt": "2026-07-15T…"
}
```

**A viewer attempting to create** → `403`; the attempt is recorded in the audit
log. **A cross-organization edit** → `404`, indistinguishable from a missing id.

---

## Security summary

- Real JWT auth; no mock or bypass path. Login is rate limited and compares
  against a placeholder hash for unknown emails so timing does not reveal which
  accounts exist.
- Passwords stored as bcrypt hashes in a non-selected column.
- Authorization enforced server-side on every request; the UI only mirrors it.
- Deny by default: the global guard protects everything except an explicit
  `@Public()` login route.
- Validation via `class-validator` DTOs with a global pipe set to `whitelist` +
  `forbidNonWhitelisted`, so unexpected fields (e.g. an injected
  `organizationId`) are rejected rather than silently ignored.
- `helmet` for security headers and a locked-down CORS origin.
- No information leaks on ids: out-of-scope resources 404 like missing ones.
- Every mutation and every denial is audited.

---

## Tradeoffs and unfinished areas

These were conscious choices to fit the time box; each has a clear production
path.

- **`synchronize: true`** builds the schema from entities on startup. Fast for a
  reviewable demo; production would use generated migrations.
- **One role per user.** The role model is single-role. Multi-role or per-user
  grants would move the catalog fully into the database.
- **User provisioning is via the seed script**, not a sign-up/admin UI — the
  assessment centers on RBAC, not onboarding. Login is the only auth screen.
- **Token stored in `localStorage`** with an HTTP interceptor. Simple and works
  through the proxy/rewrite; the XSS-hardened alternative is an httpOnly,
  SameSite cookie with a CSRF token, noted below.
- **No refresh tokens.** Access tokens are short-lived and re-login is required
  on expiry.
- **Drag-and-drop persists status on cross-column moves**; fine-grained
  within-column reordering is visual only.

## Future considerations

- **Advanced role delegation** — let an Owner grant a scoped subset of their
  permissions to another user, backed by the already-persisted permission table.
- **Production auth hardening** — refresh tokens with rotation, httpOnly +
  SameSite cookies, and CSRF tokens for cookie-based sessions.
- **RBAC caching** — the guard hydrates the user per request for correctness;
  at scale, cache the user/permission set with short TTL invalidation on role
  change.
- **Scaling permission checks** — the level-based catalog is already O(1); the
  next step is pushing organization-scope filtering into indexed queries (there
  is already an index on `task.organizationId`) and denormalizing the org tree
  for deeper hierarchies.

---

## Spec-first workflow

This was built spec-first with [GitHub Spec Kit](https://github.com/github/spec-kit).
The feature specification, implementation plan, and task breakdown live under
[`specs/001-secure-task-rbac/`](specs/001-secure-task-rbac); the project
principles are in [`.specify/memory/constitution.md`](.specify/memory/constitution.md).
All were written before the implementation.
