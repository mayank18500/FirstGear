# FirstGear — Development Checklist

## Phase 1: Project Setup and Architecture
- [x] Inspect workspace and installed dev environment
- [x] Create separate `client/` and `server/` directories (JavaScript / JSX only, no TypeScript)
- [x] Initialize React 18 with Vite 6 (`client/`)
- [x] Configure Tailwind CSS 3 (`client/tailwind.config.js`, `postcss.config.js`, `index.css`)
- [x] Initialize Express 4 backend with modular MVC folders (`server/`)
- [x] Configure Prisma 6 ORM for PostgreSQL (`server/prisma/schema.prisma`)
- [x] Set up `.env.example` and `.env` for both `client/` and `server/`
- [x] Configure root `.gitignore` and initialize Git repository
- [x] Implement backend health-check endpoint (`GET /api/health`) verifying PostgreSQL (`SELECT 1`)
- [x] Implement frontend System Status page verifying Vite → Axios → Express communication
- [x] Add centralized error handler, 404 handler, Helmet, CORS, Morgan, and rate limiters
- [x] Verify frontend production build (`vite build`)
- [ ] Update `server/.env` with real PostgreSQL password and create `firstgear` database (if not yet created)
- [ ] Confirm `GET /api/health` returns HTTP `200` with `database.status: "connected"`
- [ ] Decide whether to delete the pre-existing unused `firstgear/` Create React App folder

## Phase 2: Database Design and Authentication (Not Started)
- [ ] Normalized Prisma models (User, Role, Learner, Instructor, Staff, Course, Enrollment, Document, RefreshToken)
- [ ] First migration and seed script (roles + 4 courses)
- [ ] Install `bcrypt`, `jsonwebtoken`, `zod`
- [ ] Auth endpoints (register, login, refresh, logout, me) with HTTP-only cookies & rate limiting
- [ ] Auth & RBAC middleware + protected frontend routes

## Phase 3: Learner and Course Management (Not Started)
- [ ] Enquiries, registration, conversion, course management, documents, enrollment history

## Phase 4: Instructor, Vehicle and Scheduling Management (Not Started)
- [ ] Instructors, shifts, vehicles, transactional booking preventing double-booking, rules (6 AM–8 PM, durations, 3-hour cancellation credit rule)

## Phase 5: Learning and Progress Management (Not Started)
- [ ] Instructor dashboard, lesson completion, skill assessments, feedback, theory practice tests

## Phase 6: Licence and RTO Management (Not Started)
- [ ] Learner's licence tracking, 30-day rule, 6-month expiry alerts, RTO test scheduling & retests

## Phase 7: Finance and Fleet Management (Not Started)
- [ ] Payments, partial balances, GST invoices, govt licence fees, payroll, fleet maintenance, fuel, fines, breakdowns

## Phase 8: Admin Dashboard and Analytics (Not Started)
- [ ] KPI dashboard, charts, conversion rate, pass percentage, instructor performance, exportable reports
