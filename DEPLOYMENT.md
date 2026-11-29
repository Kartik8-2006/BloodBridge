# Deploy BloodBridge on Vercel

## Project settings

- Framework: Next.js
- Node.js: 22.x (or a newer version supported by the installed dependencies)
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: Next.js default
- Source: the GitHub repository containing this project

Vercel runs Next.js directly. It does not run `server.ts`. API routes are included in the same deployment as the UI.

## Required environment variables

Configure these in Vercel before deployment. Use the existing project configuration or your own credentials; keep values out of source control.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase Postgres pooler connection URL |
| `DIRECT_URL` | Direct/session database URL, used for schema commands |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only storage credential |
| `SUPABASE_STORAGE_BUCKET` | Private document bucket; defaults to `hospital-documents` |
| `CLERK_PUBLISHABLE_KEY` | Backend Clerk configuration |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Public Clerk key for the browser |
| `CLERK_SECRET_KEY` | Server-only Clerk credential |
| `CRON_SECRET` | Random secret protecting the reminder endpoint |

Set `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in` and `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`. Leave `NEXT_PUBLIC_API_URL` unset for the same-origin Next.js API. Set `CLIENT_URL` to the deployed HTTPS origin. Vercel supplies `NODE_ENV=production`; do not copy the local development value.

Optional settings: `ADMIN_EMAILS`, `OSM_CONTACT_EMAIL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, Razorpay keys/prices, and `NEXT_PUBLIC_SUPPORT_PHONE`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_SUPPORT_ADDRESS`.

Use production Clerk keys and configure your deployed domain in Clerk when moving beyond development. Local development keys may impose Clerk restrictions on production origins.

## Notifications and reminders

`vercel.json` selects browser polling for signed-in data. Visible pages refresh every 15 seconds and on focus. The custom Node server continues to use Socket.IO when running outside Vercel.

The daily Vercel cron invokes `/api/cron/reminders` at 04:00 UTC (09:30 India time). It requires `Authorization: Bearer <CRON_SECRET>`, which Vercel supplies when the project has that environment variable. The existing job handles request expiry and donor/camp/subscription reminders. Daily scheduling fits the free Hobby plan; reminders are less frequent than the custom server's 30-minute interval.

Apply database schema changes deliberately with `npm run db:push` after verifying the intended database. Deployment does not modify the database schema automatically.

## Deploy and verify

```sh
npx vercel login
npx vercel link
npx vercel --prod
```

Verify the homepage, `/api/health`, hospital search, sign-in, and protected pages. The cron endpoint must return HTTP 401 when called without its bearer secret. Check Vercel logs if the database or Clerk configuration is rejected.
