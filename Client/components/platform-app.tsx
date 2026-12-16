"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { io, Socket } from "socket.io-client";
import AuthScreen from "./auth-screen";
import {
  apiRequest,
  jsonBody,
  User,
  UserRole,
} from "../lib/api";

type JsonRecord = Record<string, unknown>;

interface DashboardData extends JsonRecord {
  totalStudents?: number;
  totalInstructors?: number;
  totalBatches?: number;
  activeExams?: number | JsonRecord[];
  completedExams?: number;
  upcomingExams?: JsonRecord[];
  batches?: JsonRecord[];
  enrolledBatches?: JsonRecord[];
  recentActivities?: JsonRecord[];
  recentResults?: JsonRecord[];
  liveExams?: LiveExamSummary[];
  academicPerformance?: JsonRecord;
}

interface ExamQuestion {
  id: string;
  questionText: string;
  questionType: "MCQ" | "WRITTEN";
  marks: number | string;
  position: number;
  negativeMarks?: number | string;
  options: { id: string; optionText: string; position: number; isCorrect?: boolean }[];
}

interface Exam extends JsonRecord {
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
}

interface LiveExamSummary extends Exam {
  joinedCount: number;
  connectedCount: number;
  participatingCount: number;
  submittedCount: number;
}

interface Batch extends JsonRecord {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  status: string;
  students?: {
    student: { id: string; name: string; email: string; isActive: boolean };
  }[];
  instructors?: {
    instructor: { id: string; name: string; email: string };
  }[];
  _count?: { students: number; instructors: number; exams: number };
}

interface Attempt extends JsonRecord {
  id: string;
  status: string;
  expiresAt: string;
  remainingSeconds?: number;
  submittedAt?: string | null;
  exam: Exam;
  answers: {
    id?: string;
    questionId: string;
    selectedOptionId?: string | null;
    writtenAnswer?: string | null;
    version?: number;
  }[];
}

interface Notice {
  type: "success" | "error" | "info";
  message: string;
}

const navigation: Record<UserRole, { id: string; label: string }[]> = {
  ADMIN: [
    { id: "overview", label: "Overview" },
    { id: "batches", label: "Batches" },
    { id: "exams", label: "Examinations" },
    { id: "users", label: "People" },
  ],
  INSTRUCTOR: [
    { id: "overview", label: "Overview" },
    { id: "batches", label: "My batches" },
    { id: "exams", label: "Examinations" },
  ],
  STUDENT: [
    { id: "overview", label: "Overview" },
    { id: "batches", label: "My classes" },
    { id: "exams", label: "Examinations" },
    { id: "attempts", label: "Exam history" },
    { id: "results", label: "My results" },
  ],
};

const formatDate = (value: unknown) =>
  value
    ? new Date(String(value)).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "—";

function toInputDate(value: Date) {
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>;
}

function Metric({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <Card className="metric">
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      {hint && <span className="muted small">{hint}</span>}
    </Card>
  );
}

function StatusPill({ value }: { value: string }) {
  return <span className={`status-pill status-${value.toLowerCase()}`}>{value.replaceAll("_", " ")}</span>;
}

