# WAFI verification report — 2026-12-27

## Scope and method
Read-only review of the connected Supabase production project, static review of deployed Edge Function source, review of the repository CI result, and a check of the known Vercel URLs through the available browser/web access. No production database rows, schema, policies, credentials, or sessions were modified during this verification.

Relevant guidance applied:
- Anthropic `webapp-testing`: end-to-end browser testing approach; full Playwright run is blocked because the actual frontend source/runtime is not available in this workspace.
- Supabase Agent Skills: RLS, privileged-function ACL, auth/session review, and verify-after-change.
- Vercel Agent Skills: preview-first deployment and production release gates.
- Trail of Bits secure workflow: security properties and manual access-control review. Smart-contract-only scanners are not applicable to this JavaScript/TypeScript + Supabase app.
- Founder Skill: product/launch gate thinking; the complete competitor/consumer/pricing sequence is not a software test and was not run here.
- Awesome Claude Skills is a catalogue, not a single test procedure; relevant webapp/security entries were selected rather than bulk-loading unrelated skills.

## Supabase evidence
- All 17/17 public tables have RLS enabled.
- The five public-schema SECURITY DEFINER functions checked are not executable by `anon` or `authenticated`; `service_role` can execute them.
- Deployed Edge Functions are ACTIVE:
  - `wafi-api` v16 — `verify_jwt=true`
  - `wafi-wallet-api` v2 — `verify_jwt=false`, but the endpoint is designed for public wallet lookup using a high-entropy card token; token is hashed before lookup and only assigned active-card data is returned.
  - `wafi-control-api` v10 — `verify_jwt=false`, but login validates a 12-digit PIN, uses server-side lockout, creates a hashed session, and checks platform-admin membership for protected actions.
  - `wafi-card-factory` v6 — `verify_jwt=false`, but login uses a server-side access code, per-IP attempt limits, and hashed expiring sessions for subsequent actions.
- Referential-integrity checks returned zero orphaned cards, customer links, loyalty accounts, or stamp events.
- Aggregate data snapshot: 6 merchants, 1 customer, 201 cards (200 unused, 1 assigned, 0 blocked), 1 loyalty account, 2 stamp events.
- Function edge logs over the last 24 hours showed 262 responses with status 200, 11 with 400, 5 with 401, and 6 with 404; the queried logs contained no 5xx responses. These are transport status counts, not proof that every UI action succeeded.
- Security advisor: leaked-password protection is disabled. Enable it in Supabase Auth security settings when available.
- Performance advisor: 21 unused-index notices. Do not drop these without query-plan and workload review.

## GitHub CI evidence
The existing GitHub Actions run `52123254220` passed syntax checks for the three checked JavaScript files and the Google OAuth test. This tests the repository prototype and auth test, not every production frontend journey.

## Frontend and deployment limitations
- The current repository snapshot still does not contain the production Wallet, Merchant Portal, and Control Center source as a coherent release. Its legacy frontend uses a different Supabase URL/schema.
- The five known Vercel URLs could not be inspected by the available web browser access. The Vercel management API previously returned 403 for deployment inspection. This does not prove the sites are down; it means their UI and deployment state were not verified here.
- No Playwright browser journey was run because the correct production frontend source and authenticated preview environment are unavailable.
- No Vercel deployment or production promotion was performed.

## Release decision
**Not production-ready for a frontend release from this repository snapshot.** Do not merge/deploy the legacy `web/` frontend over the live WAFI applications. Recover the correct production source, verify its Vercel project/environment, then run authenticated preview tests for Google login, merchant ownership, customer wallet QR, stamps, reward redemption, admin login/authorization, merchant suspension/closure, and card-factory batch creation before production promotion.
