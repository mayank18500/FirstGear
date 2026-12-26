# FirstGear — Driving School Management System

A centralized, full-stack web platform for managing end-to-end operations of a driving school: enquiries, learner registrations, courses, scheduling (with conflict prevention), instructor assessments, theory practice tests, licence/RTO tracking, finance, fleet management, and analytics.

> **Language policy:** JavaScript and JSX only (CommonJS on the backend). No TypeScript anywhere in this repository.

## Tech Stack

### Frontend (`client/`)
- **React 18** (JSX) + **Vite 6**
- **Tailwind CSS 3** (light SaaS theme: white surfaces, navy/slate typography, green accent)
- **React Router DOM 6** (role-protected routes)
- **Axios** (in-memory JWT bearer header + single-flight `401` refresh interceptor)
- **React Context API** (`AuthContext` + `AppContext`)
- **Lucide React** (icons)

### Backend (`server/`)
- **Node.js** + **Express 4** (CommonJS)
- **Prisma ORM 6** + **Neon Serverless PostgreSQL**
- **Authentication & Security**: `bcrypt`, `jsonwebtoken`, `zod`, `cookie-parser`, `helmet`, `cors`, `morgan`, `express-rate-limit`
- **File Uploads**: `multer` (private disk storage outside public web root, UUID keys, MIME/size validation, auth-checked download route)

### Database
- **Neon Serverless PostgreSQL** (cloud-hosted — no local PostgreSQL required)
  - `DATABASE_URL` — Pooled connection (`-pooler` host, `sslmode=require&pgbouncer=true`) for runtime
  - `DIRECT_URL` — Direct unpooled connection (`sslmode=require`) for Prisma migrations
- **pgAdmin 4** (optional) — connect directly to Neon using your unpooled URL details

## Project Structure

```text
ODOO/
├── client/                    # React + Vite + Tailwind CSS (JSX)
│   └── src/
│       ├── components/        # StatusCard, ProtectedRoute, CoursesGrid
│       ├── context/           # AppContext, AuthContext
│       ├── hooks/             # useHealthCheck
│       ├── layouts/           # AuthLayout, MainLayout
│       ├── pages/             # Login, Register, Dashboard, Enquiries, Learners,
│       │                      # LearnerDetail (/profile), Courses, SystemStatus
│       ├── services/          # api.js (Axios + interceptors + domain clients)
│       └── utils/             # formatters.js
├── server/                    # Node.js + Express (CommonJS) + Prisma + Neon
│   ├── config/                # env.js, prisma.js
│   ├── controllers/           # health, auth, user, course, enquiry, learner, enrollment, document
│   ├── middleware/            # auth, validate, upload, errorHandler, rateLimiter
│   ├── prisma/
│   │   ├── migrations/        # init_phase2, phase3_enquiries
│   │   ├── schema.prisma
│   │   └── seed.js            # 4 roles + 4 courses + optional env-configured admin
│   ├── routes/                # Express routers mounted under /api
│   ├── services/              # Business logic separated from controllers
│   ├── uploads/documents/     # Private uploaded files (gitignored)
│   ├── utils/                 # apiResponse, appError, codes, token
│   ├── validators/            # Zod schemas
│   └── server.js
├── API_DOCS.md                # Full REST API reference (Phases 1–3)
├── DEVELOPMENT_CHECKLIST.md   # 8-phase progress tracker
└── README.md
```

## Setup & Running Locally

### 1. Environment Variables (`server/.env`)

```env
NODE_ENV=development
PORT=5000
CLIENT_URL=http://localhost:5173

# Neon Serverless PostgreSQL (server-side ONLY — never expose to React)
DATABASE_URL="postgresql://USER:PASSWORD@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require&pgbouncer=true&connect_timeout=15"
DIRECT_URL="postgresql://USER:PASSWORD@ep-xxx.region.aws.neon.tech/neondb?sslmode=require&connect_timeout=15"

JWT_ACCESS_SECRET=replace-with-strong-access-secret
JWT_REFRESH_SECRET=replace-with-strong-refresh-secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Optional: bootstrap your first ADMIN account on seed
# SEED_ADMIN_EMAIL=admin@firstgear.in
# SEED_ADMIN_PASSWORD=StrongPassword123
```

