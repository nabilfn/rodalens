# Deployment guide

## Prerequisites

- GitHub repository with `main` (release) and `develop` (integration).
- Vercel account; Supabase project (separate dev/staging and production projects).
- AI provider account (optional at launch; manual entry works without it).

## 1. Supabase setup (per environment)

1. Create project; note URL + anon key (publishable key naming acceptable).
2. Auth → providers: enable email/password.
3. Auth → URL configuration: set Site URL to the app origin and add redirect `<APP_URL>/auth/callback`.
4. Decide email confirmation: ON for production; OFF acceptable for disposable dev.
5. Apply migrations in order (lead runs after review + backup for production):
   - `supabase db push` via linked CLI, **or** run `supabase/migrations/0001_init.sql` in the SQL editor.
6. Verify `documents` private bucket exists (created by the migration; do not make it public).
7. Import curated `maintenance_rules` / `price_references` rows via an authorised server/admin process only — never client writes.

## 2. Environment variables (Vercel + local `.env.local`)

| Variable | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | public | per environment |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | anon/publishable only |
| `APP_URL` | server | used for auth redirects |
| `AI_PROVIDER` / `AI_API_KEY` / `AI_MODEL` | server only | unset = analysis disabled honestly |
| `SUPABASE_SERVICE_ROLE_KEY` | — | do not set unless a reviewed privileged process requires it |

Never commit `.env*` except `.env.example`. Preview deployments must not receive production secrets.

## 3. Deploy — staging (current state)

`develop` branch is pushed and ready (`git push origin develop` completed 2026-12-07). The agent environment lacks Vercel credentials, so the owner performs:

1. `npx vercel login` (or provide a Vercel token via `VERCEL_TOKEN` env for CLI automation).
2. Link the project: `npx vercel link --project rodalens` (repo root).
3. Add environment variables to the **preview/staging environment** (not production):
   - `NEXT_PUBLIC_SUPABASE_URL` = staging project URL (same as `.env.local`)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = staging publishable key
   - `APP_URL` = the preview deployment URL (set after first deploy; auth redirect depends on it)
   - `AI_PROVIDER=ilmu`, `AI_API_KEY` (ILMU key, server-only), `AI_MODEL=ilmu-vision-v1.3`
4. Deploy: `npx vercel deploy` (preview) from `develop`.
5. In Supabase auth settings add the preview URL as redirect: `<PREVIEW_URL>/auth/callback`.
6. Run the Post-deploy checklist below against the preview URL.

Production (`main`) deployment and production secrets remain owner-only actions.

## 4. Post-deploy checklist

- [ ] Landing loads; signup/login round-trip works (incl. email confirmation redirect if enabled).
- [ ] `docs/TEST_EVIDENCE.md` two-owner isolation checklist passes on this deployment.
- [ ] `GET /api/v1/health` returns ok.
- [ ] Storage upload to `documents` bucket succeeds and is private.
- [ ] AI analysis status on /app/verify matches reality (configured or not).
- [ ] No secret values in client bundle (search build output for key names only).

## 5. Migrations discipline

- One reviewable migration per change; reversible via safe follow-up migrations.
- Production migrations applied once by the owner after backup; never reset shared DBs.
- Record applied migration IDs in `docs/IMPLEMENTATION_STATUS.md`.
