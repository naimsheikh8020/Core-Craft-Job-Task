export type UserRole = "ADMIN" | "INSTRUCTOR" | "STUDENT";

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt?: string;
}

export type JsonRecord = Record<string, unknown>;

export interface DashboardData extends JsonRecord {
  totalStudents?: number;
  totalInstructors?: number;
  totalBatches?: number;
  activeExams?: number | JsonRecord[];
  completedExams?: number;
  pendingEvaluations?: number;
  upcomingExams?: Exam[];
  batches?: Batch[];
  enrolledBatches?: Batch[];
  recentActivities?: JsonRecord[];
  recentResults?: JsonRecord[];
  liveExams?: LiveExamSummary[];
  academicPerformance?: JsonRecord;
}

export interface ExamQuestion {
  id: string;
  questionText: string;
  questionType: "MCQ" | "WRITTEN";
  marks: number | string;
  position: number;
  negativeMarks?: number | string;
  options: { id: string; optionText: string; position: number; isCorrect?: boolean }[];
}

export interface Exam extends JsonRecord {
  id: string;
  title: string;
  description?: string | null;
  instructions?: string | null;
  status: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  totalMarks: number | string;
  passingMarks: number | string;
  batch: { id: string; name: string; code: string };
  questions?: ExamQuestion[];
  publishedAt?: string | null;
}

export interface LiveExamSummary extends Exam {
  joinedCount: number;
  connectedCount: number;
  participatingCount: number;
  submittedCount: number;
}

export interface Batch extends JsonRecord {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  status: string;
  students?: { student: { id: string; name: string; email: string; isActive: boolean } }[];
  instructors?: { instructor: { id: string; name: string; email: string } }[];
  _count?: { students: number; instructors: number; exams: number };
}

export interface AttemptAnswer {
  id?: string;
  questionId: string;
  selectedOptionId?: string | null;
  writtenAnswer?: string | null;
  version?: number;
}

export interface Attempt extends JsonRecord {
  id: string;
  status: string;
  expiresAt: string;
  remainingSeconds?: number;
  submittedAt?: string | null;
  exam: Exam;
  answers: AttemptAnswer[];
}

export interface AnswerValue {
  selectedOptionId?: string | null;
  writtenAnswer?: string | null;
}

export interface Notice {
  type: "success" | "error" | "info";
  message: string;
}

export interface PaginatedMeta {
  totalPages?: number;
  total?: number;
  page?: number;
}