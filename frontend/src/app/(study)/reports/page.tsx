"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { AppSelect } from "@/components/app-select";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage, formatDate } from "@/lib/api";
import type { StudentAttempt } from "@/lib/attempts";
import type { ClassroomReport, StudentReport } from "@/lib/classroom-reports";
import { listAll, type Classroom } from "@/lib/courses";

function ReportsContent() {
  const searchParams = useSearchParams();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [classroomId, setClassroomId] = useState(
    searchParams.get("classroom_id") ?? "",
  );
  const [includeLeft, setIncludeLeft] = useState(false);

  const [report, setReport] = useState<ClassroomReport | null>(null);
  const [students, setStudents] = useState<StudentReport[]>([]);
  const [attempts, setAttempts] = useState<StudentAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    listAll<Classroom>("/classrooms")
      .then((list) => {
        setClassrooms(list);
        if (!classroomId && list.length > 0) setClassroomId(list[0].id);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [classroomId]);

  const loadReport = useCallback(async () => {
    if (!classroomId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [r, st, att] = await Promise.all([
        api<ClassroomReport>(`/classrooms/${classroomId}/report`),
        listAll<StudentReport>(
          `/classrooms/${classroomId}/report/students?include_left=${includeLeft}`,
        ),
        listAll<StudentAttempt>(
          `/classrooms/${classroomId}/report/attempts?include_left=${includeLeft}`,
        ),
      ]);
      setReport(r);
      setStudents(st);
      setAttempts(att);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [classroomId, includeLeft]);

  useEffect(() => {
    const t = setTimeout(() => void loadReport(), 0);
    return () => clearTimeout(t);
  }, [loadReport]);

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">
            Báo cáo học tập theo lớp
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Tổng hợp kết quả theo quiz, chủ đề, từng sinh viên và các lượt bài đã nộp trong lớp phụ trách.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-1.5 text-xs text-ink-2">
            <input
              type="checkbox"
              checked={includeLeft}
              onChange={(e) => setIncludeLeft(e.target.checked)}
            />
            Gồm sinh viên đã rời lớp
          </label>
          {classrooms.length > 0 && (
            <AppSelect
              ariaLabel="Chọn lớp học"
              value={classroomId}
              onValueChange={setClassroomId}
              options={classrooms.map((c) => ({ value: c.id, label: c.title }))}
            />
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState label="Đang tải báo cáo lớp học..." />
      ) : error ? (
        <ErrorState message={error} retry={loadReport} />
      ) : !report ? (
        <EmptyState title="Chưa có lớp học để xem báo cáo" />
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="text-xs text-ink-3">Thành viên hiện tại</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {report.current_member_count}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="text-xs text-ink-3">Quiz đã giao</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {report.quiz_count}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-card p-5">
              <div className="text-xs text-ink-3">Tổng lượt đã nộp</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">
                {report.submitted_count}
              </div>
            </div>
          </div>

          <Tabs defaultValue="quizzes" className="space-y-4">
            <TabsList className="bg-secondary">
              <TabsTrigger value="quizzes">Theo Quiz ({report.quizzes.length})</TabsTrigger>
              <TabsTrigger value="topics">Theo Chủ đề ({report.topics.length})</TabsTrigger>
              <TabsTrigger value="students">Sinh viên ({students.length})</TabsTrigger>
              <TabsTrigger value="attempts">Lượt nộp ({attempts.length})</TabsTrigger>
            </TabsList>

            <TabsContent value="quizzes">
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-secondary/60 text-left text-xs text-ink-3">
                      <th className="px-4 py-3 font-semibold">Quiz</th>
                      <th className="px-4 py-3 font-semibold">Đã nộp / Chưa nộp</th>
                      <th className="px-4 py-3 text-right font-semibold">Điểm TB</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.quizzes.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-10 text-center text-sm text-ink-3">
                          Chưa có bộ Quiz nào được giao cho lớp học này.
                        </td>
                      </tr>
                    ) : (
                      report.quizzes.map((q) => (
                        <tr key={q.quiz_id}>
                          <td className="px-4 py-3 font-medium">
                            <Link href={`/quizzes/${q.quiz_id}`} className="hover:text-primary">
                              {q.title}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-2">
                            {q.current_submitted_count} đã nộp · {q.current_not_submitted_count} chưa nộp
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            {q.average_score !== null ? `${Math.round(q.average_score)}%` : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="topics">
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-secondary/60 text-left text-xs text-ink-3">
                      <th className="px-4 py-3 font-semibold">Chủ đề</th>
                      <th className="px-4 py-3 font-semibold">Đúng / Sai / Bỏ trống</th>
                      <th className="px-4 py-3 text-right font-semibold">Tỷ lệ đúng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {report.topics.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-10 text-center text-sm text-ink-3">
                          Chưa có dữ liệu phân tích chủ đề (cần ít nhất một lượt nộp bài).
                        </td>
                      </tr>
                    ) : (
                      report.topics.map((t) => (
                        <tr key={t.topic_key}>
                          <td className="px-4 py-3 font-medium">{t.topic}</td>
                          <td className="px-4 py-3 text-xs text-ink-2">
                            {t.correct_count} / {t.wrong_count} / {t.skipped_count}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            {t.accuracy !== null ? `${Math.round(t.accuracy * 100)}%` : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="students">
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-secondary/60 text-left text-xs text-ink-3">
                      <th className="px-4 py-3 font-semibold">Sinh viên</th>
                      <th className="px-4 py-3 font-semibold">Số lượt nộp</th>
                      <th className="px-4 py-3 text-right font-semibold">Điểm TB</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {students.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-10 text-center text-sm text-ink-3">
                          Chưa có sinh viên nào tham gia lớp học này.
                        </td>
                      </tr>
                    ) : (
                      students.map((s) => (
                        <tr key={s.student_id}>
                          <td className="px-4 py-3 font-medium">
                            {s.full_name}
                            {s.left_at && (
                              <span className="ml-2 text-xs text-ink-3">(Đã rời lớp)</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-2">
                            {s.submitted_count} lượt ({s.submitted_quiz_count} quiz)
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            {s.average_score !== null ? `${Math.round(s.average_score)}%` : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            <TabsContent value="attempts">
              <div className="overflow-hidden rounded-xl border border-border bg-card">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-border bg-secondary/60 text-left text-xs text-ink-3">
                      <th className="px-4 py-3 font-semibold">Sinh viên / Quiz</th>
                      <th className="px-4 py-3 font-semibold">Thời gian nộp</th>
                      <th className="px-4 py-3 text-right font-semibold">Điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {attempts.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="px-4 py-10 text-center text-sm text-ink-3">
                          Chưa có lượt nộp bài nào trong lớp học này.
                        </td>
                      </tr>
                    ) : (
                      attempts.map((a) => (
                        <tr key={a.id}>
                          <td className="px-4 py-3">
                            <Link href={`/attempts/${a.id}`} className="font-medium hover:text-primary">
                              {a.student_name} — {a.title}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-3">
                            {a.submitted_at ? formatDate(a.submitted_at) : "—"}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums">
                            {a.score !== null ? `${Math.round(a.score)}%` : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ReportsContent />
    </Suspense>
  );
}
