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

## Phase 5: Learning and Progress Management
- [x] Add `LessonAssessment`, `TheoryQuestion`, `TheoryTestAttempt`, and `Learner.parentShareToken` to `schema.prisma`
- [x] Generate & deploy additive migration `20261226062630_phase5_progress_theory` to Neon (preserving Phase 4 `btree_gist` constraints)
- [x] Seed **15 Indian traffic-rule & road-sign MCQs** in `server/prisma/seed.js`
- [x] Implement `/api/progress` (skill assessments, computed averages, learner progress, read-only parent share link)
- [x] Implement `/api/theory` (hides answers before submit, server-side auto-grading ≥70% pass mark, attempt history)
- [x] Build frontend pages: `ProgressPage` (also `/parent/:shareToken`), `TheoryTestPage`, and inline **Assess** modal on `SchedulePage`
- [x] Verify frontend build (`vite build`)
- [x] Update [API_DOCS.md](./API_DOCS.md) and [README.md](./README.md)
- [x] Confirm live Phase 5 Neon E2E suite passes (all checks passed; test records cleaned up)

## Phase 6: Licence and RTO Management
- [x] Add `LearnerLicence`, `RtoTest`, and enums (`LicenceVerificationStatus`, `RtoTestResult`) to `schema.prisma`
- [x] Generate & deploy additive migration `20261226102500_phase6_licences_rto` to Neon
- [x] Enforce 6-month auto-expiry, expiry alerts (`EXPIRING_SOON` / `EXPIRED`), 30-day minimum wait rule, verified-LL requirement, and practice vehicle auto-allocation
- [x] Implement `/api/licences` (CRUD, verify, RTO tests, pass/fail, retests, extra lessons)
- [x] Build frontend `LicencesPage` with expiry alert banner, add/verify LL modals, schedule/retest RTO modals, pass/fail actions
- [x] Verify frontend build (`vite build`)
- [x] Update [API_DOCS.md](./API_DOCS.md) and [README.md](./README.md)
- [x] Confirm live Phase 6 Neon E2E suite passes (all RTO rules verified; test records cleaned up)

## Phase 7: Finance and Fleet Management
- [x] Add `Payment`, `Invoice`, `PayrollRecord`, `Expense`, `VehicleServiceLog`, `FuelLog`, `TrafficFine`, `VehicleDrivingLog`, and `BreakdownReport` models + enums to `schema.prisma`
- [x] Deploy additive migration `20261226123500_phase7_finance_fleet` to Neon
- [x] Implement `/api/finance` (partial payments, Cash/Card/UPI, dynamic balances, GST invoices separating 0% GST govt licence fees, instructor payroll, expenses)
- [x] Implement `/api/fleet` (service/fuel/fines/driving logs, insurance/service alerts, breakdowns, automatic conflict-free lesson reassignment)
- [x] Build frontend `FinancePage` & `FleetPage`
- [x] Seed demo finance & fleet records

## Phase 8: Admin Dashboard and Analytics
- [x] Implement `/api/analytics/dashboard` (all KPIs, daily/weekly/monthly & course-wise revenue, running costs, 1st-attempt pass %, enquiry conversion rate, instructor performance)
- [x] Implement `/api/analytics/export` (RFC-4180 CSV download for `revenue`, `learners`, `fleet`, `enquiries`)
- [x] Build frontend `AnalyticsPage` with responsive bar charts and CSV export buttons
- [x] Verify frontend build (`vite build`)
- [x] Update [API_DOCS.md](./API_DOCS.md) and [README.md](./README.md)
- [x] Confirm live Phases 7 & 8 Neon E2E suite passes (all finance, GST, breakdown reassignment, analytics KPIs & CSV export checks passed; test records cleaned up)
