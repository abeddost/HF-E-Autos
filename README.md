# HF E-Autos

Website for the used-EV dealership **HF E-Autos** (Wiesbaden). Next.js 15 (App
Router) · React 19 · TypeScript · Tailwind CSS v4. Live inventory is pulled from
the dealer's **mobile.de** account and re-synced automatically once a day.

## Getting started

```bash
npm install
cp .env.example .env.local   # fill in the values you have
npm run dev                  # http://localhost:3000
```

Without any environment variables the site still runs: it serves
`FALLBACK_VEHICLES` from [`data/vehicles.ts`](data/vehicles.ts) and the contact
form shows phone / e-mail fallbacks.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Absolute base URL (OG tags, sitemap, JSON-LD). |
| `MOBILE_DE_USERNAME` / `MOBILE_DE_PASSWORD` | mobile.de **Search API / Ad-Integration** Basic-Auth user. |
| `MOBILE_DE_SELLER_ID` | The `customerId` / `mobileSellerId` used to restrict the Search API inventory (`879460`). This is not the dealer customer number. |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | Vercel KV / Upstash Redis (REST). Preferred store. |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | Alternative Upstash-native names. |
| `REDIS_URL` | Alternative plain Redis connection string. |
| `SYNC_SECRET` | Shared secret for manually triggering the sync endpoint. |
| `CRON_SECRET` | Set in Vercel so the daily Cron call is authenticated automatically. |

If no KV/Redis vars are set, the sync writes to `data/vehicles.json` (local dev
only – serverless filesystems are read-only).

## EV purchase requests

Sellers use `/auto-verkaufen`. The form collects a request for a personal
assessment. It does not calculate an automated offer. Staff use `/admin`
to find requests, view contact details, track status and record internal notes.

### Supabase setup

1. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` and
   in each deployment environment. Restart Next.js after environment changes.
   These are the only Supabase variables the app uses.
2. Run [the base migration](supabase/migrations/202612220001_hf_ankauf.sql)
   followed by [the questionnaire and photos migration](supabase/migrations/202612220002_hf_ankauf_details.sql)
   in the project's SQL Editor. Run each once. Existing installations with
   the base migration need only the second file. These create `hf_ankauf_leads`,
   `hf_ankauf_admins` and a private `hf-ankauf-fotos` bucket with
   [row-level security policies](https://supabase.com/docs/guides/database/postgres/row-level-security).
3. In **Authentication → Users**, create a confirmed email/password user for
   each staff member, or use an existing confirmed user. Copy the user's UUID.
   Run the following in SQL Editor after replacing the placeholder.

   ```sql
   insert into public.hf_ankauf_admins (user_id)
   values ('REPLACE_WITH_AUTH_USER_UUID')
   on conflict do nothing;
   ```

4. Log in at `/admin` with that user's email and password. Submit a test
   request via `/auto-verkaufen`, refresh the inbox and verify you can change
   its status. Upload a test photo and confirm it is visible to an admin.
   To delete a lead and its photos, remove the folder named after its UUID in
   Storage before removing the lead row in Table Editor.
5. For deployment, use HTTPS and review the existing privacy template and
   retention practices before accepting real seller data.

Only allowlisted users can read leads and update status, notes and revision.
Remove a user's row from `hf_ankauf_admins` to revoke access. Admin sessions
expire after at most one hour. Public inserts are restricted to seller fields.
Use only a [publishable key](https://supabase.com/docs/guides/api/api-keys)
for this configuration. A service-role key would bypass these policies.
Server-only `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` remain supported
for existing deployments and take precedence if set.
The public insert endpoint is writable by anyone with the publishable key.
Consider additional abuse controls if spam becomes a problem.

### Vehicle photos and consent

The browser prepares up to 16 photos (JPG, PNG, WebP, 12 MB per original)
and sends them individually after the lead is saved. The server re-encodes
the JPEGs. The [Storage policies](https://supabase.com/docs/guides/storage/security/access-control)
allow new uploads only to the exact paths declared by a lead during its first
24 hours. Admins view photos through authenticated, uncached routes. A failed
upload can be retried from the same page. Missing files are flagged in the inbox.
The optional email marketing checkbox records a preference alongside the
lead creation time. No marketing messages are sent.

### Offline form testing

For development only, set `ANKAUF_DEV_PASSWORD` to a random test password in
`.env.development.local`. Launch with both Supabase variables empty.

```sh
NEXT_PUBLIC_SUPABASE_URL='' NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY='' npm run dev -- --hostname 127.0.0.1
```

Use synthetic records only. The development server stores them in the ignored
`.ankauf/` directory and accepts the test password at `/admin`. No local
records are uploaded. With Supabase configured or in production, offline mode
is disabled and failed submissions show a telephone fallback.

The quick-select brand icons in `public/marken/` come from
[Simple Icons](https://github.com/simple-icons/simple-icons/tree/13.21.0).
The [driving photo](public/images/ankauf-abend.webp) and [charging detail](public/images/ankauf-laden.webp) were created with built-in image generation. See [the prompts](docs/ankauf-image.md).

## mobile.de sync

- Client + mapping: [`lib/mobileDe.ts`](lib/mobileDe.ts)
- Storage abstraction: [`lib/store.ts`](lib/store.ts)
- Read helper used by every page: [`lib/vehicles.ts`](lib/vehicles.ts) (`getVehicles()`)

### Endpoints

| Route | Behaviour |
| --- | --- |
| `GET /api/vehicles` | Current stored vehicle list (falls back to `FALLBACK_VEHICLES`). |
| `GET /api/sync-vehicles` | Sync **status** only: `{ count, lastSync, storage, mobileDeConfigured }`. |
| `GET /api/sync-vehicles?sync=1` | Runs a sync. Secret-gated. |
| `POST /api/sync-vehicles` | Runs a sync. Secret-gated. |
| `POST /api/contact` | Sends the contact form via Resend (`501` when unconfigured). |

Secret is accepted via `Authorization: Bearer <secret>`, `x-sync-secret: <secret>`
or `?token=<secret>`, matched against `SYNC_SECRET` **or** `CRON_SECRET`. If
neither secret is configured the endpoint is open.

The sync reads every public ad from mobile.de's Search API (Ad-Integration), maps
each to the `Vehicle` type, diffs against the stored snapshot and only rewrites
storage when something actually changed (id set / price / mileage / images).
Vehicles that disappear from mobile.de are dropped.

### Daily automation

[`vercel.json`](vercel.json) registers a Cron job hitting
`/api/sync-vehicles?sync=1` every day at 14:00 UTC (15:00 German winter time, 16:00 in summer). Add `CRON_SECRET` to the Vercel
project so the call authenticates itself.

Manual trigger during local dev:

```bash
curl "http://localhost:3000/api/sync-vehicles?sync=1&token=$SYNC_SECRET"
```

## Deployment (Vercel)

1. Import the repo, framework preset **Next.js**.
2. Add all environment variables above (Production + Preview).
3. Provision **Upstash Redis** via the Vercel Marketplace (gives `KV_REST_API_*`).
4. Deploy. Confirm the Cron job appears under **Settings → Cron Jobs**, then run
   it once manually from the dashboard.

## Pages

`/` · `/unsere-angebote` · `/unsere-angebote/[vehicleSlug]` · `/ueber-uns` ·
`/leistungen` · `/kontakt` · `/auto-verkaufen` · `/admin` · `/impressum` · `/datenschutz`

## Editing content

Almost everything the dealer needs to change lives in
[`lib/site.ts`](lib/site.ts): address, phone, WhatsApp, opening hours, Impressum
data, navigation, mega-menu categories, services copy, footer links. Values still
marked `«…»` (opening hours, USt-IdNr.) need to be filled in.
