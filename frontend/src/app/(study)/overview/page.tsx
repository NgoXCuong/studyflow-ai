"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { Check, Clock, Play, Plus, QrCode } from "lucide-react";
import { toast } from "sonner";
import { AppSelect } from "@/components/app-select";
import { ErrorState, LoadingState } from "@/components/feedback";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { api, errorMessage, formatDate } from "@/lib/api";
import { listAll, type Course } from "@/lib/courses";
import { topicStatusLabel } from "@/lib/learning-analysis";
import type { OverviewTask, StudentOverview } from "@/lib/overview";
import { pickCourseCover, STUDY_PHOTOS, toPercent } from "@/lib/photos";
import { cn } from "@/lib/utils";

const taskKindLabel: Record<string, string> = {
  read: "Đọc tài liệu",
  quiz: "Làm quiz",
  review: "Ôn chủ đề",
  read_document: "Đọc tài liệu",
  take_quiz: "Làm quiz",
  review_wrong: "Luyện câu sai",
  review_topic: "Ôn chủ đề",
};

function formatTimeHm(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(iso));
}

function OverviewContent() {
  const { theme } = useTheme();
  const searchParams = useSearchParams();
  const initialCourseId = searchParams.get("course_id") ?? "";

  const [courseId, setCourseId] = useState(initialCourseId);
  const [courses, setCourses] = useState<Course[]>([]);
  const [overview, setOverview] = useState<StudentOverview | null>(null);
  const [tab, setTab] = useState<"today" | "overdue">("today");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [completingId, setCompletingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [courseList, data] = await Promise.all([
        listAll<Course>("/courses"),
        api<StudentOverview>(
          courseId
            ? `/overview?course_id=${encodeURIComponent(courseId)}`
            : "/overview",
        ),
      ]);
      setCourses(courseList);
      setOverview(data);
      if (data.today_count === 0 && data.overdue_count > 0) {
        setTab("overdue");
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 0);
    return () => clearTimeout(t);
  }, [loadData]);

  async function markTaskDone(task: OverviewTask) {
    setCompletingId(task.id);
    try {
      await api(`/study-plans/${task.plan_id}/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({ completed: true }),
      });
      toast.success("Đã đánh dấu hoàn thành nhiệm vụ.");
      await loadData();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCompletingId(null);
    }
  }

  if (loading && !overview) return <LoadingState label="Đang tải tổng quan học tập..." />;
  if (error && !overview) return <ErrorState message={error} retry={loadData} />;
  if (!overview) return null;

  const activeTasks = tab === "today" ? overview.today_tasks : overview.overdue_tasks;
  const analysis = overview.analysis;
  const topTopics = (analysis?.topics ?? []).slice(0, 6);
  const thresholdPct = toPercent(analysis?.review_threshold) ?? 70;

  return (
    <div className="space-y-6">
      {/* Row 1: Bento Hero (7 cols) + Sticky Note Schedule (5 cols) */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="relative flex min-h-[270px] overflow-hidden rounded-2xl border border-border lg:col-span-7">
          <img
            src={
              theme === "dark"
                ? STUDY_PHOTOS.heroNight
                : STUDY_PHOTOS.overviewLibrary
            }
            alt="Phòng đọc đại học StudyFlow"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="relative z-10 flex w-full flex-col justify-end bg-gradient-to-t from-black/85 via-black/45 to-black/15 p-6 text-white sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
              <span className="rounded bg-white/15 px-2 py-0.5 backdrop-blur-sm">
                {overview.date} · {overview.timezone}
              </span>
              <span>
                Tiến độ kế hoạch: {overview.plan_progress.completed_task_count}/
                {overview.plan_progress.task_count} nhiệm vụ
              </span>
            </div>
            <h1 className="font-editorial mt-2.5 max-w-[22ch] text-3xl font-semibold leading-tight">
              Học sâu từ từng trang giáo trình gốc.
            </h1>
            <p className="mt-1.5 max-w-[52ch] text-sm text-white/85">
              {overview.today_count > 0
                ? `Hôm nay bạn còn ${overview.today_count} nhiệm vụ theo lịch`
                : "Hôm nay lịch ôn đang trống"}
              {overview.overdue_count > 0
                ? ` và ${overview.overdue_count} nhiệm vụ quá hạn cần xử lý.`
                : " — bạn có thể mở môn học để đọc PDF hoặc luyện thêm Quiz."}
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link href="/courses">
                <Button size="sm">Mở tủ môn học</Button>
              </Link>
              <Link href="/study-plans">
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/35 bg-white/15 text-white hover:bg-white/25 hover:text-white"
                >
                  Xem kế hoạch ôn thi
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Sticky Note Panel */}
        <aside className="sticky-note flex flex-col justify-between rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[var(--note-border)] pb-3">
              <h2 className="font-editorial text-xl font-semibold">
                Lịch ôn tập
              </h2>
              <div className="flex gap-1 text-xs">
                <button
                  type="button"
                  onClick={() => setTab("today")}
                  className={cn(
                    "rounded px-2.5 py-1 font-medium transition-colors",
                    tab === "today"
                      ? "bg-black/15 font-semibold"
                      : "opacity-75 hover:opacity-100",
                  )}
                >
                  Hôm nay ({overview.today_count})
                </button>
                <button
                  type="button"
                  onClick={() => setTab("overdue")}
                  className={cn(
                    "rounded px-2.5 py-1 font-medium transition-colors",
                    tab === "overdue"
                      ? "bg-black/15 font-semibold"
                      : "opacity-75 hover:opacity-100",
                  )}
                >
                  Quá hạn ({overview.overdue_count})
                </button>
              </div>
            </div>

            {activeTasks.length === 0 ? (
              <div className="py-7 text-center text-sm opacity-85">
                <p>
                  {tab === "today"
                    ? "Không còn nhiệm vụ nào trong hôm nay."
                    : "Không có nhiệm vụ quá hạn."}
                </p>
                <Link
                  href="/study-plans"
                  className="mt-2 inline-block text-xs font-semibold underline"
                >
                  Tạo kế hoạch ôn tập mới
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-dashed divide-[var(--note-border)]">
                {activeTasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 py-2.5 text-sm"
                  >
                    <button
                      type="button"
                      disabled={completingId === task.id}
                      onClick={() => markTaskDone(task)}
                      aria-label="Đánh dấu hoàn thành"
                      className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded border border-current hover:bg-black/10"
                    >
                      <Check className="size-3 opacity-0 hover:opacity-100" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold leading-snug">
                        {formatTimeHm(task.scheduled_at)} — {task.topic}
                      </div>
                      <div className="mt-0.5 text-xs opacity-80">
                        {task.course_title} · {taskKindLabel[task.kind] ?? task.kind} ·{" "}
                        {task.duration_minutes} phút
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[var(--note-border)] pt-3 text-xs">
            <span>
              {overview.plan_progress.unscheduled_task_count > 0
                ? `${overview.plan_progress.unscheduled_task_count} nhiệm vụ chưa xếp được lịch`
                : `${overview.plan_progress.plan_count} kế hoạch đang theo dõi`}
            </span>
            <Link href="/study-plans" className="font-semibold underline">
              Quản lý lịch
            </Link>
          </div>
        </aside>
      </section>

      {/* Row 2: Contained Course Shelf Card (always balanced 3 columns) */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-editorial text-2xl font-semibold">
              Môn học của bạn
            </h2>
            <p className="text-xs text-ink-3">
              Mở môn học để tải PDF, hỏi đáp có dẫn nguồn, tạo Flashcard và Sơ đồ tư duy.
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/classrooms">
              <Button variant="outline" size="sm">
                <QrCode className="size-3.5" />
                Tham gia lớp
              </Button>
            </Link>
            <Link href="/courses">
              <Button size="sm">Xem tất cả ({courses.length})</Button>
            </Link>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-3">
          {courses.slice(0, 3).map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.id}`}
              className="group overflow-hidden rounded-xl border border-border bg-background/50 transition-colors hover:border-primary"
            >
              <div className="relative h-40 overflow-hidden">
                <img
                  src={pickCourseCover(course.id)}
                  alt={course.title}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-3 top-3 rounded bg-black/75 px-2.5 py-0.5 text-[11.5px] font-medium text-white">
                  {course.kind === "personal" ? "Môn cá nhân" : "Môn lớp học"}
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-editorial text-lg font-semibold leading-snug group-hover:text-primary">
                  {course.title}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs text-ink-2">
                  {course.description || "Mở môn học để quản lý tài liệu PDF, hỏi đáp và luyện tập."}
                </p>
              </div>
            </Link>
          ))}

          {/* Fill remaining visual slots with helpful photo action cards when < 3 courses */}
          {courses.length < 3 && (
            <Link
              href="/courses"
              className="group flex flex-col overflow-hidden rounded-xl border border-dashed border-border bg-secondary/40 transition-colors hover:border-primary"
            >
              <div className="relative h-40 overflow-hidden">
                <img
                  src={STUDY_PHOTOS.studyPlanCoffee}
                  alt="Tạo thêm môn học mới"
                  className="h-full w-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-black/35" />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded bg-primary px-2.5 py-0.5 text-[11.5px] font-semibold text-primary-foreground">
                  <Plus className="size-3" />
                  Môn mới
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-editorial text-lg font-semibold group-hover:text-primary">
                  Thêm môn học cá nhân
                </h3>
                <p className="mt-1 text-xs text-ink-2">
                  Tải giáo trình PDF, phân chương và lập chỉ mục RAG bằng Ollama cục bộ.
                </p>
              </div>
            </Link>
          )}

          {courses.length < 2 && (
            <Link
              href="/classrooms"
              className="group flex flex-col overflow-hidden rounded-xl border border-dashed border-border bg-secondary/40 transition-colors hover:border-primary"
            >
              <div className="relative h-40 overflow-hidden">
                <img
                  src={STUDY_PHOTOS.campusHall}
                  alt="Tham gia lớp học đại học"
                  className="h-full w-full object-cover opacity-85"
                />
                <div className="absolute inset-0 bg-black/35" />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded bg-black/75 px-2.5 py-0.5 text-[11.5px] font-medium text-white">
                  <QrCode className="size-3" />
                  Lớp học
                </span>
              </div>
              <div className="p-4">
                <h3 className="font-editorial text-lg font-semibold group-hover:text-primary">
                  Tham gia lớp bằng mã / QR
                </h3>
                <p className="mt-1 text-xs text-ink-2">
                  Nhận slide bài giảng và bài tập quiz trực tiếp từ giảng viên phụ trách.
                </p>
              </div>
            </Link>
          )}
        </div>
      </section>

      {/* Row 3: 3-Column Bento (Topic Analysis 6 + Active Quiz 3 + Recent Results 3) */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-editorial text-xl font-semibold">
                Độ chính xác theo chủ đề
              </h2>
              <p className="text-xs text-ink-3">
                Ngưỡng đạt: {thresholdPct}% · Tối thiểu {analysis?.minimum_questions ?? 5} câu khác nhau
              </p>
            </div>
            {courses.length > 0 && (
              <AppSelect
                ariaLabel="Chọn môn học để phân tích"
                size="sm"
                value={courseId || analysis?.course_id || ""}
                onValueChange={setCourseId}
                options={courses.map((c) => ({ value: c.id, label: c.title }))}
              />
            )}
          </div>

          {topTopics.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-secondary/40 p-5 text-sm text-ink-2">
              Chưa có dữ liệu làm bài cho môn học này. Hoàn thành ít nhất một lượt quiz để hệ thống phân tích chủ đề cần ôn.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {topTopics.map((topic) => {
                const pct = toPercent(topic.accuracy);
                const barColor =
                  topic.status === "on_track"
                    ? "bg-[var(--ok)]"
                    : topic.status === "needs_review"
                      ? "bg-[var(--warn)]"
                      : "bg-border";

                return (
                  <div key={topic.topic_key} className="py-3">
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="font-medium">{topic.topic}</span>
                      <span
                        className={cn(
                          "text-xs font-semibold tabular-nums",
                          topic.status === "on_track" && "text-status-ok",
                          topic.status === "needs_review" && "text-status-warn",
                          topic.status === "insufficient_data" && "text-ink-3",
                        )}
                      >
                        {pct !== null
                          ? `${pct}% · ${topicStatusLabel[topic.status]}`
                          : topicStatusLabel[topic.status]}
                      </span>
                    </div>
                    <div className="relative mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                      {pct !== null && (
                        <div
                          className={cn("h-full rounded-full", barColor)}
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div
                        className="absolute inset-y-0 w-0.5 bg-foreground/35"
                        style={{ left: `${thresholdPct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-ink-3">
                      <span>
                        {topic.correct_count}/{topic.question_count} câu đúng
                      </span>
                      {topic.document_id && (
                        <Link
                          href={`/documents/${topic.document_id}${topic.page_number ? `?page=${topic.page_number}` : ""}`}
                          className="font-medium text-primary hover:underline"
                        >
                          Mở tài liệu
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {analysis && (
            <div className="mt-4 border-t border-border pt-3 text-right">
              <Link
                href={`/progress?course_id=${encodeURIComponent(analysis.course_id)}`}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Xem phân tích chi tiết
              </Link>
            </div>
          )}
        </div>

        {/* Active Attempts */}
        <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-3">
          <h2 className="font-editorial text-xl font-semibold">
            Quiz đang làm dở
          </h2>
          {overview.active_attempts.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-border bg-secondary/40 p-4 text-xs text-ink-2">
              Không có lượt làm bài nào đang dở.
              <div className="mt-2">
                <Link href="/quizzes" className="font-semibold text-primary hover:underline">
                  Mở thư viện Quiz
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-border">
              {overview.active_attempts.map((a) => (
                <div key={a.id} className="space-y-2 py-3">
                  <div className="truncate text-sm font-medium">{a.title}</div>
                  <div className="flex items-center gap-1.5 text-xs text-ink-3">
                    <Clock className="size-3" />
                    <span>
                      {a.answered_count}/{a.question_count} câu
                    </span>
                  </div>
                  <Link href={`/attempts/${a.id}`}>
                    <Button size="xs" variant="outline" className="w-full">
                      <Play className="size-3" />
                      Làm tiếp
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Results */}
        <div className="rounded-2xl border border-border bg-card p-6 lg:col-span-3">
          <h2 className="font-editorial text-xl font-semibold">
            Kết quả gần đây
          </h2>
          {overview.recent_attempts.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-border bg-secondary/40 p-4 text-xs text-ink-2">
              Chưa có lượt làm bài nào được nộp.
            </div>
          ) : (
            <div className="mt-3 divide-y divide-border">
              {overview.recent_attempts.map((a) => (
                <Link
                  key={a.id}
                  href={`/attempts/${a.id}`}
                  className="flex items-center justify-between gap-2 py-2.5 text-sm hover:text-primary"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{a.title}</div>
                    <div className="text-[11.5px] text-ink-3">
                      {a.submitted_at ? formatDate(a.submitted_at) : ""}
                    </div>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {a.score !== null ? `${toPercent(a.score)}%` : "—"}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function OverviewPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <OverviewContent />
    </Suspense>
  );
}
