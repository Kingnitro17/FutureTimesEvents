# Website / Flutter app alignment

Reference app: `C:/Users/Nigel/repos/FTE`. Only the Next.js website was changed.

## Delivered

- Mobile-first home with the Flutter app's crest, hero artwork, brand gradients, city discovery, event search and equipment hire entry points.
- Shared desktop and mobile navigation, working footer destinations, keyboard focus treatment, reduced-motion support, and an accessible mobile menu.
- Matching login/signup branding, browser/app icons, and social preview artwork.
- `/equipment-hire`: searchable and category-filtered live `ft_services` catalogue, with real prices and deposits.
- `/equipment-hire/[id]`: signed-in availability checks and booking requests for events owned by the user. Times are explicitly CAT (UTC+2).
- `/equipment-hire/bookings`: account-scoped booking history, actual backend statuses, and cancellation of unpaid requests through the app's existing RPC.
- Event save buttons now use the same `saved_events` table as Flutter; successful persistence is required before showing success.
- Fixed pre-existing React effect lint errors in profile/settings without suppressing rules.

## Shared data contract

The site uses the browser's authenticated Supabase client and the existing app RPCs: `check_service_availability`, `request_service_booking`, and `cancel_service_booking`. No service-role key is used for these features. Existing database authorization and ownership checks remain responsible for access enforcement. No migrations were created or run.

Equipment requests start in `pending_payment`. They do **not** reserve stock or confirm a booking. Payment and approval continue in the Flutter app; the website explains this before submission and in booking history. Prices and final deposit amounts are calculated by the existing RPC. The UI does not invent duration-based pricing that the current app backend does not implement.

Local `.env.local` uses the reference app's public Supabase connection values. It is ignored by the existing `.gitignore`. Deployment must use the same Supabase project for app/web account and catalogue parity. No production deployment was performed.

## Validation

- Production build passed, including strict TypeScript checking and all 31 static pages.
- ESLint passed with zero errors; 20 warnings remain (image optimisation suggestions and existing unused imports/parameters).
- 28 automated tests passed, including invalid dates, quantities, identifiers, malformed availability responses and catalogue prices.
- Live read-only catalogue check: 27 active services, 12 categories; all rows passed the runtime schema.
- Anonymous availability RPC access was rejected (`42501`), matching the sign-in requirement.
- HTTP checks returned 200 for home, catalogue, service details, and booking history.
- No real booking, cancellation, payment, or account mutation was submitted during verification.
- The in-app browser repeatedly failed to attach. Final mobile/desktop visual acceptance and signed-in end-to-end booking/payment testing remain necessary before release.

## Asset provenance

`public/assets/app-logo.webp`, `app/icon.png`, `app/apple-icon.png`, and `app/favicon.ico` derive from the reference app's `assets/images/androidlogo_clean.png`.

`public/assets/app-hero.webp` and `app/opengraph-image.png` derive from `assets/images/hero.png`. Original Flutter files were not modified.

## Homepage discovery refinement — 16 October 2026

The homepage now places live event discovery immediately after a compact headline and search controls. The mobile header is 56px tall, with the app crest, a single-line wordmark and a shared city selector. A manually scrollable featured-events carousel, date/category/search filters, nearby events, and an editorial brand feature replace the oversized introductory layout. The five-item mobile navigation and equipment-hire entry points remain available.

Trending uses real attendance counts. When upcoming events have no attendance signal, the section honestly displays “More to discover” instead of implying popularity. All cards use existing Supabase events; no invented listings or counts were added.

Browser attachment now works. Responsive DOM checks at 320px, 390px and 1440px found no horizontal overflow. City selection and the date-filter empty/reset states were verified against live public events. Four discovery regression tests cover filtering, Zimbabwe date boundaries and link parameter preservation (32 tests total). The Flutter app remains untouched. Signed-in booking/payment acceptance is still outside this homepage refinement.
Final refinement validation: production build passed (31 static pages), strict TypeScript passed, and targeted ESLint passed without warnings. Production preview returned HTTP 200. Category filtering, instant search and mobile carousel movement were also verified in the browser.

## Events and hire consistency pass — 16 October 2026

