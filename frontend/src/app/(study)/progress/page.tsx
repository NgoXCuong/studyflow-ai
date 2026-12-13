"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { AppSelect } from "@/components/app-select";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { api, errorMessage } from "@/lib/api";
import { listAll, type Course } from "@/lib/courses";
import { topicStatusLabel, type CourseAnalysis } from "@/lib/learning-analysis";
import { STUDY_PHOTOS, toPercent } from "@/lib/photos";
import { cn } from "@/lib/utils";

function ProgressContent() {
  const searchParams = useSearchParams();
  const [courses, setCourses] = useState<Course[]>([]);
  const [courseId, setCourseId] = useState(searchParams.get("course_id") ?? "");
  const [analysis, setAnalysis] = useState<CourseAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    listAll<Course>("/courses")
      .then((list) => {
        setCourses(list);
        if (!courseId && list.length > 0) setCourseId(list[0].id);
      })
      .catch((err) => setError(errorMessage(err)));
  }, [courseId]);

  const loadAnalysis = useCallback(async () => {
    if (!courseId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      setAnalysis(
        await api<CourseAnalysis>(`/courses/${courseId}/learning-analysis`),
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    const t = setTimeout(() => void loadAnalysis(), 0);
    return () => clearTimeout(t);
  }, [loadAnalysis]);

  const thresholdPct = toPercent(analysis?.review_threshold) ?? 70;
  const topics = analysis?.topics ?? [];
  const onTrackCount = topics.filter((t) => t.status === "on_track").length;
  const needReviewCount = topics.filter((t) => t.status === "needs_review").length;

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] items-start">
      {/* Left Architectural Report Card */}
      <aside className="overflow-hidden rounded-2xl border border-border bg-card lg:sticky lg:top-[80px]">
        <div className="relative h-44 overflow-hidden">
          <img
            src={STUDY_PHOTOS.swissLibrary}
            alt="Thư viện kiến trúc tối giản"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 text-white">
            <h1 className="font-editorial text-2xl font-semibold">
              Phân tích chủ đề
            </h1>
            <p className="text-xs text-white/80">
              Ngưỡng đạt: {thresholdPct}% · Tối thiểu {analysis?.minimum_questions ?? 5} câu
            </p>
          </div>
        </div>

        <div className="space-y-4 p-5">
          {courses.length > 0 && (
            <div className="space-y-1.5">
              <label htmlFor="progress-course" className="text-xs font-medium text-ink-3">
                Chọn môn học
              </label>
              <AppSelect
                id="progress-course"
                ariaLabel="Chọn môn học"
                className="w-full"
                value={courseId}
                onValueChange={setCourseId}
                options={courses.map((c) => ({ value: c.id, label: c.title }))}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
              <div className="text-xs text-ink-3">Đạt ngưỡng</div>
              <div className="mt-1 text-2xl font-bold text-status-ok tabular-nums">
                {onTrackCount}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
              <div className="text-xs text-ink-3">Cần ôn tập</div>
              <div className="mt-1 text-2xl font-bold text-status-warn tabular-nums">
                {needReviewCount}
              </div>
            </div>
          </div>

          {courseId && (
            <Link href={`/study-plans?course_id=${courseId}`} className="block">
              <Button className="w-full">Lập kế hoạch ôn theo điểm yếu</Button>
            </Link>
          )}
        </div>
      </aside>

      {/* Right Topic Cards */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-5 border-b border-border pb-4">
          <h2 className="font-editorial text-2xl font-semibold">
            Chi tiết từng chủ đề ({topics.length})
          </h2>
          <p className="mt-1 text-xs text-ink-3">
            Chỉ tính kết quả gần nhất ở các lượt làm toàn bộ. Kết quả luyện riêng câu sai được theo dõi riêng.
          </p>
        </div>

        {loading ? (
          <LoadingState label="Đang phân tích kết quả theo chủ đề..." />
        ) : error ? (
          <ErrorState message={error} retry={loadAnalysis} />
        ) : topics.length === 0 ? (
          <EmptyState
            title="Chưa có dữ liệu phân tích"
            description="Hoàn thành các bài quiz trong môn học để hệ thống tổng hợp tỷ lệ đúng theo từng chủ đề."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {topics.map((t) => {
              const pct = toPercent(t.accuracy);
              const initPct = toPercent(t.initial_accuracy);
              return (
                <article
                  key={t.topic_key}
                  className="flex flex-col justify-between rounded-xl border border-border bg-background/50 p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-semibold leading-snug">{t.topic}</h3>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold",
                          t.status === "on_track" && "bg-[var(--accent-soft)] text-status-ok",
                          t.status === "needs_review" && "bg-[var(--note-bg)] text-status-warn",
                          t.status === "insufficient_data" && "bg-secondary text-ink-3",
                        )}
                      >
                        {topicStatusLabel[t.status]}
                      </span>
                    </div>

                    <div className="mt-3 flex items-baseline justify-between text-xs">
                      <span className="text-ink-2">
                        {t.correct_count}/{t.question_count} câu đúng
                        {initPct !== null ? ` · Ban đầu ${initPct}%` : ""}
                      </span>
                      <span className="font-bold tabular-nums">
                        {pct !== null ? `${pct}%` : "—"}
                      </span>
                    </div>

                    <div className="relative mt-2 h-2 overflow-hidden rounded-full bg-secondary">
                      {pct !== null && (
                        <div
                          className={cn(
                            "h-full rounded-full",
                            t.status === "on_track"
                              ? "bg-[var(--ok)]"
                              : "bg-[var(--warn)]",
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      )}
                      <div
                        className="absolute inset-y-0 w-0.5 bg-foreground/40"
                        style={{ left: `${thresholdPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex gap-2 border-t border-border pt-3">
                    {t.document_id && (
                      <Link
                        href={`/documents/${t.document_id}${t.page_number ? `?page=${t.page_number}` : ""}`}
                      >
                        <Button size="xs" variant="outline">
                          Đọc nguồn
                        </Button>
                      </Link>
                    )}
                    {t.quiz_id && (
                      <Link href={`/quizzes/${t.quiz_id}`}>
                        <Button size="xs">Làm quiz</Button>
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProgressPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ProgressContent />
    </Suspense>
  );
}
