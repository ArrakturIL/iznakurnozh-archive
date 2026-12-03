# User presence

The owner (superuser) alone can see recent activity in Cabinet → Users. Presence
is a snapshot at page load, not live tracking; an open idle tab is not considered
activity. Refresh to recalculate the count. The five-minute sampling window can
underestimate last activity by up to five minutes. Displayed clock times use UTC.
The overall count includes active accounts beyond the table's first 100 rows.

- Migration `0011_user_last_seen.sql` adds a nullable timestamp with no backfill.
  No IPs, visits, device/browser information or additional cookies are collected.
- Interactive authenticated requests use the shared session resolver. Guests,
  health probes, static assets, and image reads do not record activity. There is
  no heartbeat, timer or background polling. A guarded update and valid-session
  check prevent duplicate successful writes on concurrent requests. A failed update
  does not block access.
- The timestamp is not returned by any public or authenticated JSON endpoint.
  The admin UI never selects or renders it. The owner UI is private/no-store.
- Apply the additive migration to the intended database after approval, before
  verifying the corresponding deployment. Existing accounts start without a
  timestamp. If the column is absent the site can authenticate and manage roles
  as before, with the presence column disabled. A code rollback can leave the
  nullable column intact; do not drop data as part of rollback.