export default function PlatformApp() {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [view, setView] = useState("overview");
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [assignableUsers, setAssignableUsers] = useState<User[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<JsonRecord[]>([]);
  const [results, setResults] = useState<JsonRecord[]>([]);
  const [meritList, setMeritList] = useState<JsonRecord | null>(null);
  const [selectedBatch, setSelectedBatch] = useState<Batch | null>(null);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [monitoring, setMonitoring] = useState<JsonRecord | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [batchPage, setBatchPage] = useState(1);
  const [batchPages, setBatchPages] = useState(1);
  const [userPage, setUserPage] = useState(1);
  const [userPages, setUserPages] = useState(1);
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState("");
  const [examPage, setExamPage] = useState(1);
  const [examPages, setExamPages] = useState(1);
  const [answerValues, setAnswerValues] = useState<
    Record<string, { selectedOptionId?: string | null; writtenAnswer?: string | null }>
  >({});
  const [syncStatus, setSyncStatus] = useState("Saved");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [newBatch, setNewBatch] = useState({
    name: "",
    code: "",
    description: "",
    status: "ACTIVE",
  });
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "INSTRUCTOR" as "INSTRUCTOR" | "STUDENT",
  });
  const [newExam, setNewExam] = useState({
    title: "",
    batchId: "",
    description: "",
    instructions: "",
    startTime: "",
    endTime: "",
    durationSeconds: 3600,
    totalMarks: 100,
    passingMarks: 40,
  });
  const [questionForm, setQuestionForm] = useState({
    questionText: "",
    questionType: "MCQ" as "MCQ" | "WRITTEN",
    marks: 1,
    negativeMarks: 0,
    options: [
      { optionText: "", isCorrect: true },
      { optionText: "", isCorrect: false },
      { optionText: "", isCorrect: false },
      { optionText: "", isCorrect: false },
    ],
  });
  const socketRef = useRef<Socket | null>(null);
  const answerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedAnswers = useRef<string | null>(null);
  const pendingAnswersRef = useRef<
    Record<string, {
      questionId: string;
      selectedOptionId?: string | null;
      writtenAnswer?: string | null;
      clientRevision: number;
    }>
  >({});
  const answerRevisionRef = useRef(0);
  const submissionInProgressRef = useRef(false);
  const attemptRef = useRef(attempt);
  const viewRef = useRef(view);
  const selectedExamRef = useRef(selectedExam);
  const userRef = useRef(user);
  attemptRef.current = attempt;
  viewRef.current = view;
  selectedExamRef.current = selectedExam;
  userRef.current = user;

  const selectedExamId = selectedExam?.id;
  const currentRole = user?.role;

  const announce = useCallback((type: Notice["type"], message: string) => {
    setNotice({ type, message });
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = setTimeout(() => setNotice(null), 5000);
  }, []);

  const run = useCallback(
    async <T,>(
      action: () => Promise<T>,
      successMessage?: string,
    ): Promise<T | null> => {
      setBusy(true);
      try {
        const result = await action();
        if (successMessage) announce("success", successMessage);
        return result;
      } catch (error) {
        announce("error", error instanceof Error ? error.message : "Request failed.");
        return null;
      } finally {
        setBusy(false);
      }
    },
    [announce],
  );

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    const { data } = await apiRequest<DashboardData>("/dashboard");
    setDashboard(data);
  }, [user]);

  const loadBatches = useCallback(async () => {
    const params = new URLSearchParams({ page: String(batchPage), pageSize: "20" });
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    const { data, meta } = await apiRequest<Batch[]>(`/batches?${params}`);
    setBatches(data);
    setBatchPages(Number(meta?.totalPages || 1));
  }, [search, statusFilter, batchPage]);

  const loadUsers = useCallback(async () => {
    const params = new URLSearchParams({ page: String(userPage), pageSize: "20" });
    if (search.trim()) params.set("search", search.trim());
    if (userRoleFilter) params.set("role", userRoleFilter);
    if (userStatusFilter) params.set("isActive", userStatusFilter);
    const { data, meta } = await apiRequest<User[]>(`/admin/users?${params}`);
    setUsers(data);
    setUserPages(Number(meta?.totalPages || 1));
  }, [search, userPage, userRoleFilter, userStatusFilter]);

  const loadExams = useCallback(async () => {
    const params = new URLSearchParams({ page: String(examPage), pageSize: "20" });
    if (search.trim()) params.set("search", search.trim());
    if (statusFilter) params.set("status", statusFilter);
    const { data, meta } = await apiRequest<Exam[]>(`/exams?${params}`);
    setExams(data);
    setExamPages(Number(meta?.totalPages || 1));
  }, [search, statusFilter, examPage]);

  const loadAttempts = useCallback(async () => {
    const { data } = await apiRequest<JsonRecord[]>("/submissions/mine");
    setAttempts(data);
  }, []);

  const loadResults = useCallback(async () => {
    const { data } = await apiRequest<JsonRecord[]>("/results/mine");
    setResults(data);
  }, []);

  const reload = useCallback(async () => {
    try {
      if (!user) return;
      const requests: Promise<unknown>[] = [];
      if (view === "overview") requests.push(loadDashboard());
      if (view === "batches") requests.push(loadBatches());
      if (view === "exams") requests.push(loadExams());
      if (view === "users" && user.role === "ADMIN") requests.push(loadUsers());
      if (view === "attempts" && user.role === "STUDENT") requests.push(loadAttempts());
      if (view === "results" && user.role === "STUDENT") requests.push(loadResults());
      if (view === "exam-detail" && selectedExam) {
        requests.push(
          apiRequest<Exam>(`/exams/${selectedExam.id}`).then(({ data }) => {
            setSelectedExam(data);
          })
        );
      }
      await Promise.all(requests);
    } catch (error) {
      announce("error", error instanceof Error ? error.message : "Could not load workspace data.");
    }
  }, [
    announce,
    loadAttempts,
    loadBatches,
    loadDashboard,
    loadExams,
    loadResults,
    loadUsers,
    selectedExam,
    user,
    view,
  ]);

  const loadMonitoring = useCallback(async (examId: string) => {
    const { data } = await apiRequest<JsonRecord>(`/exams/${examId}/monitoring`);
    setMonitoring(data);
  }, []);

  function changeSearch(value: string) {
    setSearch(value);
    setBatchPage(1);
    setUserPage(1);
    setExamPage(1);
  }

  function changeStatusFilter(value: string) {
    setStatusFilter(value);
    setBatchPage(1);
    setExamPage(1);
  }

  useEffect(() => {
    let active = true;
    apiRequest<User>("/auth/me")
      .then(({ data }) => {
        if (active) setUser(data);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setBooting(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (booting || newExam.startTime) return;
    const timer = setTimeout(() => {
      const start = Date.now() + 60 * 60 * 1000;
      setNewExam((current) => ({
        ...current,
        startTime: toInputDate(new Date(start)),
        endTime: toInputDate(new Date(start + 60 * 60 * 1000)),
      }));
    }, 0);
    return () => clearTimeout(timer);
  }, [booting, newExam.startTime]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      void loadDashboard().catch((error: unknown) =>
        announce("error", error instanceof Error ? error.message : "Could not load the dashboard.")
      );
    }, 0);
    return () => clearTimeout(timer);
  }, [user, loadDashboard, announce]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (view === "batches") void loadBatches().catch((error: unknown) => announce("error", error instanceof Error ? error.message : "Could not load batches."));
      if (view === "users" && user?.role === "ADMIN") void loadUsers().catch((error: unknown) => announce("error", error instanceof Error ? error.message : "Could not load users."));
      if (view === "exams") void loadExams().catch((error: unknown) => announce("error", error instanceof Error ? error.message : "Could not load examinations."));
      if (view === "attempts" && user?.role === "STUDENT") void loadAttempts().catch((error: unknown) => announce("error", error instanceof Error ? error.message : "Could not load history."));
      if (view === "results" && user?.role === "STUDENT") void loadResults().catch((error: unknown) => announce("error", error instanceof Error ? error.message : "Could not load results."));
    }, 0);
    return () => clearTimeout(timer);
  }, [view, user, loadBatches, loadUsers, loadExams, loadAttempts, loadResults, announce]);

  useEffect(() => {
    if (!user) return;
    const socket = io(
      process.env.NEXT_PUBLIC_SOCKET_URL ||
        apiRequestSocketUrl(),
      { withCredentials: true, transports: ["websocket", "polling"] },
    );
    socketRef.current = socket;
    socket.on("connect_error", (error) => {
      if (attemptRef.current?.status === "IN_PROGRESS" || viewRef.current === "monitoring") {
        announce("error", `Live connection unavailable: ${error.message}`);
      }
    });
    socket.on("connect", () => {
      const activeAttempt = attemptRef.current;
      if (activeAttempt?.status === "IN_PROGRESS") {
        socket.emit("cc:attempt:join", { attemptId: activeAttempt.id });
        if (Object.keys(pendingAnswersRef.current).length) {
          void syncPendingAnswers(activeAttempt.id).catch((error: unknown) => {
            setSyncStatus("Retry needed");
            announce("error", error instanceof Error ? error.message : "Pending answers could not be synchronized.");
          });
        }
      }
    });
    socket.on("cc:sync_ack", (payload: { questionId?: string; clientRevision?: number }) => {
      const current = payload.questionId
        ? pendingAnswersRef.current[payload.questionId]
        : undefined;
      if (current && current.clientRevision === payload.clientRevision) {
        delete pendingAnswersRef.current[current.questionId];
      }
      if (Object.keys(pendingAnswersRef.current).length === 0) setSyncStatus("Saved");
    });
    socket.on("cc:sync_error", (payload: { message?: string }) => {
      setSyncStatus("Retry needed");
      announce("error", payload.message || "Answer sync failed.");
    });
    socket.on("cc:exam_live", (exam: Exam) => {
      if (userRef.current?.role !== "STUDENT") return;
      setDashboard((current) => current
        ? {
            ...current,
            liveExams: [
              {
                ...exam,
                joinedCount: current.liveExams?.find((item) => item.id === exam.id)?.joinedCount ?? 0,
                connectedCount: current.liveExams?.find((item) => item.id === exam.id)?.connectedCount ?? 0,
                participatingCount: current.liveExams?.find((item) => item.id === exam.id)?.participatingCount ?? 0,
                submittedCount: current.liveExams?.find((item) => item.id === exam.id)?.submittedCount ?? 0,
              },
              ...(current.liveExams || []).filter((item) => item.id !== exam.id),
            ],
          }
        : current);
      setExams((current) => [
        exam,
        ...current.filter((item) => item.id !== exam.id),
      ]);
      setSelectedExam((current) => current?.id === exam.id
        ? { ...current, ...exam }
        : current);
      announce("info", `${exam.title} is now live.`);
    });
    socket.on("cc:exam_completed", (update: {
      examId: string;
      title?: string;
      status: string;
      endTime: string;
      endedAt: string;
    }) => {
      if (userRef.current?.role === "STUDENT") return;
      const completedExam = {
        status: update.status,
        endTime: update.endTime,
        endedAt: update.endedAt,
      };
      setExams((current) =>
        current.map((exam) =>
          exam.id === update.examId ? { ...exam, ...completedExam } : exam
        )
      );
      setSelectedExam((current) =>
        current?.id === update.examId ? { ...current, ...completedExam } : current
      );
      if (viewRef.current === "overview") {
        void loadDashboard().catch((error: unknown) =>
          announce("error", error instanceof Error ? error.message : "Could not refresh the dashboard.")
        );
      }
      if (viewRef.current === "monitoring") {
        void loadMonitoring(update.examId).catch((error: unknown) =>
          announce("error", error instanceof Error ? error.message : "Could not refresh exam monitoring.")
        );
      }
      announce("info", `${update.title || "The exam"} has ended.`);
    });
    socket.on("cc:results_published", (payload: { title?: string }) => {
      if (userRef.current?.role !== "STUDENT") return;
      void Promise.all([loadDashboard(), loadAttempts(), loadResults()])
        .then(() => announce("success", `${payload.title || "Exam"} results are available.`))
        .catch((error: unknown) =>
          announce("error", error instanceof Error ? error.message : "Could not refresh published results.")
        );
    });
    socket.on("cc:attempt_state", (state: Attempt) => {
      setAttempt(state);
      hydrateAnswers(state);
    });
    socket.on("cc:presence_update", (presence: JsonRecord) => {
      setMonitoring((current) => current ? mergePresence(current, presence) : current);
      if (userRef.current?.role === "INSTRUCTOR" && viewRef.current === "overview") {
        void loadDashboard().catch((error) =>
          announce("error", error instanceof Error ? error.message : "Could not refresh live exam status.")
        );
      }
    });
    socket.on("cc:proctor_alert", (event: JsonRecord) => {
      setMonitoring((current) => current ? mergeEvent(current, event) : current);
      if (userRef.current?.role !== "STUDENT") {
        announce("info", `Proctoring signal recorded: ${String(event.eventType || "activity")}`);
      }
    });
    socket.on("cc:submission_update", (update: { attemptId?: string; status?: string }) => {
      const currentUser = userRef.current;
      const currentExam = selectedExamRef.current;
      if (currentUser?.role === "STUDENT") {
        const activeAttempt = attemptRef.current;
        if (
          activeAttempt &&
          activeAttempt.id === update.attemptId &&
          activeAttempt.status === "IN_PROGRESS" &&
          ["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED"].includes(update.status || "")
        ) {
          setAttempt((current) => current ? { ...current, status: update.status || "AUTO_SUBMITTED" } : current);
          setIsSubmitting(false);
          setView("attempt-complete");
          announce("info", "Your exam has been submitted.");
          void Promise.all([loadAttempts(), loadResults()]);
        }
      } else if (currentExam) {
        void loadMonitoring(currentExam.id);
      }
      if (currentUser?.role === "INSTRUCTOR" && viewRef.current === "overview") {
        void loadDashboard().catch((error) =>
          announce("error", error instanceof Error ? error.message : "Could not refresh live exam status.")
        );
      }
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, announce, loadAttempts, loadDashboard, loadMonitoring, loadResults]);

  useEffect(() => {
    const activeAttempt = attemptRef.current;
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS") {
      return;
    }
    const tick = () => {
      const remaining = Math.max(
        0,
        Math.ceil((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000),
      );
      setSecondsLeft(remaining);
    };
    const initial = setTimeout(tick, 0);
    const interval = setInterval(tick, 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(interval);
    };
  }, [attempt?.id, attempt?.status, attempt?.expiresAt]);

  useEffect(() => {
    const activeAttempt = attemptRef.current;
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS" || !socketRef.current) return;
    socketRef.current.emit("cc:attempt:join", { attemptId: activeAttempt.id });
    const heartbeat = setInterval(() => {
      socketRef.current?.emit("cc:heartbeat", { attemptId: activeAttempt.id });
    }, 10000);
    return () => clearInterval(heartbeat);
  }, [attempt?.id, attempt?.status]);

  useEffect(() => {
    const activeAttempt = attemptRef.current;
    if (!activeAttempt || activeAttempt.status !== "IN_PROGRESS") return;
    const sendSignal = (eventType: string) => {
      socketRef.current?.emit("cc:proctor_event", {
        attemptId: activeAttempt.id,
        eventType,
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") sendSignal("TAB_SWITCH");
    };
    const onBlur = () => sendSignal("WINDOW_BLUR");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("blur", onBlur);
    };
  }, [attempt?.id, attempt?.status]);

  useEffect(() => {
    if (
      !currentRole ||
      currentRole === "STUDENT" ||
      !["exam-detail", "monitoring"].includes(view) ||
      !selectedExamId
    ) return;
    socketRef.current?.emit("cc:attempt:join", { examId: selectedExamId });
    if (view !== "monitoring") return;
    const timer = setTimeout(() => void loadMonitoring(selectedExamId), 0);
    return () => clearTimeout(timer);
  }, [currentRole, view, selectedExamId, loadMonitoring]);

  function hydrateAnswers(state: Attempt) {
    const isNewAttempt = initializedAnswers.current !== state.id;
    if (isNewAttempt) {
      initializedAnswers.current = state.id;
      pendingAnswersRef.current = {};
      if (answerTimerRef.current) {
        clearTimeout(answerTimerRef.current);
        answerTimerRef.current = null;
      }
    }
    answerRevisionRef.current = Math.max(
      answerRevisionRef.current,
      ...state.answers.map((answer) => answer.version || 0),
    );
    const saved: Record<string, { selectedOptionId?: string | null; writtenAnswer?: string | null }> = {};
    for (const answer of state.answers) {
      saved[answer.questionId] = {
        selectedOptionId: answer.selectedOptionId,
        writtenAnswer: answer.writtenAnswer,
      };
    }
    if (isNewAttempt) {
      setAnswerValues(saved);
      return;
    }
    setAnswerValues((current) => {
      const restored = { ...saved, ...current };
      for (const pending of Object.values(pendingAnswersRef.current)) {
        restored[pending.questionId] = {
          ...restored[pending.questionId],
          ...(pending.selectedOptionId !== undefined && {
            selectedOptionId: pending.selectedOptionId,
          }),
          ...(pending.writtenAnswer !== undefined && {
            writtenAnswer: pending.writtenAnswer,
          }),
        };
      }
      return restored;
    });
  }

  function apiRequestSocketUrl() {
    const configured = process.env.NEXT_PUBLIC_API_URL;
    if (configured) return configured.replace(/\/api\/?$/, "");
    if (typeof window !== "undefined" && window.location.hostname !== "localhost") {
      return window.location.origin;
    }
    return "http://localhost:5000";
  }

  function mergePresence(current: JsonRecord, update: JsonRecord): JsonRecord {
    const presence = Array.isArray(current.presence) ? [...current.presence] as JsonRecord[] : [];
    const attemptId = String(update.attemptId);
    const index = presence.findIndex((entry) => entry.attemptId === attemptId);
    if (index >= 0) presence[index] = { ...presence[index], ...update };
    else presence.unshift(update);
    return { ...current, presence };
  }

  function mergeEvent(current: JsonRecord, event: JsonRecord): JsonRecord {
    const events = Array.isArray(current.events) ? current.events as JsonRecord[] : [];
    return { ...current, events: [event, ...events].slice(0, 100) };
  }

  async function logout() {
    await run(async () => {
      await apiRequest<null>("/auth/logout", { method: "POST" });
      setUser(null);
      setDashboard(null);
      setView("overview");
      setAttempt(null);
      setSelectedExam(null);
      return null;
    }, "Signed out.");
  }

  async function createBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await run(
      () => apiRequest<Batch>("/batches", { method: "POST", body: jsonBody(newBatch) }),
      "Batch created.",
    );
    if (result) {
      setNewBatch({ name: "", code: "", description: "", status: "ACTIVE" });
      await Promise.all([loadBatches(), loadDashboard()]);
    }
  }

  async function saveBatch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedBatch) return;
    const formData = new FormData(event.currentTarget);
    const result = await run(
      () =>
        apiRequest<Batch>(`/batches/${selectedBatch.id}`, {
          method: "PATCH",
          body: jsonBody({
            name: String(formData.get("name") || ""),
            code: String(formData.get("code") || ""),
            description: String(formData.get("description") || ""),
            status: String(formData.get("status") || "ACTIVE"),
          }),
        }),
      "Batch updated.",
    );
    if (result) {
      const { data } = await apiRequest<Batch>(`/batches/${result.data.id}`);
      setSelectedBatch(data);
      await loadBatches();
    }
  }

  async function assignBatchUsers(role: "students" | "instructors", form: FormEvent<HTMLFormElement>) {
    form.preventDefault();
    if (!selectedBatch) return;
    const formData = new FormData(form.currentTarget);
    const userIds = formData.getAll("userId").map(String);
    const result = await run(
      () =>
        apiRequest<Batch>(`/batches/${selectedBatch.id}/${role}`, {
          method: "PUT",
          body: jsonBody({ userIds }),
        }),
      "Batch assignments saved.",
    );
    if (result) {
      setSelectedBatch(result.data);
      await Promise.all([loadBatches(), loadDashboard()]);
    }
  }

  async function removeBatch(batch: Batch) {
    if (!window.confirm(`Delete batch ${batch.name}? Batches with exams cannot be deleted.`)) return;
    const result = await run(
      () => apiRequest<null>(`/batches/${batch.id}`, { method: "DELETE" }),
      "Batch deleted.",
    );
    if (result) {
      setSelectedBatch(null);
      await Promise.all([loadBatches(), loadDashboard()]);
    }
  }

  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await run(
      () => apiRequest<User>("/admin/users", { method: "POST", body: jsonBody(newUser) }),
      "Account created.",
    );
    if (result) {
      setNewUser({ name: "", email: "", password: "", role: "INSTRUCTOR" });
      await Promise.all([loadUsers(), loadDashboard()]);
    }
  }

  async function toggleUser(userRecord: User) {
    const result = await run(
      () =>
        apiRequest<User>(`/admin/users/${userRecord.id}/status`, {
          method: "PATCH",
          body: jsonBody({ isActive: !userRecord.isActive }),
        }),
      `Account ${userRecord.isActive ? "deactivated" : "activated"}.`,
    );
    if (result) {
      setUsers((current) => current.map((item) => item.id === result.data.id ? result.data : item));
    }
  }

  async function createExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = {
      ...newExam,
      startTime: new Date(newExam.startTime).toISOString(),
      endTime: new Date(newExam.endTime).toISOString(),
      durationSeconds: Number(newExam.durationSeconds),
      totalMarks: Number(newExam.totalMarks),
      passingMarks: Number(newExam.passingMarks),
    };
    const result = await run(
      () => apiRequest<Exam>("/exams", { method: "POST", body: jsonBody(payload) }),
      "Examination created.",
    );
    if (result) {
      setSelectedExam(result.data);
      setView("exam-detail");
      await Promise.all([loadExams(), loadDashboard()]);
    }
  }

  async function openExam(exam: Exam) {
    const result = await run(
      () => apiRequest<Exam>(`/exams/${exam.id}`),
    );
    if (result) {
      setSelectedExam(result.data);
      setView("exam-detail");
      setMonitoring(null);
    }
  }

  async function saveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedExam) return;
    const formData = new FormData(event.currentTarget);
    const payload = {
      title: String(formData.get("title") || ""),
      description: String(formData.get("description") || ""),
      instructions: String(formData.get("instructions") || ""),
      startTime: new Date(String(formData.get("startTime"))).toISOString(),
      endTime: new Date(String(formData.get("endTime"))).toISOString(),
      durationSeconds: Number(formData.get("durationMinutes")) * 60,
      totalMarks: Number(formData.get("totalMarks")),
      passingMarks: Number(formData.get("passingMarks")),
    };
    const result = await run(
      () => apiRequest<Exam>(`/exams/${selectedExam.id}`, {
        method: "PATCH",
        body: jsonBody(payload),
      }),
      "Examination updated.",
    );
    if (result) {
      await openExam(result.data);
      await loadExams();
    }
  }

  async function editQuestion(question: ExamQuestion) {
    const questionText = window.prompt("Edit question text", question.questionText);
    if (questionText === null || questionText.trim() === "") return;
    const marksInput = window.prompt("Question marks", String(question.marks));
    if (marksInput === null) return;
    const marks = Number(marksInput);
    if (!Number.isInteger(marks) || marks < 1) {
      announce("error", "Question marks must be a whole number greater than zero.");
      return;
    }
    const payload: JsonRecord = {
      questionText: questionText.trim(),
      marks,
    };
    if (question.questionType === "MCQ") {
      const negativeMarksInput = window.prompt(
        "Negative marks (enter 0 for none)",
        String(question.negativeMarks || 0),
      );
      if (negativeMarksInput === null) return;
      const negativeMarks = Number(negativeMarksInput);
      if (!Number.isInteger(negativeMarks) || negativeMarks < 0) {
        announce("error", "Negative marks must be a whole number or zero.");
        return;
      }
      const options = [...question.options];
      while (options.length < 4) {
        options.push({ id: "", optionText: "", position: options.length + 1 });
      }
      const optionTexts: string[] = [];
      for (let index = 0; index < 4; index += 1) {
        const optionText = window.prompt(
          `Option ${String.fromCharCode(65 + index)}`,
          options[index].optionText,
        );
        if (optionText === null || !optionText.trim()) return;
        optionTexts.push(optionText.trim());
      }
      const oldCorrectIndex = question.options.findIndex((option) => option.isCorrect);
      const correctLetter = window.prompt(
        "Correct option (A, B, C, or D)",
        String.fromCharCode(65 + Math.max(0, oldCorrectIndex)),
      );
      if (correctLetter === null) return;
      const correctIndex = "ABCD".indexOf(correctLetter.trim().toUpperCase());
      if (correctIndex < 0) {
        announce("error", "Correct option must be A, B, C, or D.");
        return;
      }
      payload.options = optionTexts.map((optionText, index) => ({
        optionText,
        isCorrect: index === correctIndex,
      }));
      payload.negativeMarks = negativeMarks;
    }
    const result = await run(
      () => apiRequest<ExamQuestion>(`/questions/${question.id}`, {
        method: "PATCH",
        body: jsonBody(payload),
      }),
      "Question updated.",
    );
    if (result && selectedExam) await openExam(selectedExam);
  }

  async function moveQuestion(question: ExamQuestion, direction: -1 | 1) {
    if (!selectedExam?.questions) return;
    const questions = [...selectedExam.questions];
    const index = questions.findIndex((item) => item.id === question.id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= questions.length) return;
    [questions[index], questions[nextIndex]] = [questions[nextIndex], questions[index]];
    const result = await run(
      () => apiRequest<ExamQuestion[]>(`/questions/exams/${selectedExam.id}/order`, {
        method: "PUT",
        body: jsonBody({ questionIds: questions.map((item) => item.id) }),
      }),
      "Question order updated.",
    );
    if (result) setSelectedExam({ ...selectedExam, questions: result.data });
  }

  async function addQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedExam) return;
    if (!Number.isInteger(questionForm.marks) || questionForm.marks < 1) {
      announce("error", "Question marks must be a whole number greater than zero.");
      return;
    }
    if (
      questionForm.questionType === "MCQ" &&
      (!Number.isInteger(questionForm.negativeMarks) || questionForm.negativeMarks < 0)
    ) {
      announce("error", "Negative marks must be a whole number or zero.");
      return;
    }
    const options = questionForm.questionType === "MCQ"
      ? questionForm.options.map((option) => ({
          ...option,
          optionText: option.optionText.trim(),
        }))
      : [];
    if (
      questionForm.questionType === "MCQ" &&
      (options.length !== 4 ||
        options.some((option) => !option.optionText) ||
        options.filter((option) => option.isCorrect).length !== 1)
    ) {
      announce("error", "Enter all four options and select exactly one correct answer.");
      return;
    }
    const payload = {
      ...questionForm,
      marks: Number(questionForm.marks),
      negativeMarks: questionForm.questionType === "MCQ" ? Number(questionForm.negativeMarks) : 0,
      options,
    };
    const result = await run(
      () => apiRequest<ExamQuestion>(`/questions/exams/${selectedExam.id}`, {
        method: "POST",
        body: jsonBody(payload),
      }),
      "Question added.",
    );
    if (result) {
      setSelectedExam((current) => current?.id === selectedExam.id
        ? {
            ...current,
            questions: [...(current.questions || []), result.data]
              .sort((left, right) => left.position - right.position),
          }
        : current);
      setQuestionForm((current) => ({ ...current, questionText: "", options: current.options.map((option) => ({ ...option, optionText: "" })) }));
    }
  }

  async function removeQuestion(questionId: string) {
    if (!selectedExam || !window.confirm("Delete this question?")) return;
    const result = await run(
      () => apiRequest<null>(`/questions/${questionId}`, { method: "DELETE" }),
      "Question deleted.",
    );
    if (result) await openExam(selectedExam);
  }

  async function changeExamStatus(exam: Exam, status: "SCHEDULED" | "LIVE" | "CANCELLED") {
    const message = status === "SCHEDULED"
      ? "Schedule this exam? Students will see it according to the schedule."
      : status === "LIVE"
        ? "Start this examination now? The server will begin the timer."
        : "Cancel this examination?";
    if (!window.confirm(message)) return;
    const result = await run(
      () => apiRequest<Exam>(`/exams/${exam.id}/status`, {
        method: "POST",
        body: jsonBody({ status }),
      }),
      status === "LIVE" ? "The examination is now live." : `Examination ${status.toLowerCase()}.`,
    );
    if (result) {
      await Promise.all([loadExams(), loadDashboard()]);
      if (selectedExam?.id === exam.id) setSelectedExam({ ...selectedExam, ...result.data });
    }
  }

  async function startAttempt(exam: Exam) {
    const result = await run(
      () => apiRequest<Attempt>(`/submissions/exams/${exam.id}/start`, { method: "POST" }),
      "Examination attempt opened.",
    );
    if (result) {
      setAttempt(result.data);
      hydrateAnswers(result.data);
      setIsSubmitting(false);
      setView(result.data.status === "IN_PROGRESS" ? "take-exam" : "attempt-complete");
    }
  }

  function updateAnswer(
    questionId: string,
    update: { selectedOptionId?: string | null; writtenAnswer?: string | null },
  ) {
    if (!attempt || attempt.status !== "IN_PROGRESS" || submissionInProgressRef.current) return;
    const pendingAnswer = {
      questionId,
      ...update,
      clientRevision: ++answerRevisionRef.current,
    };
    pendingAnswersRef.current[questionId] = pendingAnswer;
    setAnswerValues((current) => ({
      ...current,
      [questionId]: { ...current[questionId], ...update },
    }));
    setSyncStatus("Saving...");
    if (answerTimerRef.current) clearTimeout(answerTimerRef.current);
    answerTimerRef.current = setTimeout(() => {
      if (!attempt) return;
      void syncPendingAnswers(attempt.id);
    }, 350);
  }

  async function syncPendingAnswers(attemptId: string) {
    const pending = Object.values(pendingAnswersRef.current);
    if (pending.length === 0) return;
    setSyncStatus("Saving...");
    const socket = socketRef.current;
    await Promise.all(pending.map(async (answer) => {
      const { clientRevision, ...answerPayload } = answer;
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(() => {
            socket.off("cc:sync_ack", onAck);
            socket.off("cc:sync_error", onError);
            reject(new Error("Answer synchronization timed out."));
          }, 10000);
          const onAck = (payload: { questionId?: string; clientRevision?: number }) => {
            if (payload.questionId !== answer.questionId || payload.clientRevision !== clientRevision) return;
            clearTimeout(timeout);
            socket.off("cc:sync_ack", onAck);
            socket.off("cc:sync_error", onError);
            if (pendingAnswersRef.current[answer.questionId]?.clientRevision === clientRevision) {
              delete pendingAnswersRef.current[answer.questionId];
            }
            resolve();
          };
          const onError = (error: { message?: string }) => {
            clearTimeout(timeout);
            socket.off("cc:sync_ack", onAck);
            socket.off("cc:sync_error", onError);
            reject(new Error(error.message || "Answer synchronization failed."));
          };
          socket.on("cc:sync_ack", onAck);
          socket.on("cc:sync_error", onError);
          socket.emit("cc:answer_update", {
            attemptId,
            ...answerPayload,
            clientRevision,
          });
        });
      } else {
        await apiRequest(`/submissions/attempts/${attemptId}/answers`, {
          method: "POST",
          body: jsonBody({ ...answerPayload, clientRevision }),
        });
        if (pendingAnswersRef.current[answer.questionId]?.clientRevision === clientRevision) {
          delete pendingAnswersRef.current[answer.questionId];
        }
      }
    }));
    setSyncStatus(Object.keys(pendingAnswersRef.current).length ? "Saving..." : "Saved");
  }

  async function submitAttempt() {
    if (!attempt || attempt.status !== "IN_PROGRESS" || submissionInProgressRef.current) return;
    const questions = attempt.exam.questions || [];
    const answeredCount = questions.filter((question) => {
      const answer = answerValues[question.id];
      return question.questionType === "MCQ"
        ? Boolean(answer?.selectedOptionId)
        : Boolean(answer?.writtenAnswer?.trim());
    }).length;
    const unansweredCount = questions.length - answeredCount;
    if (!window.confirm(
      `Submit your exam? ${answeredCount} answered, ${unansweredCount} unanswered. You cannot change answers after submitting.`
    )) return;
    submissionInProgressRef.current = true;
    setIsSubmitting(true);
    if (answerTimerRef.current) {
      clearTimeout(answerTimerRef.current);
      answerTimerRef.current = null;
    }
    try {
      await syncPendingAnswers(attempt.id);
    } catch (error) {
      submissionInProgressRef.current = false;
      setIsSubmitting(false);
      setSyncStatus("Retry needed");
      announce("error", error instanceof Error ? error.message : "Save pending answers before submitting.");
      return;
    }
    const socket = socketRef.current;
    if (socket?.connected) {
      setSyncStatus("Submitting...");
      const timeout = setTimeout(() => {
        socket.off("cc:submission_ack", onAck);
        socket.off("cc:sync_error", onError);
        submissionInProgressRef.current = false;
        setIsSubmitting(false);
        setSyncStatus("Retry needed");
        announce("error", "Submission timed out. Check your connection and try again.");
      }, 15000);
      const onAck = (result: JsonRecord) => {
        clearTimeout(timeout);
        socket.off("cc:submission_ack", onAck);
        socket.off("cc:sync_error", onError);
        submissionInProgressRef.current = false;
        setIsSubmitting(false);
        setAttempt((current) => current ? { ...current, status: String((result.attempt as JsonRecord)?.status || "SUBMITTED") } : current);
        setView("attempt-complete");
        announce("success", "Your exam has been submitted.");
        void Promise.all([loadAttempts(), loadResults()]);
      };
      const onError = (error: { message?: string }) => {
        clearTimeout(timeout);
        socket.off("cc:submission_ack", onAck);
        socket.off("cc:sync_error", onError);
        submissionInProgressRef.current = false;
        setIsSubmitting(false);
        setSyncStatus("Retry needed");
        announce("error", error.message || "Submission could not be completed.");
      };
      socket.once("cc:submission_ack", onAck);
      socket.once("cc:sync_error", onError);
      socket.emit("cc:submit_exam", { attemptId: attempt.id });
      return;
    }

    const result = await run(
      () => apiRequest<JsonRecord>(`/submissions/attempts/${attempt.id}/submit`, { method: "POST" }),
      "Your exam has been submitted.",
    );
    submissionInProgressRef.current = false;
    setIsSubmitting(false);
    if (result) {
      const submittedAttempt = result.data.attempt as JsonRecord | undefined;
      const status = typeof submittedAttempt?.status === "string"
        ? submittedAttempt.status
        : "SUBMITTED";
      setAttempt((current) => current ? { ...current, status } : current);
      setView("attempt-complete");
      await Promise.all([loadAttempts(), loadResults()]);
    }
  }

  async function openAttempt(item: JsonRecord) {
    const exam = item.exam as Exam;
    if (item.status === "IN_PROGRESS" && user?.role === "STUDENT") {
      const result = await run(() =>
        apiRequest<Attempt>(`/submissions/exams/${exam.id}/start`, { method: "POST" }),
      );
      if (result) {
        setAttempt(result.data);
        hydrateAnswers(result.data);
        setView("take-exam");
      }
    } else {
      await openExam(exam);
    }
  }

  async function openMonitoring(exam: Exam) {
    setSelectedExam(exam);
    setView("monitoring");
    try {
      await loadMonitoring(exam.id);
    } catch (error) {
      announce("error", error instanceof Error ? error.message : "Could not load live monitoring.");
    }
  }

  async function gradeAnswer(answerId: string, awardedMarks: number) {
    const result = await run(
      () => apiRequest<JsonRecord>(`/results/answers/${answerId}`, {
        method: "PATCH",
        body: jsonBody({ awardedMarks }),
      }),
      "Written answer evaluated.",
    );
    if (result && selectedExam) await loadMonitoring(selectedExam.id);
  }

  async function publishResults(exam: Exam) {
    if (!window.confirm("Publish all results and the merit list? Students will be able to see their results.")) return;
    const result = await run(
      () => apiRequest<JsonRecord>(`/results/exams/${exam.id}/publish`, { method: "POST", body: jsonBody({}) }),
      "Results and merit list published.",
    );
    if (result) await Promise.all([loadExams(), loadDashboard()]);
  }

  async function openMeritList(examId: string) {
    const result = await run(() =>
      apiRequest<JsonRecord>(`/results/exams/${examId}/merit-list`),
    );
    if (result) {
      setMeritList(result.data);
      setView("merit-list");
    }
  }

  const activeNav = useMemo(
    () => navigation[user?.role || "STUDENT"],
    [user?.role],
  );

  if (booting) {
    return <main className="loading-screen"><div className="spinner" /><span>Loading your workspace…</span></main>;
  }
  if (!user) {
    return <AuthScreen onAuthenticated={(authenticated) => { setUser(authenticated); setView("overview"); }} />;
  }

  const counts = [
    ...(user.role === "ADMIN" ? [
      ["Students", dashboard?.totalStudents ?? 0],
      ["Instructors", dashboard?.totalInstructors ?? 0],
      ["Batches", dashboard?.totalBatches ?? 0],
      ["Active exams", Array.isArray(dashboard?.activeExams) ? dashboard.activeExams.length : dashboard?.activeExams ?? 0],
      ["Completed exams", dashboard?.completedExams ?? 0],
    ] : user.role === "INSTRUCTOR" ? [
      ["My batches", dashboard?.totalBatches ?? 0],
      ["Students", dashboard?.totalStudents ?? 0],
      ["Live exams", Array.isArray(dashboard?.activeExams) ? dashboard.activeExams.length : dashboard?.activeExams ?? 0],
      ["Completed exams", dashboard?.completedExams ?? 0],
      ["Pending evaluations", dashboard?.pendingEvaluations ?? 0],
    ] : [
      ["Enrolled batches", (dashboard?.enrolledBatches as unknown[] | undefined)?.length ?? 0],
      ["Active attempts", Array.isArray(dashboard?.activeExams) ? dashboard.activeExams.length : 0],
      ["Completed exams", dashboard?.completedExams ?? 0],
      ["Average result", `${Number((dashboard?.academicPerformance as JsonRecord | undefined)?.averagePercentage || 0).toFixed(1)}%`],
    ]),
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark small-mark">CC</div>
          <div><strong>Core Craft</strong><span>Academic platform</span></div>
        </div>
        <div className="workspace-label">{user.role} WORKSPACE</div>
        <nav className="side-nav">
          {activeNav.map((item) => (
            <button
              className={view === item.id ? "nav-link selected" : "nav-link"}
              key={item.id}
              onClick={() => { setView(item.id); setSelectedBatch(null); setSelectedExam(null); }}
              type="button"
            >
              <span className="nav-dot" />{item.label}
            </button>
          ))}
          {view.startsWith("exam") && (
            <button className="nav-link selected" onClick={() => { setView("exams"); setSelectedExam(null); }} type="button">
              <span className="nav-dot" />Exam workspace
            </button>
          )}
          {view === "monitoring" && (
            <button className="nav-link selected" onClick={() => setView("monitoring")} type="button">
              <span className="nav-dot" />Live monitoring
            </button>
          )}
          {view === "take-exam" && (
            <button className="nav-link selected" type="button"><span className="nav-dot" />Active examination</button>
          )}
        </nav>
        <div className="sidebar-bottom">
          <div className="connection-indicator"><span className="online-dot" /> Secure workspace</div>
          <button className="nav-link signout" onClick={() => void logout()} type="button">
            <span className="nav-dot" />Sign out
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <p className="eyebrow">ACADEMIC OPERATIONS</p>
            <h1>{headerTitle(view, user.role, selectedExam)}</h1>
          </div>
          <div className="topbar-actions">
            <button className="button quiet" onClick={() => void reload()} type="button" disabled={busy}>↻ Refresh</button>
            <div className="user-chip">
              <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
              <div><strong>{user.name}</strong><span>{user.role.toLowerCase()}</span></div>
            </div>
          </div>
        </header>

        {notice && <div className={`toast ${notice.type}`}>{notice.message}<button onClick={() => setNotice(null)} type="button">×</button></div>}

        <div className="content-area">
          {view === "overview" && (
            <section className="view-stack">
              <div className="welcome-row">
                <div><h2>Good day, {user.name.split(" ")[0]}</h2><p className="muted">Here’s what’s happening across your academic workspace.</p></div>
                <DateChip />
              </div>
              <div className="metrics-grid">{counts.map(([label, value]) => <Metric key={String(label)} label={String(label)} value={value as string | number} />)}</div>
              {user.role === "ADMIN" && (
                <Card>
                  <div className="section-heading"><div><p className="eyebrow">SYSTEM ACTIVITY</p><h3>Recent activity</h3></div><button className="button quiet" onClick={() => setView("users")} type="button">Manage people →</button></div>
                  <ActivityList items={dashboard?.recentActivities as JsonRecord[] | undefined} />
                </Card>
              )}
              {user.role === "INSTRUCTOR" && (
                <>
                  {dashboard?.liveExams?.length ? (
                    <Card><div className="section-heading"><div><p className="eyebrow">LIVE NOW</p><h3>Examinations in progress</h3></div><StatusPill value="LIVE" /></div><LiveExamCards exams={dashboard.liveExams} onMonitor={openMonitoring} /></Card>
                  ) : null}
                  <div className="two-column">
                    <Card><div className="section-heading"><div><p className="eyebrow">YOUR CLASSES</p><h3>Assigned batches</h3></div><button className="button quiet" onClick={() => setView("batches")} type="button">View all →</button></div><BatchCards batches={dashboard?.batches as Batch[] | undefined} /></Card>
                    <Card><div className="section-heading"><div><p className="eyebrow">COMING UP</p><h3>Upcoming examinations</h3></div></div><ExamCards exams={dashboard?.upcomingExams as Exam[] | undefined} onOpen={openExam} /></Card>
                  </div>
                </>
              )}
              {user.role === "STUDENT" && (
                <>
                  {dashboard?.liveExams?.length ? (
                    <Card><div className="section-heading"><div><p className="eyebrow">LIVE NOW</p><h3>Examinations in progress</h3></div><StatusPill value="LIVE" /></div><ExamCards exams={dashboard.liveExams} onOpen={openExam} /></Card>
                  ) : null}
                  {Array.isArray(dashboard?.activeExams) && dashboard.activeExams.length > 0 ? (
                    <Card><div className="section-heading"><div><p className="eyebrow">CONTINUE</p><h3>Active examination attempts</h3></div></div><ExamCards exams={dashboard.activeExams.map((item) => ({ ...(item.exam as Exam), id: String(item.examId || (item.exam as Exam).id) }))} onOpen={openExam} /></Card>
                  ) : null}
                  <div className="two-column">
                    <Card><div className="section-heading"><div><p className="eyebrow">YOUR SCHEDULE</p><h3>Upcoming examinations</h3></div><button className="button quiet" onClick={() => setView("exams")} type="button">All exams →</button></div><ExamCards exams={dashboard?.upcomingExams as Exam[] | undefined} onOpen={openExam} /></Card>
                    <Card><div className="section-heading"><div><p className="eyebrow">LATEST SCORES</p><h3>Recent results</h3></div><button className="button quiet" onClick={() => setView("results")} type="button">View results →</button></div><ResultList items={dashboard?.recentResults as JsonRecord[] | undefined} /></Card>
                  </div>
                </>
              )}
            </section>
          )}

          {view === "batches" && (
            <section className="view-stack">
              <div className="toolbar">
                <div className="search-box"><span>⌕</span><input aria-label="Search batches" onChange={(event) => changeSearch(event.target.value)} placeholder="Search by batch name or code" value={search} /></div>
                <select aria-label="Filter batches by status" onChange={(event) => changeStatusFilter(event.target.value)} value={statusFilter}>
                  <option value="">All statuses</option><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="COMPLETED">Completed</option><option value="ARCHIVED">Archived</option>
                </select>
                <button className="button quiet" onClick={() => void loadBatches()} type="button">Refresh list</button>
              </div>
              {user.role === "ADMIN" && <Card><div className="section-heading"><div><p className="eyebrow">ACADEMIC STRUCTURE</p><h3>Create a batch</h3></div></div><form className="inline-form batch-create-form" onSubmit={(event) => void createBatch(event)}><label>Batch name<input maxLength={150} onChange={(event) => setNewBatch({ ...newBatch, name: event.target.value })} required value={newBatch.name} /></label><label>Unique code<input maxLength={50} onChange={(event) => setNewBatch({ ...newBatch, code: event.target.value.toUpperCase() })} required value={newBatch.code} /></label><label>Status<select onChange={(event) => setNewBatch({ ...newBatch, status: event.target.value })} value={newBatch.status}><option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option></select></label><label className="grow">Description<input onChange={(event) => setNewBatch({ ...newBatch, description: event.target.value })} value={newBatch.description} /></label><button className="button primary" disabled={busy} type="submit">Create batch</button></form></Card>}
              <div className="batch-layout">
                <Card className="table-card"><div className="section-heading"><div><p className="eyebrow">BATCH DIRECTORY</p><h3>{batches.length} batches</h3></div></div><div className="table-wrap"><table><thead><tr><th>Batch</th><th>Status</th><th>Students</th><th>Instructors</th><th>Exams</th><th /></tr></thead><tbody>{batches.map((batch) => <tr key={batch.id}><td><strong>{batch.name}</strong><small>{batch.code}</small></td><td><StatusPill value={batch.status} /></td><td>{batch._count?.students ?? batch.students?.length ?? 0}</td><td>{batch._count?.instructors ?? batch.instructors?.length ?? 0}</td><td>{batch._count?.exams ?? 0}</td><td><button className="button quiet small-button" onClick={() => void selectBatch(batch)} type="button">Details</button></td></tr>)}</tbody></table><Pagination page={batchPage} pages={batchPages} onChange={setBatchPage} />{batches.length === 0 && <EmptyState title="No batches found" detail="Create a batch or adjust your search filters." />}</div></Card>
                {selectedBatch && <BatchDetail batch={selectedBatch} role={user.role} users={assignableUsers} onSave={saveBatch} onAssign={assignBatchUsers} onDelete={removeBatch} onClose={() => setSelectedBatch(null)} busy={busy} />}
              </div>
            </section>
          )}

          {view === "users" && user.role === "ADMIN" && (
            <section className="view-stack">
              <Card><div className="section-heading"><div><p className="eyebrow">PEOPLE MANAGEMENT</p><h3>Create an account</h3><p className="muted">Admin accounts are created only by the seed operation.</p></div></div><form className="inline-form" onSubmit={(event) => void createAccount(event)}><label>Name<input maxLength={150} onChange={(event) => setNewUser({ ...newUser, name: event.target.value })} required value={newUser.name} /></label><label>Email<input onChange={(event) => setNewUser({ ...newUser, email: event.target.value })} required type="email" value={newUser.email} /></label><label>Temporary password<input minLength={8} onChange={(event) => setNewUser({ ...newUser, password: event.target.value })} required type="password" value={newUser.password} /></label><label>Role<select onChange={(event) => setNewUser({ ...newUser, role: event.target.value as "INSTRUCTOR" | "STUDENT" })} value={newUser.role}><option value="INSTRUCTOR">Instructor</option><option value="STUDENT">Student</option></select></label><button className="button primary" disabled={busy} type="submit">Create account</button></form></Card>
              <Card className="table-card"><div className="section-heading"><div><p className="eyebrow">USER DIRECTORY</p><h3>Students and instructors</h3></div><div className="directory-filters"><select aria-label="Filter by role" onChange={(event) => { setUserRoleFilter(event.target.value); setUserPage(1); }} value={userRoleFilter}><option value="">All roles</option><option value="STUDENT">Students</option><option value="INSTRUCTOR">Instructors</option></select><select aria-label="Filter by account status" onChange={(event) => { setUserStatusFilter(event.target.value); setUserPage(1); }} value={userStatusFilter}><option value="">All account statuses</option><option value="true">Active</option><option value="false">Inactive</option></select><div className="search-box compact"><span>⌕</span><input aria-label="Search users" onChange={(event) => changeSearch(event.target.value)} placeholder="Name or email" value={search} /></div></div></div><UserTable users={users} onToggle={toggleUser} page={userPage} pages={userPages} onPage={setUserPage} /></Card>
            </section>
          )}

          {view === "exams" && (
            <section className="view-stack">
              <div className="toolbar"><div className="search-box"><span>⌕</span><input aria-label="Search examinations" onChange={(event) => changeSearch(event.target.value)} placeholder="Search examinations" value={search} /></div><select aria-label="Filter examinations" onChange={(event) => changeStatusFilter(event.target.value)} value={statusFilter}><option value="">All statuses</option><option value="DRAFT">Draft</option><option value="SCHEDULED">Scheduled</option><option value="LIVE">Live</option><option value="COMPLETED">Completed</option><option value="CANCELLED">Cancelled</option></select><button className="button quiet" onClick={() => void loadExams()} type="button">Refresh list</button></div>
              {(user.role === "ADMIN" || user.role === "INSTRUCTOR") && <Card><div className="section-heading"><div><p className="eyebrow">EXAM AUTHORING</p><h3>Create a draft examination</h3></div></div><form className="form-grid" onSubmit={(event) => void createExam(event)}><label className="span-two">Title<input maxLength={200} onChange={(event) => setNewExam({ ...newExam, title: event.target.value })} required value={newExam.title} /></label><label>Batch<select onChange={(event) => setNewExam({ ...newExam, batchId: event.target.value })} required value={newExam.batchId}><option value="">Select a batch</option>{batches.map((batch) => <option key={batch.id} value={batch.id}>{batch.name} · {batch.code}</option>)}</select></label><label>Duration (minutes)<input min={1} onChange={(event) => setNewExam({ ...newExam, durationSeconds: Number(event.target.value) * 60 })} required type="number" value={Math.round(newExam.durationSeconds / 60)} /></label><label>Start time<input onChange={(event) => setNewExam({ ...newExam, startTime: event.target.value })} required type="datetime-local" value={newExam.startTime} /></label><label>End time<input onChange={(event) => setNewExam({ ...newExam, endTime: event.target.value })} required type="datetime-local" value={newExam.endTime} /></label><label>Total marks<input min={1} onChange={(event) => setNewExam({ ...newExam, totalMarks: Number(event.target.value) })} required type="number" value={newExam.totalMarks} /></label><label>Passing marks<input min={0} onChange={(event) => setNewExam({ ...newExam, passingMarks: Number(event.target.value) })} required type="number" value={newExam.passingMarks} /></label><label className="span-two">Description<textarea onChange={(event) => setNewExam({ ...newExam, description: event.target.value })} rows={2} value={newExam.description} /></label><label className="span-two">Instructions<textarea onChange={(event) => setNewExam({ ...newExam, instructions: event.target.value })} rows={2} value={newExam.instructions} /></label><div className="span-two form-actions"><button className="button primary" disabled={busy} type="submit">Save draft and add questions</button></div></form></Card>}
              <Card className="table-card"><div className="section-heading"><div><p className="eyebrow">EXAM CALENDAR</p><h3>Examinations</h3></div></div><ExamTable exams={exams} role={user.role} onOpen={openExam} onMonitor={openMonitoring} onStart={startAttempt} onStatus={changeExamStatus} page={examPage} pages={examPages} onPage={setExamPage} /></Card>
            </section>
          )}

          {view === "exam-detail" && selectedExam && <ExamDetail exam={selectedExam} role={user.role} onBack={() => setView("exams")} onAddQuestion={addQuestion} onQuestionChange={setQuestionForm} questionForm={questionForm} onDeleteQuestion={removeQuestion} onEditQuestion={editQuestion} onMoveQuestion={moveQuestion} onSaveExam={saveExam} onStatus={changeExamStatus} onMonitor={openMonitoring} onPublish={publishResults} onStart={startAttempt} onMeritList={openMeritList} busy={busy} />}

          {view === "take-exam" && attempt && <ExamTaking attempt={attempt} answers={answerValues} secondsLeft={secondsLeft} syncStatus={syncStatus} submitting={isSubmitting} onAnswer={updateAnswer} onSubmit={() => void submitAttempt()} />}

          {view === "attempt-complete" && <Card><div className="completion-panel"><div className="completion-icon">✓</div><p className="eyebrow">SUBMISSION RECEIVED</p><h2>Your examination has been submitted</h2><p className="muted">Your answers are saved. MCQ results appear after the scheduled exam ends; written responses require instructor grading and publication.</p><div className="inline-actions"><button className="button primary" onClick={() => { setView("attempts"); setAttempt(null); }} type="button">View exam history</button><button className="button quiet" onClick={() => { setView("overview"); setAttempt(null); }} type="button">Back to overview</button></div></div></Card>}

          {view === "monitoring" && selectedExam && <MonitoringPanel exam={selectedExam} data={monitoring} onRefresh={() => void loadMonitoring(selectedExam.id)} onGrade={gradeAnswer} onPublish={publishResults} onBack={() => setView("exams")} />}

          {view === "attempts" && <Card className="table-card"><div className="section-heading"><div><p className="eyebrow">YOUR EXAMS</p><h3>Examination history</h3></div></div><AttemptTable attempts={attempts} onOpen={openAttempt} /></Card>}

          {view === "results" && <Card className="table-card"><div className="section-heading"><div><p className="eyebrow">ACADEMIC PERFORMANCE</p><h3>Published results</h3></div></div><StudentResults results={results} onMeritList={openMeritList} /></Card>}
          {view === "merit-list" && meritList && <MeritListPanel meritList={meritList} onBack={() => setView("results")} />}
        </div>
      </main>
    </div>
  );

  async function selectBatch(batch: Batch) {
    try {
      const { data } = await apiRequest<Batch>(`/batches/${batch.id}`);
      setSelectedBatch(data);
      if (user?.role === "ADMIN") {
        const allUsers: User[] = [];
        let page = 1;
        let pages = 1;
        do {
          const params = new URLSearchParams({ page: String(page), pageSize: "100" });
          const response = await apiRequest<User[]>(`/admin/users?${params}`);
          allUsers.push(...response.data);
          pages = Number(response.meta?.totalPages || 1);
          page += 1;
        } while (page <= pages);
        setAssignableUsers(allUsers);
      }
    } catch (error) {
      announce("error", error instanceof Error ? error.message : "Could not load batch details.");
    }
  }
}

