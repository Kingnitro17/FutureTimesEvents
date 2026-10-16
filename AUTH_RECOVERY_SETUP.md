# Web account recovery

Production receiver: https://www.futuretimesevents.com/reset-password
Request form: https://www.futuretimesevents.com/forgot-password

The Flutter app is unchanged. It currently requests recovery with the app scheme
futuretimesevents://reset-password/. To route both app and website requests to the
web, deploy these web routes, then paste `supabase/email-templates/recovery.html`
into Supabase Authentication → Email Templates → Reset Password for the shared
Future Times Events project (ecbbmcqwluivbzlaqdsd).

The template deliberately uses TokenHash and the fixed production website URL,
rather than ConfirmationURL or RedirectTo. This lets an email opened on another
browser/device establish a recovery session without depending on the app's PKCE
verifier. No Flutter release or database migration is required.

In Authentication → URL Configuration, set Site URL to
https://www.futuretimesevents.com and allow https://www.futuretimesevents.com/reset-password
and https://www.futuretimesevents.com/auth/callback. For development, separately
allow http://localhost:3000/reset-password and /auth/callback. The production
template always opens the production website, even for local requests.

Status: template prepared locally; remote email configuration has NOT been changed.
Deploy the web receiver before changing the template. The connected tools do not
expose Auth email-template configuration.

Acceptance: request reset from the unchanged Flutter app and from the website;
open each email on another browser; confirm a new password; sign in to both clients.
Verify expired/reused links show a retry state. The web also accepts standard PKCE
code links and legacy recovery fragments for existing links. Credentials are removed
from the visible address bar immediately; the reset route uses no-referrer metadata.
Do not paste recovery tokens into logs or support messages. Existing signed-in users
can change their password through /reset-password; Supabase remains authoritative
for any reauthentication requirement.

No emails were sent and no real user's password was changed during development.
