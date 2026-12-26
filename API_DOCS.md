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
