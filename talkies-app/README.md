# Talkies

The first version of talkies.asmgkr.com: Abhishek Simgekar's cinema log, the "Arrakis, To Scale" Dune run, a hall guide, and community reviews and scene threads.

## Run it

Needs Node 22 or newer. The app reads `../data/screenings.public.json`, so run it from this folder inside the repo.

```bash
npm ci
npm run dev        # http://localhost:3000
```

Checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm start -p 3100 && npm run test:e2e   # needs Google Chrome at /usr/local/bin/google-chrome
```

## Where things come from

- **Visits:** `data/screenings.public.json`. Seals are counted from the rows on every build: `#ECEOApproved` at two or more watches of a film, `#ECEOApprovedHall` at two or more visits to a hall.
- **Hall specs:** `content/hall-specs.json`. The eight Dune halls use the figures in [bada-screen PR #2](https://github.com/abhishekSF/bada-screen/pull/2). Other halls use the project metadata where it has a row, and bada-screen otherwise. Widths are never averaged. A hall with no width says "Width unverified" and is not drawn.
- **Posters:** drawn from type. The repo holds no poster images or ticket scans.

## Community database (optional)

Without Supabase settings, every public page works and the community parts say they are not connected.

To connect a project:

1. Apply `supabase/migrations/001_init_talkies.sql`, then `supabase/migrations/002_harden_rls.sql`. The second closes gaps in the first: members could otherwise grant themselves the founder flag, file "verified" specs, approve their own uploads and set their own upvote counts.
2. Load films, halls and published specs: `npm run db:seed-sql`, then run `supabase/seed.sql`. To add the founder's visits, create the founder's auth user first and run `python3 scripts/seed_from_public_json.py --founder <auth user id>`. `seed.sql` is generated and gitignored.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then rebuild.

Test the row level security rules on a Supabase-style Postgres with both migrations applied:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
```

The script runs in one transaction and rolls back. It prints `RLS TESTS PASSED` or stops at the first broken rule.
