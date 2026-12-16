/*
  Warnings:

  - A unique constraint covering the columns `[code]` on the table `cc_batches` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `code` to the `cc_batches` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "cc_batch_instructors" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_batch_students" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_batches" ADD COLUMN     "code" VARCHAR(50) NOT NULL,
ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_exam_answers" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_exam_attempts" ADD COLUMN     "client_ip" VARCHAR(45),
ADD COLUMN     "last_heartbeat_at" TIMESTAMPTZ(3),
ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_exam_results" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_exams" ADD COLUMN     "ended_at" TIMESTAMPTZ(3),
ADD COLUMN     "published_at" TIMESTAMPTZ(3),
ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_merit_list_entries" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_merit_lists" ADD COLUMN     "error_message" TEXT,
ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_question_options" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_questions" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_refresh_tokens" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- AlterTable
ALTER TABLE "cc_users" ALTER COLUMN "id" SET DEFAULT uuid_generate_v7();

-- CreateIndex
CREATE UNIQUE INDEX "cc_batches_code_key" ON "cc_batches"("code");
