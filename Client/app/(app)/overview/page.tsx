"use client";

import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import { useDashboard } from "@/hooks/queries/useDashboard";
import { Card } from "@/components/components/ui/Card";
import { Metric } from "@/components/components/ui/Metric";
import { DateChip } from "@/components/components/ui/DateChip";
import { ActivityList } from "@/components/components/overview/ActivityList";
import { BatchCards } from "@/components/components/overview/BatchCards";
import { ResultList } from "@/components/components/overview/ResultList";
import { ExamCards } from "@/components/components/exams/ExamCards";
import { LiveExamCards } from "@/components/components/exams/ExamCards";
import { StatusPill } from "@/components/components/ui/StatusPill";
import type { Batch, Exam, JsonRecord } from "@/lib/types";

export default function OverviewPage() {
  const { user } = useAuth();
  const { data: dashboard, isLoading } = useDashboard(Boolean(user));
  if (!user || isLoading) return <p className="muted">Loading dashboard…</p>;

  const counts: [string, string | number][] =
    user.role === "ADMIN"
      ? [
          ["Students", dashboard?.totalStudents ?? 0],
          ["Instructors", dashboard?.totalInstructors ?? 0],
          ["Batches", dashboard?.totalBatches ?? 0],
          ["Active exams", Array.isArray(dashboard?.activeExams) ? dashboard.activeExams.length : dashboard?.activeExams ?? 0],
          ["Completed exams", dashboard?.completedExams ?? 0],
        ]
      : user.role === "INSTRUCTOR"
        ? [
            ["My batches", dashboard?.totalBatches ?? 0],
            ["Students", dashboard?.totalStudents ?? 0],
            ["Live exams", Array.isArray(dashboard?.activeExams) ? dashboard.activeExams.length : dashboard?.activeExams ?? 0],
            ["Completed exams", dashboard?.completedExams ?? 0],
            ["Pending evaluations", dashboard?.pendingEvaluations ?? 0],
          ]
        : [
            ["Enrolled batches", (dashboard?.enrolledBatches as unknown[] | undefined)?.length ?? 0],
            ["Active attempts", Array.isArray(dashboard?.activeExams) ? dashboard.activeExams.length : 0],
            ["Completed exams", dashboard?.completedExams ?? 0],
            ["Average result", `${Number((dashboard?.academicPerformance as JsonRecord | undefined)?.averagePercentage || 0).toFixed(1)}%`],
          ];

  return (
    <section className="view-stack">
      <div className="welcome-row">
        <div>
          <h2>Good day, {user.name.split(" ")[0]}</h2>
          <p className="muted">Here’s what’s happening across your academic workspace.</p>
        </div>
        <DateChip />
      </div>

      <div className="metrics-grid">
        {counts.map(([label, value]) => (
          <Metric key={label} label={label} value={value} />
        ))}
      </div>

      {user.role === "ADMIN" && (
        <Card>
          <div className="section-heading">
            <div><p className="eyebrow">SYSTEM ACTIVITY</p><h3>Recent activity</h3></div>
            <Link className="button quiet" href="/users">Manage people →</Link>
          </div>
          <ActivityList items={dashboard?.recentActivities} />
        </Card>
      )}

      {user.role === "INSTRUCTOR" && (
        <>
          {dashboard?.liveExams?.length ? (
            <Card>
              <div className="section-heading">
                <div><p className="eyebrow">LIVE NOW</p><h3>Examinations in progress</h3></div>
                <StatusPill value="LIVE" />
              </div>
              <LiveExamCards exams={dashboard.liveExams} />
            </Card>
          ) : null}
          <div className="two-column">
            <Card>
              <div className="section-heading">
                <div><p className="eyebrow">YOUR CLASSES</p><h3>Assigned batches</h3></div>
                <Link className="button quiet" href="/batches">View all →</Link>
              </div>
              <BatchCards batches={dashboard?.batches as Batch[] | undefined} />
            </Card>
            <Card>
              <div className="section-heading">
                <div><p className="eyebrow">COMING UP</p><h3>Upcoming examinations</h3></div>
              </div>
              <ExamCards exams={dashboard?.upcomingExams as Exam[] | undefined} />
            </Card>
          </div>
        </>
      )}

      {user.role === "STUDENT" && (
        <>
          {dashboard?.liveExams?.length ? (
            <Card>
              <div className="section-heading">
                <div><p className="eyebrow">LIVE NOW</p><h3>Examinations in progress</h3></div>
                <StatusPill value="LIVE" />
              </div>
              <ExamCards exams={dashboard.liveExams} />
            </Card>
          ) : null}
          {Array.isArray(dashboard?.activeExams) && dashboard.activeExams.length > 0 ? (
            <Card>
              <div className="section-heading">
                <div><p className="eyebrow">CONTINUE</p><h3>Active examination attempts</h3></div>
              </div>
              <ExamCards
                exams={(dashboard.activeExams as JsonRecord[]).map((item) => ({
                  ...(item.exam as Exam),
                  id: String(item.examId || (item.exam as Exam).id),
                }))}
              />
            </Card>
          ) : null}
          <div className="two-column">
            <Card>
              <div className="section-heading">
                <div><p className="eyebrow">YOUR SCHEDULE</p><h3>Upcoming examinations</h3></div>
                <Link className="button quiet" href="/exams">All exams →</Link>
              </div>
              <ExamCards exams={dashboard?.upcomingExams as Exam[] | undefined} />
            </Card>
            <Card>
              <div className="section-heading">
                <div><p className="eyebrow">LATEST SCORES</p><h3>Recent results</h3></div>
                <Link className="button quiet" href="/results">View results →</Link>
              </div>
              <ResultList items={dashboard?.recentResults} />
            </Card>
          </div>
        </>
      )}
    </section>
  );
}