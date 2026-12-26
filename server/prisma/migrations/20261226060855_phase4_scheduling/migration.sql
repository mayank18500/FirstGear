-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('CAR', 'SCOOTER');

-- CreateEnum
CREATE TYPE "VehicleStatus" AS ENUM ('AVAILABLE', 'MAINTENANCE', 'BREAKDOWN', 'RETIRED');

-- CreateEnum
CREATE TYPE "TransmissionType" AS ENUM ('MANUAL', 'AUTOMATIC');

-- CreateEnum
CREATE TYPE "LessonStatus" AS ENUM ('SCHEDULED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW');

-- CreateEnum
CREATE TYPE "ReminderChannel" AS ENUM ('IN_APP', 'EMAIL', 'SMS', 'WHATSAPP');

-- CreateEnum
CREATE TYPE "ReminderStatus" AS ENUM ('PENDING', 'SENT', 'DISMISSED');

-- CreateTable
CREATE TABLE "vehicles" (
    "id" TEXT NOT NULL,
    "vehicle_code" TEXT NOT NULL,
    "registration_number" TEXT NOT NULL,
    "vehicle_type" "VehicleType" NOT NULL,
    "make" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "year" INTEGER,
    "color" TEXT,
    "transmission" "TransmissionType" NOT NULL DEFAULT 'MANUAL',
    "has_dual_control" BOOLEAN NOT NULL DEFAULT false,
    "fuel_type" TEXT NOT NULL DEFAULT 'Petrol',
    "status" "VehicleStatus" NOT NULL DEFAULT 'AVAILABLE',
    "insurance_expiry" DATE,
    "last_service_date" DATE,
    "next_service_due" DATE,
    "odometer_km" INTEGER NOT NULL DEFAULT 0,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "vehicles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lessons" (
    "id" TEXT NOT NULL,
    "lesson_code" TEXT NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "instructor_id" TEXT NOT NULL,
    "vehicle_id" TEXT NOT NULL,
    "scheduled_start" TIMESTAMPTZ(3) NOT NULL,
    "scheduled_end" TIMESTAMPTZ(3) NOT NULL,
    "duration_minutes" INTEGER NOT NULL,
    "status" "LessonStatus" NOT NULL DEFAULT 'SCHEDULED',
    "home_pickup" BOOLEAN NOT NULL DEFAULT false,
    "pickup_address" TEXT,
    "woman_instructor_requested" BOOLEAN NOT NULL DEFAULT false,
    "credit_consumed" BOOLEAN NOT NULL DEFAULT false,
    "cancelled_at" TIMESTAMP(3),
    "cancel_reason" TEXT,
    "cancelled_by_id" TEXT,
    "completed_at" TIMESTAMP(3),
    "rescheduled_from_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lessons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_reminders" (
    "id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "recipient_user_id" TEXT NOT NULL,
    "channel" "ReminderChannel" NOT NULL DEFAULT 'IN_APP',
    "scheduled_for" TIMESTAMPTZ(3) NOT NULL,
    "message" TEXT NOT NULL,
    "status" "ReminderStatus" NOT NULL DEFAULT 'PENDING',
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_reminders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_vehicle_code_key" ON "vehicles"("vehicle_code");

-- CreateIndex
CREATE UNIQUE INDEX "vehicles_registration_number_key" ON "vehicles"("registration_number");

-- CreateIndex
CREATE INDEX "vehicles_vehicle_type_idx" ON "vehicles"("vehicle_type");

-- CreateIndex
CREATE INDEX "vehicles_status_idx" ON "vehicles"("status");

-- CreateIndex
CREATE INDEX "vehicles_is_active_idx" ON "vehicles"("is_active");

-- CreateIndex
CREATE UNIQUE INDEX "lessons_lesson_code_key" ON "lessons"("lesson_code");

-- CreateIndex
CREATE INDEX "lessons_learner_id_scheduled_start_idx" ON "lessons"("learner_id", "scheduled_start");

-- CreateIndex
CREATE INDEX "lessons_instructor_id_scheduled_start_idx" ON "lessons"("instructor_id", "scheduled_start");

-- CreateIndex
CREATE INDEX "lessons_vehicle_id_scheduled_start_idx" ON "lessons"("vehicle_id", "scheduled_start");

-- CreateIndex
CREATE INDEX "lessons_enrollment_id_idx" ON "lessons"("enrollment_id");

-- CreateIndex
CREATE INDEX "lessons_status_idx" ON "lessons"("status");

-- CreateIndex
CREATE INDEX "booking_reminders_recipient_user_id_status_scheduled_for_idx" ON "booking_reminders"("recipient_user_id", "status", "scheduled_for");

-- CreateIndex
CREATE INDEX "booking_reminders_lesson_id_idx" ON "booking_reminders"("lesson_id");

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "learners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_vehicle_id_fkey" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lessons" ADD CONSTRAINT "lessons_cancelled_by_id_fkey" FOREIGN KEY ("cancelled_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_reminders" ADD CONSTRAINT "booking_reminders_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_reminders" ADD CONSTRAINT "booking_reminders_recipient_user_id_fkey" FOREIGN KEY ("recipient_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Phase 4: Database-level double-booking prevention using PostgreSQL btree_gist
-- Guarantees two overlapping active lessons can never exist for the same instructor or vehicle,
-- even under concurrent booking requests.
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "lessons"
  ADD CONSTRAINT "lessons_no_instructor_overlap"
  EXCLUDE USING gist (
    "instructor_id" WITH =,
    tstzrange("scheduled_start", "scheduled_end", '[)') WITH &&
  )
  WHERE ("status" IN ('SCHEDULED', 'RESCHEDULED', 'COMPLETED'));

ALTER TABLE "lessons"
  ADD CONSTRAINT "lessons_no_vehicle_overlap"
  EXCLUDE USING gist (
    "vehicle_id" WITH =,
    tstzrange("scheduled_start", "scheduled_end", '[)') WITH &&
  )
  WHERE ("status" IN ('SCHEDULED', 'RESCHEDULED', 'COMPLETED'));
