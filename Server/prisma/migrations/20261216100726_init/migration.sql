-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'INSTRUCTOR', 'STUDENT');

-- CreateEnum
CREATE TYPE "BatchStatus" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "EnrollmentStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ExamStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'LIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "QuestionType" AS ENUM ('MCQ', 'WRITTEN');

-- CreateEnum
CREATE TYPE "AttemptStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED');

-- CreateEnum
CREATE TYPE "ProctorEventType" AS ENUM ('TAB_SWITCH', 'WINDOW_BLUR', 'MULTIPLE_LOGIN', 'DISCONNECTED', 'RECONNECTED', 'FULLSCREEN_EXIT', 'COPY_ATTEMPT', 'PASTE_ATTEMPT');

-- CreateEnum
CREATE TYPE "MeritListStatus" AS ENUM ('GENERATING', 'PUBLISHED', 'FAILED');

-- CreateTable
CREATE TABLE "cc_users" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "email" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'STUDENT',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cc_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(255) NOT NULL,
    "family_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cc_refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_batches" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "start_date" TIMESTAMPTZ(3),
    "end_date" TIMESTAMPTZ(3),
    "status" "BatchStatus" NOT NULL DEFAULT 'DRAFT',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cc_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_batch_students" (
    "id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "enrolled_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cc_batch_students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_batch_instructors" (
    "id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "instructor_id" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cc_batch_instructors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_exams" (
    "id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "start_time" TIMESTAMPTZ(3) NOT NULL,
    "end_time" TIMESTAMPTZ(3) NOT NULL,
    "duration_seconds" INTEGER NOT NULL,
    "total_marks" DECIMAL(10,2) NOT NULL,
    "status" "ExamStatus" NOT NULL DEFAULT 'DRAFT',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cc_exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_questions" (
    "id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "question_text" TEXT NOT NULL,
    "question_type" "QuestionType" NOT NULL,
    "marks" DECIMAL(10,2) NOT NULL,
    "negative_marks" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "position" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cc_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_question_options" (
    "id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "option_text" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "is_correct" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "cc_question_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_exam_attempts" (
    "id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "started_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "submitted_at" TIMESTAMPTZ(3),
    "status" "AttemptStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cc_exam_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_exam_answers" (
    "id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "question_id" UUID NOT NULL,
    "selected_option_id" UUID,
    "written_answer" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cc_exam_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_proctor_events" (
    "id" BIGSERIAL NOT NULL,
    "attempt_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "event_type" "ProctorEventType" NOT NULL,
    "ip_address" VARCHAR(45),
    "metadata" JSONB,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cc_proctor_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_exam_results" (
    "id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "attempt_id" UUID NOT NULL,
    "obtained_marks" DECIMAL(10,2) NOT NULL,
    "total_marks" DECIMAL(10,2) NOT NULL,
    "percentage" DECIMAL(5,2) NOT NULL,
    "rank" INTEGER,
    "evaluated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cc_exam_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_merit_lists" (
    "id" UUID NOT NULL,
    "exam_id" UUID NOT NULL,
    "status" "MeritListStatus" NOT NULL DEFAULT 'GENERATING',
    "generated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_at" TIMESTAMPTZ(3),

    CONSTRAINT "cc_merit_lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cc_merit_list_entries" (
    "id" UUID NOT NULL,
    "merit_list_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "rank" INTEGER NOT NULL,
    "score" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "cc_merit_list_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "cc_users_email_key" ON "cc_users"("email");

-- CreateIndex
CREATE INDEX "cc_users_role_is_active_idx" ON "cc_users"("role", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "cc_refresh_tokens_token_hash_key" ON "cc_refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "cc_refresh_tokens_user_id_idx" ON "cc_refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "cc_refresh_tokens_family_id_idx" ON "cc_refresh_tokens"("family_id");

-- CreateIndex
CREATE INDEX "cc_refresh_tokens_expires_at_idx" ON "cc_refresh_tokens"("expires_at");

-- CreateIndex
CREATE INDEX "cc_batches_status_idx" ON "cc_batches"("status");

-- CreateIndex
CREATE INDEX "cc_batches_created_by_idx" ON "cc_batches"("created_by");

-- CreateIndex
CREATE INDEX "cc_batch_students_student_id_idx" ON "cc_batch_students"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_batch_students_batch_id_student_id_key" ON "cc_batch_students"("batch_id", "student_id");

-- CreateIndex
CREATE INDEX "cc_batch_instructors_instructor_id_idx" ON "cc_batch_instructors"("instructor_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_batch_instructors_batch_id_instructor_id_key" ON "cc_batch_instructors"("batch_id", "instructor_id");

-- CreateIndex
CREATE INDEX "cc_exams_batch_id_status_idx" ON "cc_exams"("batch_id", "status");

-- CreateIndex
CREATE INDEX "cc_exams_start_time_end_time_idx" ON "cc_exams"("start_time", "end_time");

-- CreateIndex
CREATE INDEX "cc_exams_created_by_idx" ON "cc_exams"("created_by");

-- CreateIndex
CREATE INDEX "cc_questions_exam_id_idx" ON "cc_questions"("exam_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_questions_exam_id_position_key" ON "cc_questions"("exam_id", "position");

-- CreateIndex
CREATE INDEX "cc_question_options_question_id_idx" ON "cc_question_options"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_question_options_question_id_position_key" ON "cc_question_options"("question_id", "position");

-- CreateIndex
CREATE INDEX "cc_exam_attempts_student_id_status_idx" ON "cc_exam_attempts"("student_id", "status");

-- CreateIndex
CREATE INDEX "cc_exam_attempts_status_expires_at_idx" ON "cc_exam_attempts"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "cc_exam_attempts_exam_id_student_id_key" ON "cc_exam_attempts"("exam_id", "student_id");

-- CreateIndex
CREATE INDEX "cc_exam_answers_question_id_idx" ON "cc_exam_answers"("question_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_exam_answers_attempt_id_question_id_key" ON "cc_exam_answers"("attempt_id", "question_id");

-- CreateIndex
CREATE INDEX "cc_proctor_events_attempt_id_created_at_idx" ON "cc_proctor_events"("attempt_id", "created_at");

-- CreateIndex
CREATE INDEX "cc_proctor_events_student_id_created_at_idx" ON "cc_proctor_events"("student_id", "created_at");

-- CreateIndex
CREATE INDEX "cc_proctor_events_event_type_created_at_idx" ON "cc_proctor_events"("event_type", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "cc_exam_results_attempt_id_key" ON "cc_exam_results"("attempt_id");

-- CreateIndex
CREATE INDEX "cc_exam_results_exam_id_rank_idx" ON "cc_exam_results"("exam_id", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "cc_exam_results_exam_id_student_id_key" ON "cc_exam_results"("exam_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_merit_lists_exam_id_key" ON "cc_merit_lists"("exam_id");

-- CreateIndex
CREATE INDEX "cc_merit_list_entries_student_id_idx" ON "cc_merit_list_entries"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_merit_list_entries_merit_list_id_student_id_key" ON "cc_merit_list_entries"("merit_list_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "cc_merit_list_entries_merit_list_id_rank_key" ON "cc_merit_list_entries"("merit_list_id", "rank");

-- AddForeignKey
ALTER TABLE "cc_refresh_tokens" ADD CONSTRAINT "cc_refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "cc_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_batches" ADD CONSTRAINT "cc_batches_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "cc_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_batch_students" ADD CONSTRAINT "cc_batch_students_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "cc_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_batch_students" ADD CONSTRAINT "cc_batch_students_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "cc_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_batch_instructors" ADD CONSTRAINT "cc_batch_instructors_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "cc_batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_batch_instructors" ADD CONSTRAINT "cc_batch_instructors_instructor_id_fkey" FOREIGN KEY ("instructor_id") REFERENCES "cc_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exams" ADD CONSTRAINT "cc_exams_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "cc_batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exams" ADD CONSTRAINT "cc_exams_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "cc_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_questions" ADD CONSTRAINT "cc_questions_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "cc_exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_question_options" ADD CONSTRAINT "cc_question_options_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "cc_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_attempts" ADD CONSTRAINT "cc_exam_attempts_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "cc_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_attempts" ADD CONSTRAINT "cc_exam_attempts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "cc_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_answers" ADD CONSTRAINT "cc_exam_answers_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "cc_exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_answers" ADD CONSTRAINT "cc_exam_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "cc_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_answers" ADD CONSTRAINT "cc_exam_answers_selected_option_id_fkey" FOREIGN KEY ("selected_option_id") REFERENCES "cc_question_options"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_proctor_events" ADD CONSTRAINT "cc_proctor_events_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "cc_exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_proctor_events" ADD CONSTRAINT "cc_proctor_events_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "cc_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_results" ADD CONSTRAINT "cc_exam_results_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "cc_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_results" ADD CONSTRAINT "cc_exam_results_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "cc_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_exam_results" ADD CONSTRAINT "cc_exam_results_attempt_id_fkey" FOREIGN KEY ("attempt_id") REFERENCES "cc_exam_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_merit_lists" ADD CONSTRAINT "cc_merit_lists_exam_id_fkey" FOREIGN KEY ("exam_id") REFERENCES "cc_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_merit_list_entries" ADD CONSTRAINT "cc_merit_list_entries_merit_list_id_fkey" FOREIGN KEY ("merit_list_id") REFERENCES "cc_merit_lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cc_merit_list_entries" ADD CONSTRAINT "cc_merit_list_entries_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "cc_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
