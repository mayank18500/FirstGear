# FirstGear API Documentation (Phases 1–3)

Base URL (local dev): `http://localhost:5000/api` (proxied from frontend at `/api`)

All responses use a consistent JSON envelope:

```json
{
  "success": true,
  "message": "...",
  "data": { ... },
  "timestamp": "2026-12-26T05:30:00.000Z"
}
```

Error responses:

```json
{
  "success": false,
  "message": "...",
  "error": {
    "code": "VALIDATION_ERROR",
    "details": [{ "field": "email", "message": "Please provide a valid email address" }]
  },
  "timestamp": "2026-12-26T05:30:00.000Z"
}
```

Authentication uses:
- `Authorization: Bearer <accessToken>` header (`15m` JWT access token, stored in memory on the client).
- `fg_refresh_token` HTTP-only cookie (`7d` rotated opaque token, SHA-256 hashed in `refresh_tokens`, `Path=/api/auth`, `SameSite=Lax`, `Secure` in production).

---

## System & Health

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api` | Public | API metadata & endpoint directory |
| `GET` | `/api/health` | Public | Express + Neon PostgreSQL (`SELECT 1`) connectivity & safe config flags (`200` healthy / `503` degraded) |

---

## Authentication (`/api/auth`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public (rate-limited) | Self-register as a **LEARNER** (role strictly enforced server-side) |
| `POST` | `/api/auth/login` | Public (rate-limited) | Sign in, receive access token + HTTP-only refresh cookie |
| `POST` | `/api/auth/refresh` | Refresh Cookie (rate-limited) | Rotate refresh cookie and issue new access token (reuse detection revokes all user sessions) |
| `POST` | `/api/auth/logout` | Cookie | Revoke current refresh token and clear cookie |
| `GET` | `/api/auth/me` | Authenticated | Current user profile (safe fields only; never exposes `passwordHash`) |
| `POST` | `/api/auth/logout-all` | Authenticated | Revoke all active refresh sessions for the user |

---

## Admin Users (`/api/admin/users`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/admin/users` | `ADMIN` | List users with `?page`, `?limit`, `?search`, `?role` + role counts |
| `POST` | `/api/admin/users` | `ADMIN` | Create `ADMIN`, `STAFF`, `INSTRUCTOR`, or `LEARNER` account + profile |

---

## Courses (`/api/courses`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/courses` | Public | List active courses (`?includeInactive=true` supported) |
| `GET` | `/api/courses/:id` | Public | Retrieve single course details |
| `POST` | `/api/courses` | `ADMIN` | Create a new course |
| `PATCH` | `/api/courses/:id` | `ADMIN` | Update course fee, duration, included services, or active status |

---

## Enquiries (`/api/enquiries`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/enquiries` | `ADMIN`, `STAFF` | Paginated enquiry list (`?page`, `?limit`, `?search`, `?status`) + status counts |
| `POST` | `/api/enquiries` | `ADMIN`, `STAFF` | Record new lead enquiry (`WALK_IN`, `PHONE`, `WHATSAPP`, `WEBSITE`, `REFERRAL`, `OTHER`) |
| `PATCH` | `/api/enquiries/:id` | `ADMIN`, `STAFF` | Update status (`NEW`, `CONTACTED`, `FOLLOW_UP`, `LOST`), notes, follow-up date |
| `POST` | `/api/enquiries/:id/convert` | `ADMIN`, `STAFF` | Atomically convert enquiry into `User` (if new) + `Learner` + `Enrollment` and mark enquiry `CONVERTED` |

---

