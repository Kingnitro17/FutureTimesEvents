# Future Times Events — Production Parity Audit

Audit date: 8 December 2026

## Current parity

| Capability | Website state | Decision |
| --- | --- | --- |
| Event lifecycle and Zimbabwe-local dates | Server-authoritative filtering and validation already present | Preserve; covered by existing tests |
| Future AI | Authenticated Supabase Edge Function client with bounded Zod response and real event/service references | Preserve backend; refine only contextual visual styling |
| Maps and directions | Leaflet map, image-centred round markers, approximate-location safeguards and provider-aware directions | Preserve; no rewrite required |
| Future Together / social discovery | Community routes and companion hooks are present; account-scoped queries are already covered by the existing test suite | Preserve while avoiding duplicate APIs |
| Notifications | Notifications route, hook and push subscription lifecycle are present | Preserve; no duplicate realtime subscription introduced |
| Equipment hire | Independent hire routes and server validation are present | Preserve; no fabricated inventory added |
| Android/PWA distribution | Dynamic verified GitHub release service, fallback snapshot, QR and iPhone flow are present | Preserve and keep server-authoritative |
| Authentication and ticket security | Supabase SSR/browser split, hashed QR credentials and server scan flow are present | Preserve; no client-side authority added |

## Implemented in this phase

- Added a centralized Aurora refinement token layer in `app/globals.css`.
- Added Future Intelligence and contextual Glacier Cyan treatment to the Future AI surface only.
- Kept the existing navigation, typography, layouts, light theme, routes and backend contracts intact.

## Deliberately unchanged

- Flutter source repository and signing configuration.
- Supabase schema and migrations.
- Paynow, ticketing, check-in and role authorization flows.
- Existing map icon geometry and directions behavior, which already match the requested simple round event-image presentation.
- Administration screens, which should remain operational and restrained rather than receiving entertainment gradients.

## Validation baseline

The repository's existing validation suite covers lifecycle, Future AI authorization/quota behavior, maps and directions, social/account scoping, ticket security, notifications and commerce. Run `npm run type-check`, `npm run lint`, `npm test`, and `npm run build` before release. No production database migration or deployment is part of this phase.
