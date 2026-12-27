# WAFI frontend rebuild — 2026-12-27

## Delivered on branch
- Replaced the legacy browser UI in `web/app.js`, `web/style.css`, and the Wallet, Merchant, and Control HTML entry points.
- Added `web/config.js` with the production Supabase project URL and a public publishable key only.
- Wallet uses the authenticated `wafi-api` wallet action and renders the short-lived customer QR token.
- Merchant uses `list_my_merchants`, profile updates, QR/card lookup, card enrollment, stamp addition, and reward redemption through the existing `wafi-api`.
- Control Center uses the existing PIN/session flow, overview, merchant status, card batch creation, and batch-card listing through `wafi-control-api`.
- Existing Vercel static output directory `web` and host redirects are retained.

## Backend compatibility
- Supabase project: `zcboislgiahvgohgvkvm`.
- `wafi-api` v17 ACTIVE; `verify_jwt=true`.
- `wafi-control-api` v11 ACTIVE; custom PIN/session authentication remains in the function.
- Added the three exact Vercel Preview origins to the CORS allowlists for these two functions.
- No database schema, policies, merchant records, cards, customers, loyalty accounts, or stamp events were modified.
- Post-change aggregate check: 6 merchants, 201 cards, 1 customer, 1 loyalty account, 2 stamp events.

## Automated verification
- GitHub Actions syntax and Google OAuth helper tests passed for the frontend PR.
- Added `tests/wafi-ui.test.js` to assert project binding, public-key-only config, supported API actions, route entry points, and absence of the legacy Supabase project/schema.
- Vercel created three Preview deployments for the PR commit. Browser-based visual and authenticated end-to-end testing is still pending because the Preview sites are protected/inaccessible to the available inspection session.

## Release status
Preview only. Do not promote to production until the owner has checked the Preview routes and verified email/Google sign-in, wallet QR, merchant lookup/enrollment/stamp/redeem, and admin PIN/merchant controls. The production domains have not been switched by this branch.