## Learners (`/api/learners`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/learners/me` | `LEARNER` | Retrieve own learner profile, enrollments, and documents |
| `PATCH` | `/api/learners/me` | `LEARNER` | Update own profile details and pickup/instructor preferences |
| `GET` | `/api/learners` | `ADMIN`, `STAFF` | Paginated learner directory (`?page`, `?limit`, `?search`, `?status`) + status counts |
| `POST` | `/api/learners` | `ADMIN`, `STAFF` | Register learner account + profile (+ optional initial course enrollment) |
| `GET` | `/api/learners/:id` | `ADMIN`, `STAFF`, owning `LEARNER` | Full profile with enrollment history and documents (`403` for other learners) |
| `PATCH` | `/api/learners/:id` | `ADMIN`, `STAFF`, owning `LEARNER` | Update learner profile & preferences |
| `PATCH` | `/api/learners/:id/status` | `ADMIN`, `STAFF` | Update status (`ACTIVE`, `INACTIVE`, `COMPLETED`, `DROPPED`) |
| `GET` | `/api/learners/:id/documents` | `ADMIN`, `STAFF`, owning `LEARNER` | List uploaded document metadata |
| `POST` | `/api/learners/:id/documents` | `ADMIN`, `STAFF`, owning `LEARNER` | Multipart upload (`file`, `documentType`, optional `documentNumber`, `expiryDate`); PDF/JPG/PNG/WEBP, max `5 MB` |

---

## Enrollments (`/api/enrollments`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/enrollments` | `ADMIN`, `STAFF`, `LEARNER` | List enrollments (`LEARNER` scoped strictly to own enrollments) |
| `POST` | `/api/enrollments` | `ADMIN`, `STAFF` | Assign course to learner (creates enrollment with snapshot of fee, lesson & simulator credits) |
| `PATCH` | `/api/enrollments/:id/status` | `ADMIN`, `STAFF` | Update status (`ACTIVE`, `COMPLETED`, `CANCELLED`, `ON_HOLD`) |

---

## Documents (`/api/documents`)

Files are stored **outside** any static directory in `server/uploads/documents/` (gitignored) with randomized UUID keys. Downloads always enforce auth + ownership checks and send `X-Content-Type-Options: nosniff`.

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/documents/:id/download` | `ADMIN`, `STAFF`, owning `LEARNER` | Download protected document bytes |
| `PATCH` | `/api/documents/:id/verify` | `ADMIN`, `STAFF` | Set `verificationStatus` (`VERIFIED`, `REJECTED`, `PENDING`) and optional `rejectionReason` |

---

## Instructors (`/api/instructors`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/instructors` | `ADMIN`, `STAFF`, `LEARNER` | List instructors (`?search`, `?vehicleCategory`, `?gender`, `?isActive`) |
| `POST` | `/api/instructors` | `ADMIN` | Create instructor user + shift profile (`shiftStart`, `shiftEnd`, `vehicleCategory`, `gender`) |
| `PATCH` | `/api/instructors/:id` | `ADMIN`, `STAFF` | Update instructor shift, category, active status, or contact info |

---

## Vehicles (`/api/vehicles`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/vehicles` | `ADMIN`, `STAFF`, `INSTRUCTOR` | List fleet vehicles (`?search`, `?vehicleType`, `?status`) + car/scooter availability summary |
| `POST` | `/api/vehicles` | `ADMIN` | Add a new dual-control car or scooter |
| `PATCH` | `/api/vehicles/:id` | `ADMIN`, `STAFF` | Update vehicle specs, service dates, or status (`AVAILABLE`, `MAINTENANCE`, `BREAKDOWN`, `RETIRED`) |

---

## Lessons & Scheduling (`/api/lessons`)

