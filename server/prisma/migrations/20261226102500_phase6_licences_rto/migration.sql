-- CreateEnum
CREATE TYPE "LicenceVerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RtoTestResult" AS ENUM ('SCHEDULED', 'PASSED', 'FAILED', 'ABSENT', 'CANCELLED');

-- CreateTable
CREATE TABLE "learner_licences" (
    "id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "licence_number" TEXT NOT NULL,
    "vehicle_category" "VehicleCategory" NOT NULL,
    "rto_office" TEXT NOT NULL,
    "issue_date" DATE NOT NULL,
    "expiry_date" DATE NOT NULL,
    "verification_status" "LicenceVerificationStatus" NOT NULL DEFAULT 'PENDING',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "learner_licences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rto_tests" (
    "id" TEXT NOT NULL,
    "test_code" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "enrollment_id" TEXT NOT NULL,
    "learner_licence_id" TEXT NOT NULL,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "test_date" TIMESTAMPTZ(3) NOT NULL,
    "rto_office" TEXT NOT NULL,
    "allocated_vehicle_id" TEXT,
    "result" "RtoTestResult" NOT NULL DEFAULT 'SCHEDULED',
    "examiner_notes" TEXT,
    "previous_test_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rto_tests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "learner_licences_licence_number_key" ON "learner_licences"("licence_number");

-- CreateIndex
CREATE INDEX "learner_licences_expiry_date_idx" ON "learner_licences"("expiry_date");

-- CreateIndex
CREATE INDEX "learner_licences_verification_status_idx" ON "learner_licences"("verification_status");

-- CreateIndex
CREATE UNIQUE INDEX "learner_licences_learner_id_vehicle_category_key" ON "learner_licences"("learner_id", "vehicle_category");

-- CreateIndex
CREATE UNIQUE INDEX "rto_tests_test_code_key" ON "rto_tests"("test_code");

-- CreateIndex
CREATE INDEX "rto_tests_learner_id_idx" ON "rto_tests"("learner_id");

-- CreateIndex
CREATE INDEX "rto_tests_test_date_idx" ON "rto_tests"("test_date");

-- CreateIndex
CREATE INDEX "rto_tests_result_idx" ON "rto_tests"("result");

-- AddForeignKey
ALTER TABLE "learner_licences" ADD CONSTRAINT "learner_licences_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "learner_licences" ADD CONSTRAINT "learner_licences_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rto_tests" ADD CONSTRAINT "rto_tests_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "learners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rto_tests" ADD CONSTRAINT "rto_tests_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rto_tests" ADD CONSTRAINT "rto_tests_learner_licence_id_fkey" FOREIGN KEY ("learner_licence_id") REFERENCES "learner_licences"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rto_tests" ADD CONSTRAINT "rto_tests_allocated_vehicle_id_fkey" FOREIGN KEY ("allocated_vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE CASCADE;