function headerTitle(view: string, role: UserRole, exam: Exam | null) {
  if (view === "overview") return "Dashboard";
  if (view === "users") return "People management";
  if (view === "batches") return role === "ADMIN" ? "Batch management" : "Your batches";
  if (view === "exams") return "Examinations";
  if (view === "exam-detail") return exam?.title || "Exam workspace";
  if (view === "take-exam") return "Examination in progress";
  if (view === "monitoring") return `Live monitoring · ${exam?.title || "Examination"}`;
  if (view === "attempts") return "Exam history";
  if (view === "results") return "Published results";
  if (view === "merit-list") return "Examination leaderboard";
  return "Academic workspace";
}

function ActivityList({ items }: { items?: JsonRecord[] }) {
  if (!items?.length) return <EmptyState title="No activity yet" detail="New platform activity will appear here." />;
  return <div className="activity-list">{items.map((item) => <div className="activity-row" key={String(item.id)}><span className="activity-icon">↗</span><div><strong>{String(item.description || item.type)}</strong><small>{formatDate(item.createdAt)}</small></div></div>)}</div>;
}

function BatchCards({ batches }: { batches?: Batch[] }) {
  if (!batches?.length) return <EmptyState title="No assigned batches" detail="Batch assignments will show here." />;
  return <div className="mini-list">{batches.map((batch) => <div className="mini-row" key={batch.id}><div className="batch-symbol">B</div><div className="grow"><strong>{batch.name}</strong><small>{batch.code} · {batch._count?.students ?? 0} students</small></div><StatusPill value={batch.status} /></div>)}</div>;
}

