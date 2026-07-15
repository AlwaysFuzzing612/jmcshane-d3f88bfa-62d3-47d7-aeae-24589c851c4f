# Tasks: Secure Task Management with Org-Scoped RBAC

**Input**: Design documents from `/specs/001-secure-task-rbac/`
**Prerequisites**: plan.md (required), spec.md

## Phase 1: Workspace

- [x] T001 Create NX workspace; add NestJS app `apps/api`, Angular app
      `apps/dashboard` (Tailwind), libs `libs/data` and `libs/auth`
- [x] T002 Wire `.env` handling (JWT secret/expiry, DB path, port),
      `.env.example`, gitignore; dashboard dev-server proxy to the API

## Phase 2: Contracts & RBAC engine

- [x] T003 [P] `libs/data`: enums (RoleName, TaskStatus, TaskCategory,
      AuditOutcome), interfaces (User, Organization, Task, AuditEntry),
      DTO shapes (LoginRequest/Response, CreateTask, UpdateTask, filters)
- [x] T004 [P] `libs/auth`: permission catalog + role levels,
      `roleHasPermission`, `permissionsForRole`, org-scope helper; unit tests
      for the full truth table
- [x] T005 `libs/auth`: Nest bindings — `@Public()`, `@RequirePermissions()`,
      `JwtAuthGuard`, `PermissionsGuard`

## Phase 3: API

- [x] T006 TypeORM entities (User, Organization, Role, Permission, Task,
      AuditLog) + SQLite config; in-memory config for tests
- [x] T007 Auth module: login (bcrypt verify, JWT issue, throttled),
      `/auth/me`; global guard wiring
- [x] T008 Tasks module: org-scoped list with filters; create/update/delete
      with permission + scope checks; 404 on out-of-scope ids
- [x] T009 Audit module: service (DB + console mirror), guard-level denial
      logging, `GET /audit-log` (Owner/Admin)
- [x] T010 Seed script: 2 orgs (parent+child), users for every role×org,
      sample tasks; idempotent
- [x] T011 Hardening: helmet, CORS allowlist, global validation pipe
      (whitelist + forbidNonWhitelisted), consistent error shapes

## Phase 4: API tests

- [x] T012 [P] Integration suite: auth + every endpoint per role (supertest)
- [x] T013 [P] Security suite: token tampering/expiry/absence, privilege
      escalation attempts, cross-org IDOR probes, over-posting, rate limit

## Phase 5: Dashboard

- [x] T014 Core: AuthStore (login/logout/me, token persistence), HTTP
      interceptor, route guard, theme service (dark/light persisted)
- [x] T015 Login page (reactive form, error state, redirect)
- [x] T016 TasksStore: load/create/update/delete, filters/sort, optimistic
      drag-drop with rollback
- [x] T017 Board UI: three status columns (CDK drag-drop), task cards,
      create/edit dialog, category chips, filter/sort controls, responsive
- [x] T018 Permission-aware UI (`*appHasPermission`), audit-log view for
      Owner/Admin
- [x] T019 Completion bar chart (SVG), keyboard shortcuts (n, /, t)

## Phase 6: Dashboard tests & E2E

- [x] T020 [P] Store + component tests (Jest)
- [x] T021 [P] Playwright journeys: login/logout, owner CRUD + drag-drop,
      viewer read-only + denial, audit gating

## Phase 7: Docs & polish

- [x] T022 README per assessment checklist (setup, .env, architecture, ERD,
      access control, API samples, future considerations, tradeoffs)
- [x] T023 Walkthrough notes for the demo video; final lint/test pass

## Dependencies

- T001–T002 before everything
- T003–T005 before T006–T011 (API consumes libs)
- T006–T011 before T012–T013
- T014 before T015–T019; T016 before T017
- Seed (T010) before Playwright (T021)
