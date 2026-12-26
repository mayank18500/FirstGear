# FirstGear — Development Checklist

## Phase 1: Project Setup and Architecture
- [x] Inspect workspace and installed dev environment
- [x] Create separate `client/` and `server/` directories (JavaScript / JSX only, no TypeScript)
- [x] Initialize React 18 with Vite 6 (`client/`)
- [x] Configure Tailwind CSS 3 (`client/tailwind.config.js`, `postcss.config.js`, `index.css`)
- [x] Initialize Express 4 backend with modular MVC folders (`server/`)
- [x] Configure Prisma 6 ORM for **Neon Serverless PostgreSQL** (`url` pooled + `directUrl` unpooled)
- [x] Set up `.env.example` and `.env` for both `client/` and `server/` (DB credentials strictly server-side)
- [x] Configure root `.gitignore` (including `server/uploads/`) and initialize Git repository
- [x] Implement backend health-check endpoint (`GET /api/health`) verifying Neon PostgreSQL (`SELECT 1`) and safe configuration flags
- [x] Implement frontend System Status page verifying Vite → Axios → Express communication
- [x] Verify Neon pooled `DATABASE_URL` (`pgbouncer=true`, `sslmode=require`) and unpooled `DIRECT_URL` (`sslmode=require`)
- [x] Verify frontend production build (`vite build`)
- [ ] Optional: decide whether to delete the pre-existing unused `firstgear/` Create React App folder

## Phase 2: Database Design and Authentication
- [x] Normalized Prisma models (`Role`, `User`, `Learner`, `Instructor`, `Staff`, `Course`, `Enrollment`, `Document`, `RefreshToken`, `AuditLog`)
- [x] Migration `20261226053049_init_phase2` applied to Neon via `DIRECT_URL`
- [x] Idempotent seed script (`server/prisma/seed.js`) seeding 4 roles + 4 courses + optional env-configured bootstrap admin
- [x] Install `bcrypt`, `jsonwebtoken`, and `zod`
- [x] Implement Zod validators, bcrypt hashing, JWT access tokens, SHA-256 hashed HTTP-only refresh cookie rotation with reuse detection
- [x] Implement `authenticate` & `authorize(...roles)` RBAC middleware
- [x] Implement `/api/auth`, `/api/courses`, and `/api/admin/users`
- [x] Atomic single-round-trip nested writes for Neon latency resilience
- [x] Frontend `AuthContext`, Axios single-flight refresh interceptor, `ProtectedRoute`, `LoginPage`, `RegisterPage`, `UnauthorizedPage`, and role-aware `DashboardPage`
- [x] Verify end-to-end live Neon flow (register → login → `/me` → `403` RBAC → refresh rotation → reuse detection → logout)

## Phase 3: Learner and Course Management
- [x] Add `Enquiry` model + `EnquiryStatus` & `EnquirySource` enums and apply migration `20261226054028_phase3_enquiries` to Neon
- [x] Install `multer` and configure private upload storage in `server/uploads/documents/` (gitignored, UUID keys, PDF/JPG/PNG/WEBP, 5 MB limit)
- [x] Enquiry management API (`GET`, `POST`, `PATCH`, `POST /:id/convert` atomically creating `User` + `Learner` + `Enrollment`)
- [x] Learner management API (`GET /me`, `PATCH /me`, `GET`, `POST`, `GET /:id`, `PATCH /:id`, `PATCH /:id/status` with ownership guards)
- [x] Course management API (`GET`, `GET /:id`, `POST`, `PATCH` — `ADMIN` only for mutations)
- [x] Enrollment history & course assignment API (`GET`, `POST`, `PATCH /:id/status`)
- [x] Private document upload, auth/ownership-checked download (`X-Content-Type-Options: nosniff`), and `ADMIN`/`STAFF` verification API
- [x] Frontend pages: `EnquiriesPage`, `LearnersPage`, `LearnerDetailPage` (also reused at `/profile`), `CoursesPage` + role-aware sidebar
- [x] Create [API_DOCS.md](./API_DOCS.md) and update [README.md](./README.md)
- [x] Verify frontend build (`vite build`)
- [x] Confirm live Phase 3 Neon E2E verification suite passes (all 13 checks passed; test records & uploaded file cleaned up)

## Phase 4: Instructor, Vehicle and Scheduling Management
- [x] Add `Vehicle`, `Lesson`, and `BookingReminder` models + enums to `schema.prisma`
- [x] Apply migration `20261226060855_phase4_scheduling` with PostgreSQL `btree_gist` exclusion constraints (`lessons_no_instructor_overlap`, `lessons_no_vehicle_overlap`)
- [x] Extend `server/prisma/seed.js` to idempotently seed **12 dual-control cars** and **6 scooters**
- [x] Implement scheduling rules helper (`server/utils/schedule.js`): 06:00–20:00 IST, shift window, 30/45/60 min durations, 3-hour late-cancel credit rule
- [x] Implement `/api/instructors`, `/api/vehicles`, and `/api/lessons` (availability, booking with auto-assign & reminders, reschedule, cancel, complete)
- [x] Map PostgreSQL `23P01` exclusion constraint errors to `409 SLOT_CONFLICT`
- [x] Build frontend pages: `InstructorsPage`, `VehiclesPage`, `SchedulePage` + role-aware sidebar
- [x] Verify frontend build (`vite build`)
- [x] Update [API_DOCS.md](./API_DOCS.md) and [README.md](./README.md)
- [x] Confirm live Phase 4 Neon E2E suite passes (all business rules + direct PostgreSQL `23P01` `btree_gist` exclusion constraint verified; test records cleaned up)

## Phase 5: Learning and Progress Management (Not Started)
- [ ] Instructor dashboard, lesson completion, skill assessments, feedback, theory practice tests

## Phase 6: Licence and RTO Management (Not Started)
- [ ] Learner's licence tracking, 30-day rule, 6-month expiry alerts, RTO test scheduling & retests

## Phase 7: Finance and Fleet Management (Not Started)
- [ ] Payments, partial balances, GST invoices, govt licence fees, payroll, fleet maintenance, fuel, fines, breakdowns

## Phase 8: Admin Dashboard and Analytics (Not Started)
- [ ] KPI dashboard, charts, conversion rate, pass percentage, instructor performance, exportable reports
