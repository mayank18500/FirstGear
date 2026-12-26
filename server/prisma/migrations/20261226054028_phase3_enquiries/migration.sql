-- CreateEnum
CREATE TYPE "EnquiryStatus" AS ENUM ('NEW', 'CONTACTED', 'FOLLOW_UP', 'CONVERTED', 'LOST');

-- CreateEnum
CREATE TYPE "EnquirySource" AS ENUM ('WALK_IN', 'PHONE', 'WHATSAPP', 'WEBSITE', 'REFERRAL', 'OTHER');

-- CreateTable
CREATE TABLE "enquiries" (
    "id" TEXT NOT NULL,
    "enquiry_code" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT,
    "phone" TEXT NOT NULL,
    "source" "EnquirySource" NOT NULL DEFAULT 'WALK_IN',
    "status" "EnquiryStatus" NOT NULL DEFAULT 'NEW',
    "interested_course_id" TEXT,
    "prefers_home_pickup" BOOLEAN NOT NULL DEFAULT false,
    "prefers_woman_instructor" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "follow_up_date" DATE,
    "assigned_to_id" TEXT,
    "converted_learner_id" TEXT,
    "converted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "enquiries_enquiry_code_key" ON "enquiries"("enquiry_code");

-- CreateIndex
CREATE UNIQUE INDEX "enquiries_converted_learner_id_key" ON "enquiries"("converted_learner_id");

-- CreateIndex
CREATE INDEX "enquiries_status_idx" ON "enquiries"("status");

-- CreateIndex
CREATE INDEX "enquiries_phone_idx" ON "enquiries"("phone");

-- CreateIndex
CREATE INDEX "enquiries_created_at_idx" ON "enquiries"("created_at");

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_interested_course_id_fkey" FOREIGN KEY ("interested_course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_converted_learner_id_fkey" FOREIGN KEY ("converted_learner_id") REFERENCES "learners"("id") ON DELETE SET NULL ON UPDATE CASCADE;
