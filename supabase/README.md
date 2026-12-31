# CampusLive persistence

Live player positions, chat and fleet resets use the existing short-lived Redis store. Saved rooms, quiz wallets (including purchases and pending recovery), and the stage manifest use Supabase Postgres. Private stage media uses the campus-stage bucket in 3,000,000-byte parts.

## Setup for a fresh installation

1. Run schema.sql on an empty Supabase project. Leave grants restricted to the server.
2. Generate 32 random bytes as lowercase hex. Set the hidden production variable CAMPUS_SUPABASE to the 20-character project reference, a dot, and that random value. Never use the admin password here.
3. In a temporary copy of functions/campus-store/index.ts replace CONFIGURE_SHA256_ON_DEPLOY with the lowercase hex SHA-256 digest of the complete variable without a newline. Deploy as campus-store with gateway JWT verification disabled. The function checks its own server credential. The placeholder rejects all requests.
4. Send an authenticated POST to /functions/v1/campus-store?key=setup with the full variable as the x-campus-token header to create the private bucket. Check that a request without credentials returns 401.
5. Deploy the game server with the variable. Existing Redis data imports on first read, only after Supabase reports a missing key. Keep the old store connected. Never run old deployments as writers once the new one is active.
6. Run node --test tests/supabase.test.mjs for offline checks. Test uploads on an isolated stage before using the live stage.

Do not remove CAMPUS_SUPABASE to work around an outage. That would switch writes back to the older store. A missing legacy Blob balance stays pending until verification and is reconciled automatically on a later wallet request. Never replace pending balances with empty accounts.

