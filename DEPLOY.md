# Deploying a live demo

The app runs locally with zero setup (see the README). This is the optional
path to a hosted demo: **Supabase** for Postgres, **Render** for the API, and
**Vercel** for the dashboard. Everything below is free-tier.

> One important note: use a **new, dedicated Supabase project** for this. Do not
> point it at an existing production database — the API runs with
> `synchronize: true` and will create its own tables.

## 1. Database — Supabase

1. Create a new project at https://supabase.com/dashboard.
2. Project Settings → Database → Connection string → **Connection pooling**
   (Transaction mode). Copy the URI; it looks like
   `postgresql://postgres.<ref>:<password>@aws-0-<region>.pooler.supabase.com:6543/postgres`.

## 2. API — Render

1. New → Blueprint, point it at this repo. Render reads `render.yaml`.
2. Set the two secret env vars it asks for:
   - `DATABASE_URL` — the Supabase pooler URI from step 1.
   - `CORS_ORIGIN` — leave blank for now; fill in after step 3.
3. Add `SEED_ON_BOOT=true` for the first deploy so the demo data is created,
   then remove it and redeploy so it doesn't run every boot.
4. Note the service URL, e.g. `https://taskhive-api.onrender.com`.

## 3. Dashboard — Vercel

1. In `vercel.json`, replace `REPLACE-WITH-API-HOST` with the Render host
   (e.g. `taskhive-api.onrender.com`). This proxies `/api/*` to the backend so
   the browser only ever talks to its own origin.
2. Import the repo at https://vercel.com/new. The build settings come from
   `vercel.json`; no framework preset needed.
3. Deploy, then copy the production URL and set it as `CORS_ORIGIN` on the
   Render service. Redeploy the API.

## 4. Verify

Open the Vercel URL, sign in with a demo account (`owner@orbit.test` /
`Demo123!`), and confirm the board loads. Signing in as an HQ account and then a
Labs account demonstrates organization scoping live.

---

Alternative: the API also runs on any Node host (Railway, Fly, a container) with
`node dist/apps/api/main.js` and the same env vars. Vercel serverless functions
can host NestJS too, but a long-lived Node service keeps the TypeORM connection
pool simple, which is why Render is the recommended path here.
