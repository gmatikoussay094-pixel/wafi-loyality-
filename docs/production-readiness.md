# WAFI production readiness — 2026-12-27

## Scope
This branch audits the repository snapshot and the connected Supabase project. It is not a production release branch.

## Confirmed repository limitation
The repository's current `web/app.js` is a legacy prototype. It connects to a different Supabase project and uses the legacy `shops` / `profiles` schema. The connected WAFI production project uses `merchants`, `customers`, `cards`, and `loyalty_accounts`. The repository README also says the production Wallet source is not integrated here.

Therefore this repository must not be deployed to the production WAFI domains until the actual production front-end source is recovered and reconciled with the live schema.

## Supabase change made
- Function: `wafi-api`
- Previous version: 15
- Deployed version: 16
- Change: removed a duplicate `const cardIds` declaration in the wallet action. The first declaration is retained and reused.
- JWT gateway verification remains enabled (`verify_jwt: true`).
- No database rows, schema, RLS policies, credentials, or user sessions were changed.

## Remaining blockers
1. Vercel API returned 403 Forbidden when reading the team's deployment list. No Vercel website deployment was created.
2. Production UI source for the Wallet, Merchant Portal, and Control Center is not present in this repository in its current form.
3. The legacy prototype's schema and Supabase URL must not be connected to production.
4. Supabase leaked-password protection is currently disabled and should be enabled in the Auth security settings when available on the plan.

## Release gate
Do not merge this branch to `main` or deploy the legacy `web/` directory to production until:
- the correct front-end source for all production apps is located;
- environment variables and Supabase project references are verified without exposing secrets;
- login, merchant ownership, wallet QR, stamp, reward redemption, and admin authorization tests pass;
- a Vercel Preview is built and manually checked before any production promotion.
