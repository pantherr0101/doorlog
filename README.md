# Door Log

One-thumb door-to-door tracker with a GPS map and street scores. A static site: open it from
any web host, then Add to Home Screen. Doors save on the phone first and sync to Supabase after
you sign in (email and password).

- `supabase/schema.sql`: database tables, per-user access rules, private `scores` bucket.
- `config.js`: Supabase URL and publishable key (public by design; never the secret key).
- Street scores come from DoorDex (`~/DoorDex`), which runs nightly at 2:15 AM on the Mac
  (`nightly.py`), pulls doors from Supabase, re-scores each area in `areas.json`, and uploads
  the results to the private `scores` bucket.

After changing the app, bump `VERSION` in `sw.js` so phones pick up the update.