Enforced **server-side and at the database level** (PostgreSQL `btree_gist` exclusion constraints):
- No overlapping active lessons (`SCHEDULED`, `RESCHEDULED`, `COMPLETED`) for the same **instructor** or **vehicle** (`409 SLOT_CONFLICT`).
- Operating hours: **06:00 AM – 08:00 PM IST** (`400 OUTSIDE_OPERATING_HOURS`).
- Durations: **Car = 45 min**, **Scooter = 30 min**, **Refresher = 60 min**.
- Instructor shift validation and optional woman-instructor preference matching.
- **Cancellation `< 3 hours` before lesson consumes 1 lesson credit** (`Enrollment.lessonsUsed` incremented atomically).
- Completion marks `creditConsumed = true` and increments `lessonsUsed` once.
- Automatic `IN_APP` `BookingReminder` creation for both learner and instructor.

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/lessons/reminders/upcoming` | Authenticated | Pending reminders for the signed-in user |
| `GET` | `/api/lessons/availability` | `ADMIN`, `STAFF`, `LEARNER` | Free instructors & vehicles for a time slot (`?enrollmentId` or `?vehicleType`, `?scheduledStart`, `?durationMinutes`, `?womanInstructorOnly`) |
| `GET` | `/api/lessons` | Authenticated | RBAC-scoped lessons (`?page`, `?limit`, `?date`, `?status`, `?instructorId`, `?vehicleId`, `?learnerId`) |
| `POST` | `/api/lessons` | `ADMIN`, `STAFF`, `LEARNER` | Book lesson (supports auto-assignment & explicit instructor/vehicle selection) |
| `PATCH` | `/api/lessons/:id/reschedule` | `ADMIN`, `STAFF`, `LEARNER` | Reschedule upcoming lesson with full conflict & shift validation |
| `PATCH` | `/api/lessons/:id/cancel` | `ADMIN`, `STAFF`, `LEARNER` | Cancel lesson (applies `< 3h` credit rule and dismisses pending reminders) |
| `PATCH` | `/api/lessons/:id/complete` | `ADMIN`, `STAFF`, `INSTRUCTOR` | Mark lesson completed and increment `lessonsUsed` atomically |

---

## Progress & Skill Assessments (`/api/progress`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/progress/parent/:shareToken` | Public (unguessable token) | Read-only parent view (enrollments, skills, feedback, theory history — zero private documents) |
| `GET` | `/api/progress/me` | `LEARNER` | Own progress summary, skill averages, feedback, and theory attempts |
| `GET` | `/api/progress/learners/:learnerId` | `ADMIN`, `STAFF`, assigned `INSTRUCTOR`, owning `LEARNER` | Learner progress summary (enforces assignment/ownership) |
| `PUT` | `/api/progress/lessons/:lessonId/assessment` | `ADMIN`, `STAFF`, assigned `INSTRUCTOR` | Save/update 7-skill ratings (`1–5`), computed `overallScore`, `readyForTest`, `feedback`, `homework` |
| `PATCH` | `/api/progress/learners/:learnerId/parent-access` | `ADMIN`, `STAFF`, owning `LEARNER` | Enable/disable or regenerate parent share link token |

---

## Theory Practice Tests (`/api/theory`)

Quiz responses **never** include `correctIndex` or `explanation`. Grading runs strictly server-side with automatic percentage calculation and a **70% pass threshold**.

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/theory/questions` | Authenticated | Fetch shuffled active MCQ questions (`?category`, `?limit`) without answers |
| `POST` | `/api/theory/submit` | `LEARNER` | Grade answers server-side, persist `TheoryTestAttempt`, return score, pass/fail, and explanations |
| `GET` | `/api/theory/attempts/me` | `LEARNER` | Recent theory test attempt history |

---

## Licences & RTO Tests (`/api/licences`)

Enforced business rules:
- **6-month expiry**: `expiryDate` automatically defaults to `issueDate + 6 months`.
- **Expiry alerts**: Flags `EXPIRED` and `EXPIRING_SOON` (`<= 30 days`).
- **30-day waiting rule**: Cannot schedule a driving test earlier than 30 days after `issueDate` (`400 LL_WAIT_PERIOD_NOT_MET`).
- **Verified LL required**: Must be `VERIFIED` before scheduling a test (`400 LICENCE_NOT_VERIFIED`).
- **Practice vehicle allocation**: Automatically allocates the learner's most recent practice vehicle when `AVAILABLE`.

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/licences` | `ADMIN`, `STAFF`, `LEARNER` | List learner's licences (`?learnerId`, `?alertOnly=true`) with expiry & 30-day eligibility flags |
| `POST` | `/api/licences` | `ADMIN`, `STAFF` | Create/update learner's licence (auto 6-month expiry) |
| `PATCH` | `/api/licences/:id/verify` | `ADMIN`, `STAFF` | Mark licence `VERIFIED`, `REJECTED`, or `PENDING` |
| `GET` | `/api/licences/tests` | `ADMIN`, `STAFF`, `LEARNER` | List scheduled/completed RTO tests |
| `POST` | `/api/licences/tests` | `ADMIN`, `STAFF` | Schedule RTO driving test or retest (`previousTestId` increments `attemptNumber`) |
| `PATCH` | `/api/licences/tests/:id/result` | `ADMIN`, `STAFF` | Record `PASSED`, `FAILED`, `ABSENT`, or `CANCELLED` |
| `POST` | `/api/licences/enrollments/:enrollmentId/extra-lessons` | `ADMIN`, `STAFF` | Add extra lesson credits to an enrollment |

