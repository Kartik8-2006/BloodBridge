# BloodBridge

A blood donation network connecting donors, patients, and verified hospitals. Built with Next.js 15, React 19, TypeScript, Tailwind CSS 4, Prisma 7, Supabase Postgres/Storage, and Clerk.

## Run locally

Use Node.js 22 or newer. Copy `.env.example` to `.env` and configure your own Supabase and Clerk projects.

```sh
npm ci
npm run db:push
npm run dev
```

`npm run dev` runs the custom Next.js server with Socket.IO and background reminders. `npm run dev:next` runs standard Next.js, matching Vercel's execution model.

## Check and build

```sh
npm run typecheck
npm run build
```

## Features

- Responsive public site, hospital directory, donor registration, and role-based dashboards.
- Compatible donor matching, blood requests, hospital confirmation codes, and verifiable certificates.
- Hospital verification, inventory, donation camps, notifications, and analytics.
- Optional Gemini assistance and Razorpay billing.
- English, Hindi, Punjabi, Telugu, and Tamil language selection. New homepage copy currently falls back to English where a translation is unavailable.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for Vercel configuration, environment variables, notifications, and scheduled reminders. Never commit `.env` or upload secrets to GitHub.
