# BloodBridge 

**Connecting blood donors, patients, and verified hospitals in real time.**

BloodBridge is a full-stack blood-donation coordination platform designed to bridge the gap between urgent blood requirements and eligible nearby donors. Built with a focus on privacy, speed, and hospital verification, it streamlines everything from emergency donor matching and 6-digit desk handshakes to blood-bank inventory management and donation camps.

---

## Key Features

### For Donors
- **Smart Eligibility & Matching**: Automatic eligibility calculation based on age, weight, rest intervals, and health screening.
- **Real-Time Emergency Alerts**: Receive targeted alerts for compatible blood groups within a 10–30 km radius, prioritized by urgency.
- **6-Digit Desk Handshake**: Accept requests to receive a secure 6-digit confirmation code; contact details are shared only upon acceptance.
- **Donation Camps & Certificates**: Browse and register for upcoming hospital camps, and receive verifiable digital certificates (`BB-YYYY-XXXX-XXXX`).

### For Patients & Requesters
- **Verified Hospital Directory**: Search real hospitals and blood banks powered by OpenStreetMap, with verified facilities prioritized.
- **Live Stock Visibility**: View blood group availability (`In stock`, `Low`, `Out`) before raising a request.
- **Urgency & Radius Expansion**: Raise urgent requests with AI-assisted urgency suggestions and widen the search radius if needed.

### For Hospitals & Blood Banks
- **Verification & Onboarding**: Claim or register your facility and submit licensing documents for admin review.
- **Inventory Management**: Quick-edit blood stock by group with automated low-stock alerts and one-click donor callouts.
- **Camp Scheduling & Attendance**: Host donation camps, notify nearby donors, and record attendance to automatically issue certificates and update stock.
- **Analytics & Forecasting**: Track fulfilment rates, monthly donations, and 7-day stock forecasts, plus CSV exports for stock logs and donations.
- **Pro Plan & Billing**: Integrated Razorpay Checkout for unlocking advanced analytics, forecasting, and unlimited active camps.

### For Platform Admins
- **Facility Verification**: Review uploaded hospital licences and approve or reject facility claims.
- **Fraud & Audit Monitoring**: Automated flagging for duplicate requests, shared phone numbers, licence reuse, and invalid desk codes, backed by a filterable audit log.

### Platform Capabilities
- **Real-Time Updates**: Powered by Socket.io for instant request, camp, and notification updates.
- **Role-Aware Assistant**: Built-in chat assistant tailored to visitors, donors, requesters, hospitals, and admins.
- **Installable PWA**: Offline-ready app shell with mobile home-screen support.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, Leaflet, Recharts |
| **Backend** | Node.js (20+), Express 5, TypeScript, Socket.io, Zod, Pino |
| **Database & Storage** | PostgreSQL (Supabase), Prisma ORM, Supabase Storage |
| **Authentication** | Clerk |
| **Payments & AI** | Razorpay (Billing), Google Gemini API (Optional AI Assistant & Forecasting) |

---

## Project Structure

```text
bloodbridge/
├── client/                 # React + Vite frontend (deployed on Vercel)
│   ├── src/
│   │   ├── components/     # Reusable UI, forms, charts, maps, and layout
│   │   ├── pages/          # Public pages and role-based app views
│   │   ├── hooks/          # Custom React hooks (auth, geolocation, realtime)
│   │   └── lib/            # API client, socket, types, and formatting
├── server/                 # Express + Prisma backend (deployed on Render)
│   ├── prisma/             # Database schema and migrations
│   └── src/
│       ├── routes/         # REST API endpoints
│       ├── services/       # Business logic, matching, jobs, AI, billing
│       └── middleware/     # Auth, rate limiting, validation, error handling
├── DEPLOYMENT.md           # Production deployment guide
└── render.yaml             # Render infrastructure configuration
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20.19` (22 recommended)
- **PostgreSQL** database (e.g., [Supabase](https://supabase.com/))
- **Clerk** application ([clerk.com](https://clerk.com/))
- **Email address** for `OSM_CONTACT_EMAIL` (required by OpenStreetMap Overpass/Nominatim usage policy)

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd bloodbridge
npm run install:all
```

### 2. Configure Environment Variables
Copy the example environment files and fill in your credentials:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

- **Supabase**: Set `DATABASE_URL` (Transaction pooler, port `6543`), `DIRECT_URL` (Direct/Session, port `5432`), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and create a private storage bucket named `hospital-documents`.
- **Clerk**: Set `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in `server/.env`, and `VITE_CLERK_PUBLISHABLE_KEY` in `client/.env`.
- **Admin Access**: Set `ADMIN_EMAILS` in `server/.env` to grant admin privileges to specific verified email addresses.
- **Optional**: Configure `GEMINI_API_KEY` for AI features and `RAZORPAY_*` keys for hospital billing.

### 3. Initialize Database & Run Locally
```bash
npm run db:push        # Push Prisma schema to PostgreSQL
npm run dev:server     # Start backend on http://localhost:4000
npm run dev:client     # Start frontend on http://localhost:5173
```

---

## Testing

Server tests run against a local PostgreSQL instance (the test database is reset on each run—never point `TEST_DATABASE_URL` to production):

```bash
createdb bloodbridge_test
TEST_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/bloodbridge_test npm test
```

---

## Deployment

BloodBridge is configured for split deployment:
- **Frontend**: [Vercel](https://vercel.com/) (Root Directory: `client`)
- **Backend**: [Render](https://render.com/) (Root Directory: `server`)

Ensure `VITE_API_URL` in Vercel points to your Render service URL, and `CLIENT_URL` in Render matches your Vercel domain. See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed instructions.

---

## Disclaimer

BloodBridge is a coordination platform. Blood is never bought or sold on this platform; all medical screening, collection, and transfusion procedures are handled exclusively by licensed hospitals and blood banks. In a medical emergency, always contact your local emergency services first.