Frontend (`client/.env`):
```env
VITE_API_BASE_URL=/api
```

### 2. Install, Migrate & Seed

```powershell
# Backend
cd server
npm install
npm run prisma:generate
npm run prisma:migrate:deploy   # or npm run prisma:migrate when creating new migrations
npm run prisma:seed

# Frontend
cd ../client
npm install
```

### 3. Run Both Apps

```powershell
# Terminal 1 (http://localhost:5000)
cd server
npm run dev

# Terminal 2 (http://localhost:5173)
cd client
npm run dev
```

## Demo Showcase Credentials

Running `npm --prefix server run prisma:seed` creates realistic demo accounts across all 4 roles (plus sample enquiries, enrollment, assessed & upcoming lessons, and a theory test attempt). These are also displayed with one-click autofill on the `/login` page.

| Role | Email | Password |
|---|---|---|
| `ADMIN` | `admin@firstgear.demo` | `Admin@1234` |
| `STAFF` | `staff@firstgear.demo` | `Staff@1234` |
| `INSTRUCTOR` | `instructor@firstgear.demo` | `Instructor@1234` |
| `LEARNER` | `learner@firstgear.demo` | `Learner@1234` |

*(Set `SEED_DEMO=false` in `server/.env` before seeding in production to skip demo accounts.)*

## Default Seeded Courses

| Course | Fee | Lessons | Duration | Highlights |
|---|---:|---:|---:|---|
| Two-Wheeler | ₹3,500 | 10 | 30 min | Road-sign theory class |
| Car Learner | ₹7,500 | 20 | 45 min | Home pickup, theory, 4 simulator sessions |
| Car + Licence | ₹10,500 | 20 | 45 min | Car Learner + licence assistance, RTO booking, school car |
| Refresher | ₹700 / lesson | 1 | 60 min | Per-lesson driving refresher |

## Scripts

### Backend (`server/`)
- `npm run dev` — Run API with nodemon
- `npm start` — Run API with node
- `npm run prisma:validate` — Validate Prisma schema
- `npm run prisma:generate` — Generate Prisma Client
- `npm run prisma:migrate` — Create & apply dev migration (`prisma migrate dev`)
- `npm run prisma:migrate:deploy` — Apply pending migrations (`prisma migrate deploy`)
- `npm run prisma:migrate:status` — Check migration status
- `npm run prisma:seed` — Seed roles, courses, and optional bootstrap admin
- `npm run prisma:studio` — Open Prisma Studio

### Frontend (`client/`)
- `npm run dev` — Start Vite dev server
- `npm run build` — Build production bundle
- `npm run preview` — Preview production build

## Documentation

- [API_DOCS.md](./API_DOCS.md) — Endpoint reference, RBAC matrix, request/response envelopes
- [DEVELOPMENT_CHECKLIST.md](./DEVELOPMENT_CHECKLIST.md) — Live 8-phase checklist

## Current Status — All 8 Phases Complete

- **Phase 1: Project Setup & Architecture** — Complete
- **Phase 2: Database Design, Auth & RBAC** — Complete (migrated, seeded, E2E verified on Neon)
- **Phase 3: Learner & Course Management** — Complete (migrated, E2E verified on Neon)
- **Phase 4: Instructor, Vehicle & Scheduling Management** — Complete (`btree_gist` overlap constraints on Neon, 12 cars + 6 scooters seeded, business rules verified)
- **Phase 5: Learning & Progress Management** — Complete (7-skill assessments, feedback, learner progress, read-only parent access token, 15 seeded theory MCQs with server-side grading)
- **Phase 6: Licence & RTO Management** — Complete (LL tracking, auto 6-month expiry, 30-day wait rule, practice vehicle allocation, pass/fail & retest tracking, extra lessons)
- **Phase 7: Finance & Fleet Management** — Complete (partial payments, Cash/Card/UPI, GST invoices with separate 0% GST govt licence fees, payroll, expenses, service/fuel/fines/driving logs, breakdown reports & lesson reassignment)
- **Phase 8: Admin Dashboard & Analytics** — Complete (live KPIs, bar charts, course-wise revenue, running costs, 1st-attempt pass %, enquiry conversion rate, instructor performance & CSV report exports)