function ExamCards({ exams, onOpen }: { exams?: Exam[]; onOpen: (exam: Exam) => void }) {
  if (!exams?.length) return <EmptyState title="Nothing scheduled" detail="Upcoming examinations will appear here." />;
  return <div className="mini-list">{exams.slice(0, 8).map((exam) => <div className="mini-row" key={exam.id}><div className="exam-symbol">E</div><div className="grow"><strong>{exam.title}</strong><small>{formatDate(exam.startTime)} · {exam.batch?.name || "Your batch"}</small></div><button className="button quiet small-button" onClick={() => onOpen(exam)} type="button">Open</button></div>)}</div>;
}

function LiveExamCards({ exams, onMonitor }: { exams: LiveExamSummary[]; onMonitor: (exam: Exam) => void }) {
  return (
    <div className="mini-list">
      {exams.map((exam) => (
        <div className="mini-row" key={exam.id}>
          <div className="exam-symbol">E</div>
          <div className="grow">
            <strong>{exam.title}</strong>
            <small>
              {exam.batch?.name || "Assigned batch"} · {exam.joinedCount} joined ·{" "}
              {exam.connectedCount} connected · {exam.participatingCount} participating ·{" "}
              {exam.submittedCount} submitted
            </small>
          </div>
          <StatusPill value={exam.status} />
          <button className="button quiet small-button" onClick={() => onMonitor(exam)} type="button">
            Monitor
          </button>
        </div>
      ))}
    </div>
  );
}

