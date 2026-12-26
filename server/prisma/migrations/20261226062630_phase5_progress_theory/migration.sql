-- CreateEnum
CREATE TYPE "TheoryCategory" AS ENUM ('ROAD_SIGNS', 'TRAFFIC_RULES', 'RIGHT_OF_WAY', 'SAFETY', 'PENALTIES');

-- CreateEnum
CREATE TYPE "DifficultyLevel" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- AlterTable
ALTER TABLE "learners" ADD COLUMN     "parent_share_token" TEXT;

-- CreateTable
CREATE TABLE "lesson_assessments" (
    "id" TEXT NOT NULL,
    "lesson_id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "instructor_id" TEXT NOT NULL,
    "clutch_control" INTEGER NOT NULL,
    "steering_control" INTEGER NOT NULL,
    "braking_smoothness" INTEGER NOT NULL,
    "lane_discipline" INTEGER NOT NULL,
    "parking_skill" INTEGER NOT NULL,
    "traffic_awareness" INTEGER NOT NULL,
    "road_sign_compliance" INTEGER NOT NULL,
    "overall_score" DECIMAL(4,2) NOT NULL,
    "ready_for_test" BOOLEAN NOT NULL DEFAULT false,
    "feedback" TEXT,
    "homework" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lesson_assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theory_questions" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "category" "TheoryCategory" NOT NULL,
    "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'EASY',
    "question_text" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "correct_index" INTEGER NOT NULL,
    "explanation" TEXT NOT NULL,
    "sign_tag" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "theory_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theory_test_attempts" (
    "id" TEXT NOT NULL,
    "learner_id" TEXT NOT NULL,
    "total_questions" INTEGER NOT NULL,
    "correct_answers" INTEGER NOT NULL,
    "score_percent" DECIMAL(5,2) NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "answers" JSONB NOT NULL,
    "submitted_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "theory_test_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lesson_assessments_lesson_id_key" ON "lesson_assessments"("lesson_id");

-- CreateIndex
CREATE INDEX "lesson_assessments_learner_id_created_at_idx" ON "lesson_assessments"("learner_id", "created_at");

-- CreateIndex
CREATE INDEX "lesson_assessments_instructor_id_idx" ON "lesson_assessments"("instructor_id");

-- CreateIndex
CREATE UNIQUE INDEX "theory_questions_code_key" ON "theory_questions"("code");

-- CreateIndex
CREATE INDEX "theory_questions_category_idx" ON "theory_questions"("category");

-- CreateIndex
CREATE INDEX "theory_questions_is_active_idx" ON "theory_questions"("is_active");

-- CreateIndex
CREATE INDEX "theory_test_attempts_learner_id_submitted_at_idx" ON "theory_test_attempts"("learner_id", "submitted_at");

-- CreateIndex
CREATE UNIQUE INDEX "learners_parent_share_token_key" ON "learners"("parent_share_token");

-- AddForeignKey
ALTER TABLE "lesson_assessments" ADD CONSTRAINT "lesson_assessments_lesson_id_fkey" FOREIGN KEY ("lesson_id") REFERENCES "lessons"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_assessments" ADD CONSTRAINT "lesson_assessments_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lesson_assessments" ADD CONSTRAINT "lesson_assessments_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "instructors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "theory_test_attempts" ADD CONSTRAINT "theory_test_attempts_learner_id_fkey" FOREIGN KEY ("learner_id") REFERENCES "learners"("id") ON DELETE CASCADE ON UPDATE CASCADE;
