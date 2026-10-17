# Shared password recovery — web and Flutter

Production receiver: https://www.futuretimesevents.com/reset-password
Request form: https://www.futuretimesevents.com/forgot-password
Shared Supabase project: ecbbmcqwluivbzlaqdsd

## Implemented

- Flutter forgot-password requests now use the HTTPS web receiver. The change is
  limited to its recovery screen, plus focused widget tests.
- Both clients show neutral, enumeration-safe success copy, guard duplicate
  requests and enforce a 60-second UI resend cooldown. Supabase Auth remains
  responsible for authoritative abuse/rate limits and actual email delivery.
- The receiving web page strips credentials from the visible URL and waits for
  the user to click Continue before verifying the one-use link. A scanner fetching
  the email link does not consume it just by loading the page.
- TokenHash recovery works across devices; standard same-browser PKCE and legacy
  recovery fragments remain supported. Failed links never fall back to an unrelated
  signed-in session.
- The verified account ID and verification time (no credential or password) form
  a tab-local 15-minute UI marker. Refresh checks that marker against auth.getUser.
  Password submission checks the authenticated account again to avoid resetting a
  different account after a session change in another tab. Supabase authorizes the
  password update; the UI marker does not grant authentication or permissions.
- Web passwords use 12–128 characters and match Flutter’s existing minimum and
  uppercase/lowercase/number rules. Neither client trims passwords.
- After a successful web update, global sign-out revokes refresh sessions. Existing
  access JWTs may remain valid until their configured expiry. A sign-out failure is
  reported separately and never incorrectly reports that the password update failed.
- Recovery responses use no-referrer, no-store and noindex headers. Passwords and
  link credentials are not logged by the recovery component.

## Required production activation

The updated source has NOT been deployed by this task, and remote Supabase Auth
email configuration has NOT been changed. Public Auth settings and the currently
published reset URL were reachable (HTTP 200) during read-only verification.

1. Deploy the updated web receiver before changing the email template.
2. In Supabase Authentication → URL Configuration, set the Site URL to
   https://www.futuretimesevents.com. Add exact allowed redirects:
   - https://www.futuretimesevents.com/reset-password
   - https://www.futuretimesevents.com/auth/callback
   - http://localhost:3000/reset-password (development only)
   - http://localhost:3000/auth/callback (development only)
   Preserve other valid existing redirects, including old app builds.
3. In Authentication → Email Templates → Reset Password, paste
   `supabase/email-templates/recovery.html` and set the subject to
   `Reset your Future Times password`.
4. Confirm a production SMTP provider and a verified sender mailbox/domain are
   configured. Deliverability and sender credentials were not changed or verified
   through the available connector.
5. Release the Flutter change after the web flow and email template are live.

The template intentionally uses a fixed production URL plus TokenHash, rather than
ConfirmationURL or RedirectTo. Merely changing Flutter's redirect to HTTPS is not
sufficient for PKCE: its verifier lives in the app, outside the web browser. The
TokenHash template is what makes email links work across browsers/devices and also
routes requests from previously released app versions to the website without
requiring their original app-only redirect. It always opens production, including
when requested from localhost; use a separate staging project/template for local
end-to-end email tests.

The connected MCP tools do not expose Auth email-template/SMTP configuration and
no Supabase management access token is configured locally. No SQL migration is
needed or was run. No real reset email was sent or user's password changed.

## Acceptance test after activation

Use a dedicated authorised test account. Request recovery from both web and the
Flutter app. Open each email in another browser/device, click Continue, confirm the
new password, and sign in to both clients. Verify an already-used or expired link
fails, rapid duplicate requests are suppressed, a changed browser account cannot
receive the update, and resend becomes available after its countdown. Confirm
post-reset sign-out behaviour on existing app sessions after refresh-token expiry.

## Verification for this update

Web production build and lint passed. All 46 web tests passed. Four Flutter widget
tests passed using an in-memory PKCE store and mocked HTTP transport (no real
emails): invalid input, HTTPS redirect and resend cooldown, duplicate in-flight
submissions, and safe handling of provider rate limits. Targeted Flutter analysis
of the screen and tests passed. Local request/reset responses returned HTTP 200
with no-referrer, no-store and noindex headers. Real email delivery and password
changes remain acceptance checks after production configuration is applied.