- Events now reuse the homepage DiscoveryCard, with compact date, city, category, price and sort controls; URL parameters remain shareable and browser navigation restores filters.
- Corrected the missing-price parameter being interpreted as zero. Upcoming results now include paid events by default. Location requests are explicit through Use my location, and nearest sorting remains available after permission.
- Event details use shorter artwork, an editorial heading and immediately visible date/venue information. Ticket claim logic and the persistent mobile ticket action remain intact. External event artwork now renders without a Next image-host error.
- Equipment catalogue, details and booking headings use shared collection styling. Category selection is compact on mobile. Missing service photos use category-specific icons rather than unrelated artwork. Booking and payment behavior is unchanged.
- No Flutter files, database schema, migrations, or authentication rules were changed.
- Browser checks covered the real event listing/detail and hire catalogue/detail, category filtering and 320/390px overflow. Existing tests: 32 passing. Full ticket submission is not verified locally: the server service-role credential is not configured; public attendee-list requests also require that credential.
Final validation: production build and strict TypeScript passed; targeted ESLint passed with zero warnings after cleanup. Production search and clear-filter behavior verified against live events; the 320px event listing has no horizontal document overflow. Final production preview is running locally on port 3000.

## Account and map refinement — October 16

Web-only account styling now covers login, signup, ticket wallet, settings,
profile, notifications, organiser dashboard, admin review and check-in. Shared
account navigation keeps the main destinations together and only exposes staff
links for the existing roles. Role checks and ticket/QR verification remain in place.

- Added /forgot-password and /reset-password with shared Supabase Auth recovery,
  confirmation, expired-link handling, safe internal redirects and an exact
  production-domain email template. See AUTH_RECOVERY_SETUP.md for the remaining
  live email-template configuration after deployment.
- Added event likes using the existing event_likes table. Bookmarks continue to use
  saved_events. /saved offers Saved and Liked collections for the shared account.
- Notifications wait for database confirmation before changing read status and
  show failures instead of reporting an empty successful inbox.
- Settings now offers real profile updates, password reset, inbox access and a
  browser theme preference. Removed nonfunctional email/SMS switches and delete
  account button. Dashboard CSV export now downloads the loaded daily analytics;
  removed Edit/Clone buttons that had no implemented action.
- Map uses the app's OpenStreetMap tiles and category photo pins, with event/date/
  price/search filters, selected-event details, explicit optional geolocation and
  driving/walking/cycling/transit directions. Event details also uses an OSM embed.
  Directions open Google Maps; this does not reproduce Flutter's in-app OSRM route
  preview or native maps-app picker.
- Verified live table schemas and ownership RLS read-only. No migrations executed,
  no Flutter files changed, no reset emails sent and no user passwords changed.

Validation: production build and 34 automated tests passed before final polish;
final results are recorded in the delivery message. Mobile browser checks covered
login, recovery, invalid links and map selection/filter/direction links. Signed-in
wallet/staff mutations require a real authorised account and configured server key
for end-to-end testing; no authentication bypass or fabricated account was used.


## Web companion features — 27 October 2026

The homepage displays the six supplied service assets. Event hearts use event_likes; the new /community page lists the signed-in user’s likes and follows from user_follows. Saved events remain separate. Organiser follows use the deployed two-column follower_id/following_id conflict key.

The web scanner calls scan_web_ticket through the server’s authenticated session and does not need a service-role key. It accepts hashed web QR credentials and exact stored legacy app QR payloads without a replacement hash; it rejects reference-only codes, inactive profiles, unrelated staff, duplicate admission, closed events and invalid ticket status. It locks the ticket before check-in and records scans. Reissued credentials supersede the stored legacy QR. The existing mobile validation RPC is unchanged.

Event menu orders call the new authenticated place_web_venue_order RPC. It locks stock, prices against menu_items, and uses the client-generated request UUID for idempotency. Orders are pending; the web UI does not collect payment or mark an order paid. Existing app order functions are unchanged.

Map pins use the app’s OpenStreetMap tiles; driving previews use the same OSRM service with a 10-second timeout. Live navigation opens Google Maps, Apple Maps or Waze. Route previews need the user to permit location access. Tap & Go uses its official website handoff and a copyable destination: the app reference still marks its custom ride URI as provisional, so web does not claim a confirmed booking or invent a fare.

The four generated Supabase migrations are mirrored in supabase/migrations. Database verification used temporary fixtures inside transactions and rolled them back. Flutter source/config/assets were not edited.