function ResultList({ items }: { items?: JsonRecord[] }) {
  if (!items?.length) return <EmptyState title="No published scores" detail="Published results will appear here." />;
  return <div className="mini-list">{items.map((item) => { const exam = item.exam as JsonRecord; return <div className="mini-row" key={String(item.id)}><div className="result-symbol">%</div><div className="grow"><strong>{String(exam.title)}</strong><small>{formatDate(exam.publishedAt)}</small></div><strong>{Number(item.percentage).toFixed(1)}%</strong></div>; })}</div>;
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><div className="empty-icon">⌑</div><strong>{title}</strong><p>{detail}</p></div>;
}

function Pagination({
  page,
  pages,
  onChange,
}: {
  page: number;
  pages: number;
  onChange: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return <div className="pagination"><button className="button quiet small-button" disabled={page <= 1} onClick={() => onChange(page - 1)} type="button">← Previous</button><span>Page {page} of {pages}</span><button className="button quiet small-button" disabled={page >= pages} onClick={() => onChange(page + 1)} type="button">Next →</button></div>;
}

function DateChip() {
  const [label, setLabel] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => {
      setLabel(new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  return <span className="date-chip">{label}</span>;
}

function BatchDetail({
  batch,
  role,
  users,
  onSave,
  onAssign,
  onDelete,
  onClose,
  busy,
}: {
  batch: Batch;
  role: UserRole;
  users: User[];
  onSave: (event: FormEvent<HTMLFormElement>) => void;
  onAssign: (role: "students" | "instructors", event: FormEvent<HTMLFormElement>) => void;
  onDelete: (batch: Batch) => void;
  onClose: () => void;
  busy: boolean;
}) {
  const activeUsers = users.filter((item) => item.isActive);
  const assignedStudents = new Set((batch.students || []).map((item) => item.student.id));
  const assignedInstructors = new Set((batch.instructors || []).map((item) => item.instructor.id));

  return <Card className="batch-detail"><div className="section-heading"><div><p className="eyebrow">BATCH DETAILS</p><h3>{batch.name}</h3></div><button className="icon-button" onClick={onClose} type="button">×</button></div><p className="muted">Code {batch.code} · {batch._count?.students ?? batch.students?.length ?? 0} learners</p>{role === "ADMIN" ? <><form className="form-stack compact-form" onSubmit={onSave}><label>Name<input defaultValue={batch.name} name="name" required /></label><label>Code<input defaultValue={batch.code} name="code" required /></label><label>Description<textarea defaultValue={String(batch.description || "")} name="description" rows={2} /></label><label>Status<select defaultValue={batch.status} name="status"><option value="DRAFT">Draft</option><option value="ACTIVE">Active</option><option value="COMPLETED">Completed</option><option value="ARCHIVED">Archived</option></select></label><button className="button primary" disabled={busy} type="submit">Save changes</button></form><form className="form-stack compact-form assignment-form" onSubmit={(event) => onAssign("instructors", event)}><label>Assign instructors<select defaultValue={[...assignedInstructors]} multiple name="userId" size={Math.min(4, Math.max(2, activeUsers.filter((item) => item.role === "INSTRUCTOR").length))}>{activeUsers.filter((item) => item.role === "INSTRUCTOR").map((item) => <option key={item.id} value={item.id}>{item.name} · {item.email}</option>)}</select></label><button className="button secondary" disabled={busy} type="submit">Save instructors</button></form><form className="form-stack compact-form assignment-form" onSubmit={(event) => onAssign("students", event)}><label>Assign students<select defaultValue={[...assignedStudents]} multiple name="userId" size={Math.min(6, Math.max(2, activeUsers.filter((item) => item.role === "STUDENT").length))}>{activeUsers.filter((item) => item.role === "STUDENT").map((item) => <option key={item.id} value={item.id}>{item.name} · {item.email}</option>)}</select></label><button className="button secondary" disabled={busy} type="submit">Save students</button></form><button className="button danger-outline wide" onClick={() => onDelete(batch)} type="button">Delete batch</button></> : <div className="people-list">{(batch.instructors || []).map((item) => <div className="mini-row" key={item.instructor.id}><div className="avatar small-avatar">{item.instructor.name.slice(0, 1)}</div><div><strong>{item.instructor.name}</strong><small>Instructor</small></div></div>)}{role === "INSTRUCTOR" && (batch.students || []).map((item) => <div className="mini-row" key={item.student.id}><div className="avatar small-avatar">{item.student.name.slice(0, 1)}</div><div><strong>{item.student.name}</strong><small>{item.student.email}</small></div></div>)}</div>}</Card>;
}

function UserTable({
  users,
  onToggle,
  page,
  pages,
  onPage,
}: {
  users: User[];
  onToggle: (user: User) => void;
  page: number;
  pages: number;
  onPage: (page: number) => void;
}) {
  return <div className="table-wrap"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th /></tr></thead><tbody>{users.map((item) => <tr key={item.id}><td><strong>{item.name}</strong></td><td>{item.email}</td><td><StatusPill value={item.role} /></td><td><StatusPill value={item.isActive ? "ACTIVE" : "INACTIVE"} /></td><td>{formatDate(item.createdAt)}</td><td><button className={item.isActive ? "button quiet small-button" : "button primary small-button"} onClick={() => onToggle(item)} type="button">{item.isActive ? "Deactivate" : "Activate"}</button></td></tr>)}</tbody></table><Pagination page={page} pages={pages} onChange={onPage} />{users.length === 0 && <EmptyState title="No users found" detail="Try changing your search." />}</div>;
}

function ExamTable({
  exams,
  role,
  onOpen,
  onMonitor,
  onStart,
  onStatus,
  page,
  pages,
  onPage,
}: {
  exams: Exam[];
  role: UserRole;
  onOpen: (exam: Exam) => void;
  onMonitor: (exam: Exam) => void;
  onStart: (exam: Exam) => void;
  onStatus: (exam: Exam, status: "SCHEDULED" | "LIVE" | "CANCELLED") => void;
  page: number;
  pages: number;
  onPage: (page: number) => void;
}) {
  return <div className="table-wrap"><table><thead><tr><th>Examination</th><th>Batch</th><th>Schedule</th><th>Status</th><th>Questions</th><th>Marks</th><th>Action</th></tr></thead><tbody>{exams.map((exam) => <tr key={exam.id}><td><strong>{exam.title}</strong><small>{exam.description || "No description"}</small></td><td>{exam.batch?.name || "—"}</td><td>{formatDate(exam.startTime)}</td><td><StatusPill value={exam.status} /></td><td>{Number((exam as JsonRecord)._count && ((exam as JsonRecord)._count as JsonRecord).questions || exam.questions?.length || 0)}</td><td>{String(exam.totalMarks)}</td><td><div className="table-actions">{role === "STUDENT" ? <button className="button primary small-button" disabled={!["LIVE", "SCHEDULED"].includes(exam.status)} onClick={() => exam.status === "LIVE" ? onStart(exam) : onOpen(exam)} type="button">{exam.status === "LIVE" ? "Start / resume" : "View instructions"}</button> : <><button className="button quiet small-button" onClick={() => onOpen(exam)} type="button">Manage</button>{exam.status === "SCHEDULED" && <button className="button primary small-button" onClick={() => onStatus(exam, "LIVE")} type="button">Start Live Exam</button>}{["LIVE", "SCHEDULED", "COMPLETED"].includes(exam.status) && <button className="button secondary small-button" onClick={() => onMonitor(exam)} type="button">{exam.status === "COMPLETED" ? "Review" : "Monitor"}</button>}</>}</div></td></tr>)}</tbody></table><Pagination page={page} pages={pages} onChange={onPage} />{exams.length === 0 && <EmptyState title="No examinations found" detail="Create an exam or adjust your filters." />}</div>;
}

function ExamDetail({
  exam,
  role,
  onBack,
  onAddQuestion,
  onQuestionChange,
  questionForm,
  onDeleteQuestion,
  onEditQuestion,
  onMoveQuestion,
  onSaveExam,
  onStatus,
  onMonitor,
  onPublish,
  onStart,
  onMeritList,
  busy,
}: {
  exam: Exam;
  role: UserRole;
  onBack: () => void;
  onAddQuestion: (event: FormEvent<HTMLFormElement>) => void;
  onQuestionChange: (value: (current: PlatformQuestionForm) => PlatformQuestionForm) => void;
  questionForm: PlatformQuestionForm;
  onDeleteQuestion: (id: string) => void;
  onEditQuestion: (question: ExamQuestion) => void;
  onMoveQuestion: (question: ExamQuestion, direction: -1 | 1) => void;
  onSaveExam: (event: FormEvent<HTMLFormElement>) => void;
  onStatus: (exam: Exam, status: "SCHEDULED" | "LIVE" | "CANCELLED") => void;
  onMonitor: (exam: Exam) => void;
  onPublish: (exam: Exam) => void;
  onStart: (exam: Exam) => void;
  onMeritList: (examId: string) => void;
  busy: boolean;
}) {
  const isManager = role !== "STUDENT";
  const questions = exam.questions || [];
  return <section className="view-stack"><div className="detail-toolbar"><button className="button quiet" onClick={onBack} type="button">← Examinations</button><div className="inline-actions">{isManager && Boolean(exam.publishedAt) && <button className="button quiet" onClick={() => onMeritList(exam.id)} type="button">View leaderboard</button>}{isManager && exam.status === "DRAFT" && <button className="button primary" onClick={() => onStatus(exam, "SCHEDULED")} type="button">Schedule exam</button>}{isManager && exam.status === "SCHEDULED" && <button className="button primary" onClick={() => onStatus(exam, "LIVE")} type="button">Start Live Exam</button>}{isManager && ["LIVE", "SCHEDULED", "COMPLETED"].includes(exam.status) && <button className="button secondary" onClick={() => onMonitor(exam)} type="button">{exam.status === "COMPLETED" ? "Review submissions" : "Live monitoring"}</button>}{isManager && exam.status === "COMPLETED" && !exam.publishedAt && <button className="button primary" onClick={() => onPublish(exam)} type="button">Publish results</button>}{!isManager && <button className="button primary" onClick={() => onStart(exam)} type="button">Start / resume exam</button>}{isManager && ["DRAFT", "SCHEDULED"].includes(exam.status) && <button className="button danger-outline" onClick={() => onStatus(exam, "CANCELLED")} type="button">Cancel exam</button>}</div></div><div className="exam-detail-grid"><Card><div className="section-heading"><div><p className="eyebrow">EXAM OVERVIEW</p><h2>{exam.title}</h2></div><StatusPill value={exam.status} /></div><p className="muted">{exam.description || "No description provided."}</p><div className="exam-facts"><div><span>Batch</span><strong>{exam.batch?.name}</strong></div><div><span>Starts</span><strong>{formatDate(exam.startTime)}</strong></div><div><span>Ends</span><strong>{formatDate(exam.endTime)}</strong></div><div><span>Duration</span><strong>{Math.ceil(exam.durationSeconds / 60)} minutes</strong></div><div><span>Total marks</span><strong>{String(exam.totalMarks)}</strong></div><div><span>Passing marks</span><strong>{String(exam.passingMarks)}</strong></div></div><h4>Instructions</h4><p className="instruction-text">{exam.instructions || "No additional instructions."}</p>{isManager && ["DRAFT", "SCHEDULED"].includes(exam.status) && <details className="edit-exam-details"><summary>Edit examination details</summary><form className="form-grid" onSubmit={onSaveExam}><label className="span-two">Title<input defaultValue={exam.title} maxLength={200} name="title" required /></label><label>Start time<input defaultValue={toInputDate(new Date(exam.startTime))} name="startTime" required type="datetime-local" /></label><label>End time<input defaultValue={toInputDate(new Date(exam.endTime))} name="endTime" required type="datetime-local" /></label><label>Duration (minutes)<input defaultValue={Math.ceil(exam.durationSeconds / 60)} min={1} name="durationMinutes" required type="number" /></label><label>Total marks<input defaultValue={Number(exam.totalMarks)} min={1} name="totalMarks" required type="number" /></label><label>Passing marks<input defaultValue={Number(exam.passingMarks)} min={0} name="passingMarks" required type="number" /></label><label className="span-two">Description<textarea defaultValue={exam.description || ""} name="description" rows={2} /></label><label className="span-two">Instructions<textarea defaultValue={exam.instructions || ""} name="instructions" rows={2} /></label><div className="span-two form-actions"><button className="button secondary" type="submit">Save exam details</button></div></form></details>}</Card><Card><div className="section-heading"><div><p className="eyebrow">QUESTION SET</p><h3>{questions.length} questions</h3></div></div><div className="question-list">{questions.map((question, index) => <div className="question-summary" key={question.id}><span className="question-number">{index + 1}</span><div className="grow"><strong>{question.questionText}</strong><small>{question.questionType} · {String(question.marks)} marks</small>  {question.options.map((option) => <small className="option-summary" key={option.id}>{option.isCorrect ? "✓ " : "○ "}{option.optionText}</small>)}</div>{isManager && exam.status === "DRAFT" && <div className="question-actions"><button className="button quiet small-button" disabled={index === 0} onClick={() => onMoveQuestion(question, -1)} type="button">↑</button><button className="button quiet small-button" disabled={index === questions.length - 1} onClick={() => onMoveQuestion(question, 1)} type="button">↓</button><button className="button quiet small-button" onClick={() => onEditQuestion(question)} type="button">Edit</button><button className="icon-button danger-text" onClick={() => onDeleteQuestion(question.id)} type="button">×</button></div>}</div>)}{questions.length === 0 && <EmptyState title="No questions added" detail="Add questions before publishing this exam." />}</div></Card></div>{isManager && exam.status === "DRAFT" && <Card><div className="section-heading"><div><p className="eyebrow">QUESTION EDITOR</p><h3>Add a question</h3></div></div><form className="form-grid" onSubmit={onAddQuestion}><label className="span-two">Question<input maxLength={20000} onChange={(event) => onQuestionChange((current) => ({ ...current, questionText: event.target.value }))} required value={questionForm.questionText} /></label><label>Type<select onChange={(event) => onQuestionChange((current) => ({ ...current, questionType: event.target.value as "MCQ" | "WRITTEN" }))} value={questionForm.questionType}><option value="MCQ">Multiple choice</option><option value="WRITTEN">Written response</option></select></label><label>Marks<input min={1} step={1} onChange={(event) => onQuestionChange((current) => ({ ...current, marks: Number(event.target.value) }))} required type="number" value={questionForm.marks} /></label>{questionForm.questionType === "MCQ" && <><label>Negative marks<input min={0} step={1} onChange={(event) => onQuestionChange((current) => ({ ...current, negativeMarks: Number(event.target.value) }))} type="number" value={questionForm.negativeMarks} /></label><div className="span-two option-editor">{questionForm.options.map((option, index) => <div className="option-edit-row" key={index}><input aria-label={`Option ${index + 1}`} onChange={(event) => onQuestionChange((current) => ({ ...current, options: current.options.map((item, itemIndex) => itemIndex === index ? { ...item, optionText: event.target.value } : item) }))} placeholder={`Option ${index + 1}`} required value={option.optionText} /><label className="radio-label"><input checked={option.isCorrect} name="correct-option" onChange={() => onQuestionChange((current) => ({ ...current, options: current.options.map((item, itemIndex) => ({ ...item, isCorrect: itemIndex === index })) }))} required type="radio" /> Correct</label></div>)}</div></> }<div className="span-two form-actions"><button className="button primary" disabled={busy} type="submit">Add question</button></div></form></Card>}</section>;
}

interface PlatformQuestionForm {
  questionText: string;
  questionType: "MCQ" | "WRITTEN";
  marks: number;
  negativeMarks: number;
  options: { optionText: string; isCorrect: boolean }[];
}

function ExamTaking({
  attempt,
  answers,
  secondsLeft,
  syncStatus,
  submitting,
  onAnswer,
  onSubmit,
}: {
  attempt: Attempt;
  answers: Record<string, { selectedOptionId?: string | null; writtenAnswer?: string | null }>;
  secondsLeft: number;
  syncStatus: string;
  submitting: boolean;
  onAnswer: (questionId: string, value: { selectedOptionId?: string | null; writtenAnswer?: string | null }) => void;
  onSubmit: () => void;
}) {
  const [current, setCurrent] = useState(0);
  const questions = attempt.exam.questions || [];
  const active = questions[current];
  const remainingLabel = `${Math.floor(secondsLeft / 60).toString().padStart(2, "0")}:${(secondsLeft % 60).toString().padStart(2, "0")}`;
  return (
    <section className="view-stack exam-taking">
      <div className="exam-topline">
        <div>
          <p className="eyebrow">{attempt.exam.batch?.name} · EXAMINATION</p>
          <h2>{attempt.exam.title}</h2>
          <p className="muted">{questions.length} questions · {String(attempt.exam.totalMarks)} total marks</p>
        </div>
        <div className={secondsLeft < 300 ? "timer urgent" : "timer"}>
          <span>TIME REMAINING</span>
          <strong>{remainingLabel}</strong>
        </div>
      </div>

      {attempt.exam.instructions && (
        <div className="alert info">
          <strong>Instructions</strong>
          <p>{attempt.exam.instructions}</p>
        </div>
      )}

      <div className="exam-workspace">
        <Card className="question-nav-card">
          <strong>Questions</strong>
          <div className="question-nav-grid">
            {questions.map((question, index) => (
              <button
                aria-label={`Question ${index + 1}, ${index === current ? "current, " : ""}${(question.questionType === "MCQ" ? Boolean(answers[question.id]?.selectedOptionId) : Boolean(answers[question.id]?.writtenAnswer?.trim())) ? "answered" : "unanswered"}`}
                className={`question-nav ${index === current ? "current" : ""} ${(question.questionType === "MCQ" ? Boolean(answers[question.id]?.selectedOptionId) : Boolean(answers[question.id]?.writtenAnswer?.trim())) ? "answered" : "unanswered"}`}
                key={question.id}
                disabled={submitting}
                onClick={() => setCurrent(index)}
                type="button"
              >
                {index + 1}
              </button>
            ))}
          </div>
          <div className="question-nav-legend">
            <span><i className="legend-current" />Current</span>
            <span><i className="legend-answered" />Answered</span>
            <span><i className="legend-unanswered" />Unanswered</span>
          </div>
          <div className="sync-state">
            <span className={syncStatus === "Saved" ? "online-dot" : "warning-dot"} />
            {syncStatus}
          </div>
          <button className="button danger wide" disabled={submitting} onClick={onSubmit} type="button">{submitting ? "Submitting..." : "Submit exam"}</button>
        </Card>

        <Card className="active-question-card">
          {active ? (
            <>
              <div className="question-head">
                <span>QUESTION {current + 1} OF {questions.length}</span>
                <StatusPill value={`${String(active.marks)} MARKS`} />
              </div>
              <h2>{active.questionText}</h2>
              {active.questionType === "MCQ" ? (
                <div className="answer-options">
                  {active.options.map((option, index) => (
                    <label
                      className={`answer-option ${answers[active.id]?.selectedOptionId === option.id ? "selected" : ""}`}
                      key={option.id}
                    >
                      <input
                        checked={answers[active.id]?.selectedOptionId === option.id}
                        disabled={submitting}
                        name={active.id}
                        onChange={() => onAnswer(active.id, {
                          selectedOptionId: option.id,
                          writtenAnswer: null,
                        })}
                        type="radio"
                      />
                      <span className="option-letter">{String.fromCharCode(65 + index)}</span>
                      {option.optionText}
                    </label>
                  ))}
                </div>
              ) : (
                <label className="written-answer">
                  Your answer
                  <textarea
                    maxLength={50000}
                    disabled={submitting}
                    onChange={(event) => onAnswer(active.id, {
                      writtenAnswer: event.target.value,
                      selectedOptionId: null,
                    })}
                    placeholder="Write your answer here…"
                    rows={12}
                    value={answers[active.id]?.writtenAnswer || ""}
                  />
                </label>
              )}
              <div className="question-pagination">
                <button
                  className="button quiet"
                  disabled={current === 0 || submitting}
                  onClick={() => setCurrent((value) => Math.max(0, value - 1))}
                  type="button"
                >
                  ← Previous
                </button>
                <span>{active.questionType === "WRITTEN" ? "Written response" : "Select one answer"}</span>
                <button
                  className="button secondary"
                  disabled={current >= questions.length - 1 || submitting}
                  onClick={() => setCurrent((value) => Math.min(questions.length - 1, value + 1))}
                  type="button"
                >
                  Next →
                </button>
              </div>
            </>
          ) : (
            <EmptyState title="No questions available" detail="Contact your instructor." />
          )}
        </Card>
      </div>
    </section>
  );
}

function MonitoringPanel({
  exam,
  data,
  onRefresh,
  onGrade,
  onPublish,
  onBack,
}: {
  exam: Exam;
  data: JsonRecord | null;
  onRefresh: () => void;
  onGrade: (answerId: string, marks: number) => void;
  onPublish: (exam: Exam) => void;
  onBack: () => void;
}) {
  const presence = Array.isArray(data?.presence) ? data.presence as JsonRecord[] : [];
  const events = Array.isArray(data?.events) ? data.events as JsonRecord[] : [];
  const submissions = Array.isArray(data?.submissions) ? data.submissions as JsonRecord[] : [];
  const submittedCount = presence.filter((item) =>
    ["SUBMITTED", "AUTO_SUBMITTED", "EVALUATED"].includes(String(item.attemptStatus))
  ).length;
  const participatingCount = presence.filter((item) =>
    item.connected && item.attemptStatus === "IN_PROGRESS"
  ).length;
  return (
    <section className="view-stack">
      <div className="detail-toolbar">
        <button className="button quiet" onClick={onBack} type="button">← Examinations</button>
        <div className="inline-actions">
          <button className="button quiet" onClick={onRefresh} type="button">Refresh monitoring</button>
          {exam.status === "COMPLETED" && !exam.publishedAt && (
            <button className="button primary" onClick={() => onPublish(exam)} type="button">Publish results</button>
          )}
        </div>
      </div>

      <div className="metrics-grid">
        <Metric label="Students joined" value={presence.length} />
        <Metric label="Currently participating" value={participatingCount} />
        <Metric label="Submitted" value={submittedCount} />
        <Metric label="Proctor signals" value={events.length} />
      </div>

      <div className="two-column">
        <Card className="table-card">
          <div className="section-heading">
            <div><p className="eyebrow">LIVE PRESENCE</p><h3>Student connections</h3></div>
          </div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Connection</th><th>Attempt</th><th>Last heartbeat</th></tr></thead>
              <tbody>
                {presence.map((item) => {
                  const student = item.student as JsonRecord;
                  return (
                    <tr key={String(item.attemptId)}>
                      <td><strong>{String(student.name)}</strong><small>{String(student.email)}</small></td>
                      <td><StatusPill value={item.connected ? "CONNECTED" : "DISCONNECTED"} /></td>
                      <td><StatusPill value={String(item.attemptStatus)} /></td>
                      <td>{formatDate(item.lastHeartbeatAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!presence.length && <EmptyState title="No active attempts" detail="Student presence appears when attempts begin." />}
          </div>
        </Card>

        <Card>
          <div className="section-heading">
            <div><p className="eyebrow">OBSERVABLE SIGNALS</p><h3>Recent proctor events</h3></div>
          </div>
          <div className="activity-list">
            {events.slice(0, 20).map((event) => {
              const student = event.student as JsonRecord;
              return (
                <div className="activity-row" key={String(event.id)}>
                  <span className="activity-icon warning-icon">!</span>
                  <div>
                    <strong>{String(student?.name || "Student")} · {String(event.eventType).replaceAll("_", " ").toLowerCase()}</strong>
                    <small>{formatDate(event.createdAt)} · Signal only; not a conclusion of misconduct</small>
                  </div>
                </div>
              );
            })}
            {!events.length && <EmptyState title="No signals recorded" detail="Observable browser and connection events will show here." />}
          </div>
        </Card>
      </div>

      <Card className="table-card">
        <div className="section-heading">
          <div><p className="eyebrow">SUBMISSIONS</p><h3>Attempts and written answers</h3></div>
        </div>
        <div className="submissions-list">
          {submissions.map((submission) => {
            const student = submission.student as JsonRecord;
            const result = submission.result as JsonRecord | null;
            const answerItems = Array.isArray(submission.answers)
              ? submission.answers as JsonRecord[]
              : [];
            return (
              <details className="submission-details" key={String(submission.id)}>
                <summary>
                  <strong>{String(student.name)}</strong>
                  <span>{String(student.email)}</span>
                  <span className="submission-score">
                    {result
                      ? `${String(result.obtainedMarks)} / ${String(result.totalMarks)} marks · ${Number(result.percentage).toFixed(1)}%`
                      : submission.status === "IN_PROGRESS"
                        ? "Not submitted"
                        : "Evaluation pending"}
                  </span>
                  <StatusPill value={String(submission.status)} />
                </summary>
                <div className="answer-review-list">
                  {answerItems.map((answer) => {
                    const question = answer.question as JsonRecord;
                    if (question.questionType !== "WRITTEN") return null;
                    return (
                      <div className="answer-review" key={String(answer.id)}>
                        <strong>{String(question.questionText)}</strong>
                        <p>{String(answer.writtenAnswer || "No written response.")}</p>
                        <small>Maximum {String(question.marks)} marks</small>
                        {Boolean(answer.writtenAnswer) && (
                          <form
                            className="grade-form"
                            onSubmit={(event) => {
                              event.preventDefault();
                              const value = Number(new FormData(event.currentTarget).get("awardedMarks"));
                              if (answer.id) onGrade(String(answer.id), value);
                            }}
                          >
                            <input
                              aria-label="Awarded marks"
                              defaultValue={Number(answer.awardedMarks || 0)}
                              max={Number(question.marks)}
                              min={0}
                              name="awardedMarks"
                              required
                              step="0.01"
                              type="number"
                            />
                            <button className="button secondary small-button" type="submit">Save grade</button>
                          </form>
                        )}
                      </div>
                    );
                  })}
                  {!answerItems.some((answer) =>
                    (answer.question as JsonRecord).questionType === "WRITTEN"
                  ) && <p className="muted">No written answers to evaluate.</p>}
                </div>
              </details>
            );
          })}
          {!submissions.length && <EmptyState title="No submissions yet" detail="Student submissions will appear here." />}
        </div>
      </Card>
    </section>
  );
}

function AttemptTable({ attempts, onOpen }: { attempts: JsonRecord[]; onOpen: (item: JsonRecord) => void }) {
  return <div className="table-wrap"><table><thead><tr><th>Examination</th><th>Batch</th><th>Attempt started</th><th>Status</th><th>Result</th><th /></tr></thead><tbody>{attempts.map((item) => { const exam = item.exam as JsonRecord; const result = item.result as JsonRecord | null; return <tr key={String(item.id)}><td><strong>{String(exam.title)}</strong></td><td>{String((exam.batch as JsonRecord | undefined)?.name || "—")}</td><td>{formatDate(item.startedAt)}</td><td><StatusPill value={String(item.status)} /></td><td>{result ? `${Number(result.percentage).toFixed(1)}%` : "Not published"}</td><td><button className="button quiet small-button" onClick={() => onOpen(item)} type="button">{item.status === "IN_PROGRESS" ? "Resume" : "View exam"}</button></td></tr>; })}</tbody></table>{attempts.length === 0 && <EmptyState title="No exam history" detail="Your attempts will appear here." />}</div>;
}

function StudentResults({
  results,
  onMeritList,
}: {
  results: JsonRecord[];
  onMeritList: (examId: string) => void;
}) {
  return <div className="table-wrap"><table><thead><tr><th>Examination</th><th>Batch</th><th>Score</th><th>Percentage</th><th>Outcome</th><th>Published</th><th /></tr></thead><tbody>{results.map((item) => { const exam = item.exam as JsonRecord; const passed = Number(item.obtainedMarks) >= Number(exam.passingMarks); return <tr key={String(item.id)}><td><strong>{String(exam.title)}</strong></td><td>{String((exam.batch as JsonRecord | undefined)?.name || "—")}</td><td>{String(item.obtainedMarks)} / {String(item.totalMarks)}</td><td><strong>{Number(item.percentage).toFixed(1)}%</strong></td><td><StatusPill value={passed ? "PASSED" : "NOT PASSED"} /></td><td>{formatDate(exam.publishedAt)}</td><td><button className="button quiet small-button" onClick={() => onMeritList(String(exam.id))} type="button">Leaderboard</button></td></tr>; })}</tbody></table>{results.length === 0 && <EmptyState title="No published results yet" detail="Your results appear here after your instructor publishes them." />}</div>;
}

function MeritListPanel({
  meritList,
  onBack,
}: {
  meritList: JsonRecord;
  onBack: () => void;
}) {
  const exam = meritList.exam as JsonRecord;
  const entries = Array.isArray(meritList.entries) ? meritList.entries as JsonRecord[] : [];
  return <Card className="table-card"><div className="detail-toolbar"><div><p className="eyebrow">OFFICIAL MERIT LIST</p><h2>{String(exam.title || "Examination")}</h2></div><button className="button quiet" onClick={onBack} type="button">← Back to results</button></div><p className="muted">Published {formatDate(exam.publishedAt)} · Rankings are based on final evaluated marks.</p><div className="table-wrap"><table><thead><tr><th>Rank</th><th>Student</th><th>Score</th></tr></thead><tbody>{entries.map((entry) => { const student = entry.student as JsonRecord; return <tr key={String(entry.id)}><td><strong>#{String(entry.rank)}</strong></td><td>{String(student.name)}</td><td><strong>{String(entry.score)}</strong></td></tr>; })}</tbody></table>{entries.length === 0 && <EmptyState title="No merit list entries" detail="No results were available when this list was published." />}</div></Card>;
}
