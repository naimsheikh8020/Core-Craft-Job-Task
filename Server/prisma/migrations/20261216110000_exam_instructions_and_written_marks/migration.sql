ALTER TABLE "cc_exams"
ADD COLUMN "instructions" TEXT,
ADD COLUMN "passing_marks" DECIMAL(10,2) NOT NULL DEFAULT 0;

ALTER TABLE "cc_exam_answers"
ADD COLUMN "awarded_marks" DECIMAL(10,2);
