# Implementation Plan: Secure Task Management with Org-Scoped RBAC

**Branch**: `001-secure-task-rbac` | **Date**: 2026-07-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-secure-task-rbac/spec.md`

## Summary

A task manager where every request is authenticated with JWT and authorized by
an org-scoped RBAC layer. NX monorepo with a NestJS API, an Angular dashboard,
and two shared libs: `data` (contracts) and `auth` (RBAC engine + Nest
decorators/guards). SQLite via TypeORM keeps reviewer setup at zero; the schema
is Postgres-portable.

## Technical Context

**Language/Version**: TypeScript 5.x on Node 24 LTS

**Primary Dependencies**: NX (latest), NestJS 11, TypeORM 0.3, @nestjs/jwt,
bcryptjs, class-validator, @nestjs/throttler, helmet; Angular (latest, standalone
APIs), @ngrx/signals (SignalStore), Angular CDK (drag-drop), TailwindCSS

**Storage**: SQLite (better-sqlite3 driver) for dev/demo; in-memory SQLite for
integration tests; entities/queries kept Postgres-compatible

**Testing**: Jest (API unit + supertest integration + security suite; dashboard
component/store tests), Playwright (full-stack e2e)

**Target Platform**: Local dev — API on :3000 (global prefix `/api`), dashboard
on :4200 with dev-server proxy to the API

**Project Type**: Web application (API + SPA) in an NX workspace

**Performance Goals**: Instant-feel dashboard interactions; permission checks
are in-process map lookups (no extra queries beyond user hydration)

**Constraints**: No external services; one `.env` file; seeded demo data;
~8h scope discipline

**Scale/Scope**: 2 orgs (parent + child) × 3 roles seeded; 5 API endpoint
groups; 1 dashboard page + login

## Constitution Check

| Principle | Status | Notes |
|---|---|---|
| Security first | PASS | Global JWT guard, server-side authz, hashed passwords, env secrets |
| Deny by default | PASS | Global guard + explicit `@Public()` opt-out for login only; permission guard requires explicit grants |
| Test what matters | PASS | RBAC unit suite, endpoint integration suite, dedicated security suite, Playwright journeys |
| Modular monorepo | PASS | `libs/data` contracts, `libs/auth` RBAC engine; apps never import each other |
| Auditability | PASS | AuditLog entity + console mirror; denials recorded from the authz layer |
| Honest documentation | PASS | README tradeoffs section is a deliverable |

## Design Decisions

### Authentication
- `POST /api/auth/login` (throttled) verifies bcrypt hash, returns JWT
  (`sub`, `email`, 15 min expiry by default, secret from `.env`).
- `JwtAuthGuard` registered as a global `APP_GUARD`; routes marked `@Public()`
  (login only) bypass it. The guard hydrates `request.user` fresh from the DB
  on every request so role/org changes take effect immediately — acceptable at
  this scale, flagged under RBAC caching in future considerations.
- No Passport: a thin guard around `@nestjs/jwt` keeps the auth path readable
  and easier to reason about in review.
- Token storage on the client: localStorage + HTTP interceptor. XSS tradeoff
  and the httpOnly-cookie alternative documented in the README.

### RBAC engine (`libs/auth`)
- Roles carry a numeric level: Viewer(1) < Admin(2) < Owner(3).
- Permission catalog is code-as-source-of-truth: a map of permission name →
  minimum role level (`task:read`:1, `task:create`:2, `task:update`:2,
  `task:delete`:2, `audit:read`:2, `org:manage`:3). Role inheritance falls out
  of the level comparison — every permission a lower role holds is held by
  higher roles.
- Role and Permission are also persisted as entities (seeded from the catalog)
  to satisfy the data model and keep a path to DB-driven grants.
- `@RequirePermissions('task:create')` metadata decorator + `PermissionsGuard`
  enforce grants; denials raise 403 and write an audit entry.
- Org scoping helper: `accessibleOrgIds(user)` returns the user's org id plus
  descendant org ids (one level down per the 2-level hierarchy). Task queries
  filter by this list; single-task lookups outside it return 404 (no existence
  leak).

### Data model
- `User` (email unique, passwordHash, role FK, organization FK)
- `Organization` (name, parent FK nullable — max depth 2 enforced by seed/service)
- `Role` (name, level), `Permission` (name, description, minLevel)
- `Task` (title, description, status enum todo|in_progress|done, category
  work|personal|other, sortOrder, creator FK, organization FK, timestamps)
- `AuditLog` (actorId, actorEmail, action, resourceType, resourceId, outcome
  allowed|denied, detail, createdAt)

### API surface
```
POST   /api/auth/login      public, throttled
GET    /api/auth/me         current user + role + org + permissions
GET    /api/tasks           org-scoped list (+ filters)
POST   /api/tasks           task:create
PUT    /api/tasks/:id       task:update (scope-checked)
DELETE /api/tasks/:id       task:delete (scope-checked)
GET    /api/audit-log       audit:read (Owner/Admin)
```
- Validation: class-validator DTOs, global pipe with `whitelist` +
  `forbidNonWhitelisted`.
- helmet + CORS locked to the dashboard origin.

### Dashboard (Angular)
- Standalone components; routes: `/login`, `/board` (guarded).
- SignalStore slices: `AuthStore` (token, user, permissions; persisted token),
  `TasksStore` (entities, filters, sort, optimistic drag-drop with rollback).
- CDK DragDrop across three status columns; category chips + text filter +
  sort control; completion bar chart (hand-rolled SVG — no chart dependency);
  dark/light toggle (class strategy, persisted); keyboard shortcuts
  (n: new task, /: focus filter, t: toggle theme).
- UI hides controls the user lacks permissions for (`*appHasPermission`
  structural directive reading AuthStore) — presentation only; the API is the
  enforcement point.

### Testing
- `libs/auth`: pure unit tests of the permission matrix and org-scope helper —
  the full role × permission truth table.
- API integration (Jest + supertest, in-memory SQLite): auth flows and every
  endpoint per role.
- Security suite: forged/expired/`alg:none`-style tampered tokens, missing
  token, Viewer write attempts, cross-org read/write/delete (expect 404/403,
  no leak), payload smuggling (extra fields rejected), login rate-limit.
- Dashboard: store logic + login/board component tests.
- Playwright: seeded-login journeys — owner CRUD + drag-drop; viewer sees
  read-only board and gets refused on forced actions; audit page role gating.

## Project Structure

### Documentation (this feature)

```text
specs/001-secure-task-rbac/
├── spec.md
├── plan.md
├── tasks.md
└── checklists/requirements.md
```

### Source Code (repository root)

```text
apps/
├── api/                      # NestJS
│   └── src/app/
│       ├── auth/             # login controller/service, jwt guard wiring
│       ├── tasks/            # controller/service/DTOs
│       ├── audit/            # controller/service
│       ├── entities/         # TypeORM entities
│       └── seed/             # idempotent seed script
├── api-e2e/                  # Jest + supertest integration & security suites
├── dashboard/                # Angular
│   └── src/app/
│       ├── core/             # auth store, interceptor, guards, theme
│       ├── login/
│       └── board/            # columns, task card/dialog, filters, chart, audit view
└── dashboard-e2e/            # Playwright

libs/
├── data/                     # interfaces, DTO types, enums (shared both ways)
└── auth/                     # permission catalog, rbac helpers, decorators, guards
```

**Structure Decision**: The two NX apps plus `data`/`auth` libs mirror the
assessment's required layout exactly; API-side Nest code that is reusable
(guards/decorators/rbac rules) lives in `libs/auth` so the API app stays thin.

## Complexity Tracking

No constitution violations to justify. Notable simplifications (documented in
README): single role per user, code-defined permission catalog seeded to DB,
no refresh tokens (future considerations cover the production path).
