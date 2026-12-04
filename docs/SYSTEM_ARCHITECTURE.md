# System architecture
## Decisions
One full-stack monolith, feature-based folders, one PostgreSQL database. Next.js App Router server/client components where appropriate, TypeScript strict, Tailwind + customised shadcn/ui, Supabase Auth/Postgres/private Storage, Zod at input/AI boundaries, server-side multimodal provider adapter, Vitest + Playwright, GitHub CI and Vercel. Pin compatible versions after scaffold. Server code is responsible for ownership checks; RLS is defence in depth. No microservices, no public file buckets, no AI calls from browser.

## Routes and ownership
| Route | Owner | Function |
|---|---|---|
| `/`, `/login`, `/signup`, `/app` | Lead | Landing, auth, app overview |
| `/app/garage`, `/app/garage/[vehicleId]` | 3 | Vehicles, history, mileage, reminders |
| `/app/verify`, `/app/verify/[quoteId]` | 2 | Select session, quote extraction, analysis |
| `/app/repair`, `/app/repair/[sessionId]` | 1 | Repair state, accepted snapshots, version history |
| `/app/protect/[sessionId]` | 4 | Invoice upload, matching and reconciliation |

Use route handlers under `/api/v1` for shared HTTP boundaries. Feature service modules enforce rules and call repository helpers; route handlers are thin. Avoid calling internal HTTP APIs from server components when shared server services suffice. Use private caching rules. Server-only imports for AI and elevated database code. No client-supplied owner ID. Contract types generated from DB plus explicit DTOs, validated with Zod; shared money/date helpers. Keep feature imports via exported services/contracts; avoid cycles.

## Data path
Browser → authenticated route handler/server service → ownership check + Zod → Supabase RLS-scoped access → typed response. Upload → server-authorised private path → validation → AI extraction on deliberate action → validate output → editable draft → owner confirmation. Price analysis pulls curated references server-side; deterministic comparison and AI explanation are separate. Invoice reconciliation uses immutable accepted lines and confirmed mappings. Service writeback runs transactionally and idempotently. Fail closed on missing config, invalid or cross-owner input.

## Environments
Local developer database (or isolated dev project); shared staging with synthetic records and dedicated test accounts; production separate credentials, migrations and private storage. No real data in staging unless explicitly authorised and protected. Env placeholders: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or publishable key naming chosen at scaffold), `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `APP_URL`; service role only if justified, server-only, not default. Document exact variable names and redirects. Use preview environments without production secrets; production migration run by lead after backup/review. Rate limit costly AI operations using durable shared storage before public launch. If not configured, disable expensive actions with explanation.

## Observability and release
Log request ID, action, status, latency, error class, token/cost metrics without document content or identifiers unnecessary for debugging. Client user-facing errors plain and recoverable. CI lint/typecheck/unit/build; e2e on isolated staging. Lead confirms migration order, env and smoke paths before release. No promise of production SLA; record residual gaps.
