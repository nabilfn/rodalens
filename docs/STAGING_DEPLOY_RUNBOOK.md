# Staging deployment runbook (owner)

Two options — A (agent completes after login) or B (fully manual).

## Option A — authorize the agent's waiting login
1. Open https://vercel.com/oauth/device?user_code=NLJN-BSPM (code `NLJN-BSPM`) — or rerun `npx vercel login` yourself.
2. Tell the agent "login done". The agent then runs:
   - `npx vercel link --project rodalens --yes`
   - `npx vercel env add NEXT_PUBLIC_SUPABASE_URL preview` (paste staging URL)
   - `npx vercel env add NEXT_PUBLIC_SUPABASE_ANON_KEY preview`
   - `npx vercel env add APP_URL preview` (set to the preview URL after first deploy, then redeploy)
   - `npx vercel env add AI_PROVIDER preview` (`ilmu`)
   - `npx vercel env add AI_API_KEY preview` (server-only)
   - `npx vercel env add AI_MODEL preview` (`ilmu-vision-v1.3`)
   - `npx vercel deploy` (from `develop`)
   - Add `<preview-url>/auth/callback` in Supabase Auth → URL Configuration → Redirect URLs
   - Rerun e2e: `E2E_BASE_URL=<preview-url> npx playwright test`

## Option B — Vercel dashboard
1. Import the `nabilfn/rodalens` repo, **use the `develop` branch**.
2. Framework: Next.js (auto). Region: Singapore (sin1).
3. Environment variables (Preview env): the six above.
4. Deploy → note the URL → add `<url>/auth/callback` to Supabase redirect URLs → set `APP_URL` to it → redeploy.

## Post-deploy gates (agent runs once URL exists)
- Health: `GET /api/v1/health` → 200
- Auth round-trip + confirmation redirect
- Full Playwright suite against the URL
- ILMU extraction + Ask smoke on deployed env
- CSRF (evil origin → 403), rate limit (429), RLS/storage isolation
- PWA: `/manifest.json` 200, `/sw.js` served, no private caching
