# Video walkthrough script (~8 minutes)

A suggested running order for the submission video. Speak to decisions, not just
features. Have two terminals and a browser ready, both servers running, and the
database seeded.

## 0. Setup before recording (30s of prep, not on camera)

```bash
npm run seed        # fresh data
npm run api         # terminal 1
npm run dashboard   # terminal 2
```

Open http://localhost:4200 and the repo in your editor.

## 1. Framing (0:00–0:45)

- "This is a secure task manager: NestJS API, Angular dashboard, in an NX
  monorepo. The whole point is role-based access control scoped to an
  organization hierarchy, so I'll spend most of the time on auth and RBAC."
- Show the monorepo tree: `apps/api`, `apps/dashboard`, `libs/data`,
  `libs/auth`. "Contracts live in `data`, the RBAC engine in `auth`, and both
  apps depend on the libs — no duplicated types, one place for the rules."

## 2. The RBAC engine (0:45–2:30) — the core

- Open `libs/auth/src/lib/permissions.ts`. "This catalog is the single source of
  truth. Each permission has a minimum role level. A role holds a permission
  when its level clears the bar — that's how inheritance works: Owner is 3,
  Admin 2, Viewer 1, so Owner automatically gets everything Admin gets."
- Open `libs/auth/src/lib/org-scope.ts`. "Visibility is your own org plus its
  children. Two levels deep, one pass. Children never see up or sideways."
- Open `libs/auth/src/nest/`. "These become a global JWT guard and a permissions
  guard. Every route is protected by default; only login is `@Public()`."

## 3. Auth, end to end (2:30–4:00)

- Open `auth.service.ts`. "Login verifies a bcrypt hash and signs a short-lived
  JWT. For an unknown email I still compare against a placeholder hash so the
  timing doesn't reveal which accounts exist."
- Open `jwt-auth.guard.ts`. "The token only carries a user id. On every request
  I reload the user — role, org, permissions — from the database. So a tampered
  payload is worthless, and a role change takes effect immediately."
- In the browser: sign in as **HQ Owner**. Show the board — tasks from both
  Orbit HQ and Orbit Labs. "HQ is the parent, so the owner sees child-org tasks."

## 4. RBAC in action (4:00–6:00) — the money shot

- Create a task, drag it between columns, edit it. Point out the progress chart
  updating.
- Sign out, sign in as **HQ Viewer**. "Same data, but no New task, no Edit, no
  Delete, no Audit log — the UI mirrors permissions."
- Emphasize: "That's presentation only." Open dev tools or the security test and
  show that a forged POST from a viewer still gets a 403 from the API. The UI is
  never the security boundary.
- Sign in as **Labs Admin**. "Now I only see Orbit Labs tasks — the parent's
  tasks are gone. And if I try to hit an HQ task's id directly, I get a 404,
  identical to a missing id, so I can't even confirm it exists."
- As an Owner, open the **Audit log**. "Every mutation and every denied attempt
  is recorded — you can see the viewer's blocked create right here."

## 5. Tests (6:00–7:15)

- `npm test` — call out the security suite: "token tampering, alg-none, expired
  tokens, privilege escalation, cross-org IDOR, over-posting, SQL-injection-as-
  data. These are written as an attacker — each one must fail to get in."
- `npm run e2e` — "Playwright drives the real thing: login, CRUD, the viewer
  read-only path, and org scoping in the browser."

## 6. Tradeoffs and close (7:15–8:00)

- Be honest about the time-box choices from the README: `synchronize: true`
  instead of migrations, single role per user, token in localStorage,
  no refresh tokens — and name the production path for each.
- "It's SQLite by default so you can clone and run, but it's Postgres-portable —
  one env var points it at Supabase. Thanks for watching."

## Tips

- If you trip the login rate limiter while demoing, wait a minute or restart the
  API — that throttle is the security feature working.
- Keep the editor font large. Narrate the "why," not the syntax.
