# Feature Specification: Secure Task Management with Org-Scoped RBAC

**Feature Branch**: `001-secure-task-rbac`

**Created**: 2026-07-15

**Status**: Approved

**Input**: User description: "Secure task management system with JWT auth and org-scoped RBAC in an NX monorepo"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sign in and work with my tasks (Priority: P1)

A team member signs in with email and password, lands on a dashboard showing
every task they are allowed to see, and can create, edit, complete, and delete
tasks within the limits of their role.

**Why this priority**: Authentication plus basic task CRUD is the smallest
slice that delivers value; every other story builds on it.

**Independent Test**: Log in as a seeded user, create a task, edit it, mark it
done, delete it. Log out, confirm the dashboard is unreachable.

**Acceptance Scenarios**:

1. **Given** a registered user, **When** they submit correct credentials,
   **Then** they receive a session and land on the dashboard.
2. **Given** an unauthenticated visitor, **When** they request the dashboard or
   any task data, **Then** access is refused and they are sent to the login page.
3. **Given** a signed-in user with edit rights, **When** they create a task with
   a title, description, category, and status, **Then** the task appears in
   their list immediately and persists across reloads.
4. **Given** wrong credentials, **When** login is attempted, **Then** a generic
   failure message appears revealing nothing about which field was wrong.

---

### User Story 2 - Role-limited access (Priority: P1)

An organization has Owners, Admins, and Viewers. Owners control everything in
their organization and its sub-organizations; Admins manage tasks but not the
organization itself; Viewers can only read.

**Why this priority**: RBAC is the core evaluation target of the assessment;
without it the product is not "secure task management".

**Independent Test**: Log in as each seeded role and verify the allowed and
forbidden operations match the role matrix, both in the UI and via direct API
calls.

**Acceptance Scenarios**:

1. **Given** a Viewer, **When** they attempt to create, edit, or delete any
   task (UI or direct API call), **Then** the operation is refused and logged.
2. **Given** an Admin, **When** they edit a task belonging to their
   organization, **Then** the change succeeds.
3. **Given** an Owner of a parent organization, **When** they list tasks,
   **Then** tasks of child organizations are included.
4. **Given** an Admin of a child organization, **When** they request tasks of
   the parent organization, **Then** those tasks are absent from the results
   and direct access attempts are refused.

---

### User Story 3 - Organize and track work (Priority: P2)

Users sort, filter, and categorize tasks (e.g., Work, Personal), drag tasks
between status columns, and see a summary of completion progress.

**Why this priority**: Day-to-day usability on top of the secure core.

**Acceptance Scenarios**:

1. **Given** a list of tasks, **When** a user filters by category or status,
   **Then** only matching tasks remain visible.
2. **Given** a task in "Todo", **When** a user drags it to "Done",
   **Then** its status is updated and survives a reload.
3. **Given** tasks in several states, **When** the user opens the dashboard,
   **Then** a completion visualization reflects the current counts.

---

### User Story 4 - Accountability trail (Priority: P2)

Owners and Admins review an audit log of who did what, when, to which resource,
including denied attempts. Viewers cannot see the log.

**Why this priority**: Required by the assessment; also the natural way to
demonstrate that RBAC denials actually happen.

**Acceptance Scenarios**:

1. **Given** completed task operations, **When** an Owner opens the audit log,
   **Then** each entry shows actor, action, resource, outcome, and timestamp.
2. **Given** a Viewer, **When** they request the audit log, **Then** access is
   refused (and that refusal is itself logged).

---

### Edge Cases

- Expired or tampered session tokens are rejected on every endpoint.
- A user whose role permits reading but not writing sees read-only UI, but the
  server still rejects forged write requests independently.
- A task id from another organization returns "not found" rather than
  confirming the resource exists (no information leak on IDs).
- Deleting an already-deleted task fails gracefully.
- Login attempts are rate-limited to slow brute-force attacks.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Users MUST authenticate with email and password to obtain a
  signed, expiring session token; no mock or bypass authentication paths exist.
- **FR-002**: Every API endpoint MUST verify the session token; unauthenticated
  requests are rejected.
- **FR-003**: The system MUST model users, organizations in a two-level
  hierarchy (parent → children), roles (Owner, Admin, Viewer), permissions,
  and tasks.
- **FR-004**: Role capabilities MUST be inherited: Owner ⊇ Admin ⊇ Viewer.
- **FR-005**: Task visibility MUST be scoped: users see tasks of their own
  organization; users in a parent organization also see child-organization
  tasks; never the reverse, and never sibling organizations.
- **FR-006**: Create/edit/delete of tasks MUST require the corresponding
  permission (Viewer: read only; Admin/Owner: full task CRUD in scope).
- **FR-007**: Every task mutation and every denied access attempt MUST be
  recorded in an audit log with actor, action, resource, outcome, timestamp.
- **FR-008**: The audit log MUST be readable only by Owners and Admins.
- **FR-009**: Users MUST be able to sort, filter, and categorize tasks and
  change status via drag-and-drop.
- **FR-010**: The dashboard MUST be responsive from mobile to desktop widths.
- **FR-011**: Passwords MUST be stored only as strong one-way hashes.
- **FR-012**: Authorization MUST be enforced server-side on every request;
  client-side checks are presentation only.

### Key Entities

- **User**: identity (email), credential hash, membership in one organization,
  one role.
- **Organization**: named group; may have one parent (two levels max).
- **Role**: Owner, Admin, or Viewer; carries an ordered privilege level.
- **Permission**: a named capability (e.g., read/create/update/delete task,
  read audit log) granted to roles.
- **Task**: title, description, status (todo/in-progress/done), category,
  display order, creator, owning organization, timestamps.
- **Audit entry**: actor, action, resource type/id, outcome (allowed/denied),
  timestamp.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A reviewer can clone, install, seed, and run both apps with at
  most three commands and no external services.
- **SC-002**: 100% of write attempts by unauthorized roles are rejected in the
  security test suite (zero false-allows).
- **SC-003**: 100% of cross-organization access attempts in the security suite
  are rejected with no existence leak.
- **SC-004**: Seeded users for every role/org combination allow every RBAC rule
  to be demonstrated by logging in and clicking, without data setup.
- **SC-005**: Automated end-to-end journeys (login → CRUD → role denial) pass
  headlessly on a fresh checkout.

## Assumptions

- Single-role-per-user is sufficient for the assessment's role model.
- Users belong to exactly one organization; "parent org user sees child org
  tasks" covers the required hierarchy semantics.
- Task "ownership" for access purposes is organizational: within an org, Admins
  and Owners manage all tasks regardless of creator; creators do not get extra
  rights beyond their role (kept simple and documented).
- Registration/user management UI is out of scope; users are provisioned by a
  seed script (login only, as the assessment centers on RBAC not onboarding).
- Audit log persistence in the database satisfies "console or file" by
  exceeding it; a console transport mirrors entries during development.
- English-only UI; no i18n requirement.