---

## Finance (`/api/finance`)

Government licence fees (`GOVT_LICENCE_FEE`) are tracked **separately** from taxable school fees and carry **0% GST** on invoices.

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/finance/payments` | `ADMIN`, `STAFF`, `LEARNER` | List payments (`LEARNER` scoped to own) + school vs. govt totals |
| `POST` | `/api/finance/payments` | `ADMIN`, `STAFF` | Record partial/full payment (`CASH`, `CARD`, `UPI`, `BANK_TRANSFER`) |
| `GET` | `/api/finance/balances` | `ADMIN`, `STAFF`, `LEARNER` | Dynamic outstanding balance per enrollment + separate govt fees paid |
| `GET` | `/api/finance/invoices` | `ADMIN`, `STAFF`, `LEARNER` | List GST invoices |
| `POST` | `/api/finance/invoices` | `ADMIN`, `STAFF` | Generate GST invoice (CGST + SGST on taxable fee, separate GST-exempt govt fee) |
| `GET` | `/api/finance/payroll` | `ADMIN` | List instructor payroll records |
| `POST` | `/api/finance/payroll` | `ADMIN` | Save/pay monthly payroll (auto-logs `SALARY` expense when `PAID`) |
| `GET` | `/api/finance/expenses` | `ADMIN` | List school & fleet expenses |
| `POST` | `/api/finance/expenses` | `ADMIN` | Record manual expense |

---

## Fleet Operations (`/api/fleet`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/fleet/overview` | `ADMIN`, `STAFF`, `INSTRUCTOR` | Service logs, fuel, fines, driving logs, breakdowns & 30-day insurance/service alerts |
| `POST` | `/api/fleet/services` | `ADMIN`, `STAFF` | Log vehicle service (updates odometer/service dates & logs `SERVICE` expense) |
| `POST` | `/api/fleet/fuel` | `ADMIN`, `STAFF`, `INSTRUCTOR` | Log fuel fill (updates odometer & logs `FUEL` expense) |
| `POST` | `/api/fleet/fines` | `ADMIN`, `STAFF` | Record traffic fine / challan |
| `PATCH` | `/api/fleet/fines/:id` | `ADMIN`, `STAFF` | Update fine status (`PAID` auto-logs `FINE` expense) |
| `POST` | `/api/fleet/driving-logs` | `ADMIN`, `STAFF`, `INSTRUCTOR` | Record instructor-to-vehicle driving session |
| `POST` | `/api/fleet/breakdowns` | `ADMIN`, `STAFF`, `INSTRUCTOR` | Report breakdown & mark vehicle `BREAKDOWN` |
| `POST` | `/api/fleet/breakdowns/:id/reassign` | `ADMIN`, `STAFF` | Reassign upcoming lessons to conflict-free available vehicles of matching type |
| `PATCH` | `/api/fleet/breakdowns/:id` | `ADMIN`, `STAFF` | Update breakdown status (`RESOLVED` restores vehicle `AVAILABLE`) |

---

## Analytics & Reports (`/api/analytics`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/analytics/dashboard` | `ADMIN` | KPIs, daily/weekly/monthly revenue, course-wise revenue, running costs, 1st-attempt pass %, conversion rate & instructor performance |
| `GET` | `/api/analytics/export?type=...` | `ADMIN` | Export CSV report (`revenue`, `learners`, `fleet`, `enquiries`) |
