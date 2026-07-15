# Secure Task Manager Constitution

## Core Principles

### I. Security First
Every endpoint is authenticated; every mutation is authorized. Access control
decisions live in one place (the shared auth lib) and are enforced server-side —
the UI only mirrors permissions, it never defines them. Passwords are hashed,
JWT secrets come from the environment, and nothing sensitive is ever committed.

### II. Deny by Default
A request without a valid token, a role without an explicit permission, or a
resource outside the caller's organization scope is rejected. New endpoints must
opt in to visibility, never opt out of protection.

### III. Test What Matters
RBAC rules, auth flows, and org scoping get direct test coverage — unit tests for
the permission logic, integration tests against real HTTP endpoints, and a
security suite that actively attempts privilege escalation, cross-org access,
and token tampering. E2E tests cover the critical user journeys.

### IV. Modular Monorepo
Shared contracts (interfaces, DTOs) live in `libs/data`; reusable RBAC logic and
decorators live in `libs/auth`. Apps depend on libs, never on each other. No
type is declared twice.

### V. Auditability
Every task mutation and every denied access attempt is recorded with actor,
action, resource, and outcome. The audit trail is queryable by privileged roles
only.

### VI. Honest Documentation
The README documents what was built, what was skipped, and why. Tradeoffs are
stated, not hidden.

## Constraints

- Stack is fixed by the assessment: NX monorepo, NestJS + TypeORM backend,
  Angular + Tailwind frontend, JWT auth, Jest for unit/integration tests.
- SQLite for local dev (zero-setup review); schema stays portable to Postgres.
- Time-boxed (~8h equivalent): prefer correct and clear over exhaustive.

## Development Workflow

- Spec → plan → tasks → implement (Spec Kit).
- Small, purposeful commits with imperative messages.
- Any deviation from the spec gets recorded in the README tradeoffs section.

**Version**: 1.0.0 | **Ratified**: 2026-07-15
