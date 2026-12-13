"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ClipboardList, Play, Search } from "lucide-react";
import { useUser } from "@/components/app-shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorMessage, formatDate } from "@/lib/api";
import { listAll } from "@/lib/courses";
import { STUDY_PHOTOS } from "@/lib/photos";
import { difficultyLabels, type QuizListItem } from "@/lib/quizzes";
import { cn } from "@/lib/utils";

export default function QuizzesPage() {
  const { user } = useUser();
  const [quizzes, setQuizzes] = useState<QuizListItem[]>([]);
  const [filter, setFilter] = useState<"all" | "mine" | "assigned">("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setQuizzes(await listAll<QuizListItem>("/quizzes"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadQuizzes(), 0);
    return () => clearTimeout(t);
  }, [loadQuizzes]);

  const filtered = quizzes.filter((q) => {
    if (filter === "mine" && !q.is_owner) return false;
    if (filter === "assigned" && !q.classroom_id) return false;
    const text = `${q.title} ${q.course_title} ${q.document_title}`.toLowerCase();
    return text.includes(query.trim().toLowerCase());
  });

  const activeCount = quizzes.filter((q) => Boolean(q.active_attempt_id)).length;

  return (
    <div className="space-y-6">
      {/* Compact Split Header Card with Quick Stats & Search */}
      <section className="grid overflow-hidden rounded-2xl border border-border bg-card lg:h-[184px] lg:grid-cols-[1.35fr_0.65fr]">
        <div className="flex flex-col justify-between gap-3 p-5 sm:px-6 sm:py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-editorial text-2xl font-semibold sm:text-3xl">
                {user.role === "teacher" ? "Quiz & giao bài" : "Thư viện Quiz & luyện tập"}
              </h1>
              <p className="mt-1 max-w-xl text-sm text-ink-2">
                Ôn tập trắc nghiệm tự soạn hoặc sinh từ tài liệu gốc, tự động chấm điểm kèm giải thích và nguồn trang PDF.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <div className="rounded-lg border border-border bg-secondary/50 px-3 py-1.5 text-center">
                <div className="text-base font-bold tabular-nums">{quizzes.length}</div>
                <div className="text-[11px] text-ink-3">Tổng bộ</div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/50 px-3 py-1.5 text-center">
                <div className="text-base font-bold text-primary tabular-nums">
                  {quizzes.filter((q) => q.status === "published").length}
                </div>
                <div className="text-[11px] text-ink-3">Đã phát hành</div>
              </div>
              <div className="rounded-lg border border-border bg-secondary/50 px-3 py-1.5 text-center">
                <div className="text-base font-bold text-status-warn tabular-nums">
                  {quizzes.filter((q) => q.status === "draft").length}
                </div>
                <div className="text-[11px] text-ink-3">Bản nháp</div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-border bg-secondary/70 p-1 text-xs">
              {(
                [
                  ["all", `Tất cả (${quizzes.length})`],
                  ["mine", "Của tôi"],
                  ["assigned", "Lớp học"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setFilter(k)}
                  className={cn(
                    "rounded-md px-3 py-1.5 font-medium transition-colors",
                    filter === k
                      ? "bg-card font-semibold text-primary shadow-xs"
                      : "text-ink-2 hover:text-foreground",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <Input
                placeholder="Tìm tên quiz, môn học..."
                className="h-9 pl-9 text-sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="relative h-40 overflow-hidden border-t border-border lg:h-full lg:border-l lg:border-t-0">
          <img
            src={STUDY_PHOTOS.quizDesk}
            alt="Bàn ôn tập trắc nghiệm"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-3 bottom-3 rounded-lg bg-black/75 px-3 py-2 text-xs text-white backdrop-blur-sm">
            {activeCount > 0
              ? `Bạn có ${activeCount} lượt làm bài đang lưu dở`
              : "Mở tài liệu PDF bất kỳ để tự soạn hoặc dùng AI sinh Quiz"}
          </div>
        </div>
      </section>

      {/* Quiz Cards Grid (distinct from table view) */}
      <section className="rounded-2xl border border-border bg-card p-6">
        {loading ? (
          <LoadingState label="Đang tải danh sách quiz..." />
        ) : error ? (
          <ErrorState message={error} retry={loadQuizzes} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Chưa có bộ quiz nào"
            description="Mở một tài liệu PDF đã xử lý xong để tạo bộ quiz mới bằng AI."
            action={
              <Link href="/courses">
                <Button>Mở tủ môn học</Button>
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((q) => (
              <article
                key={q.id}
                className="flex flex-col justify-between rounded-xl border border-border bg-background/50 p-5 transition-colors hover:border-primary"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="rounded bg-accent px-2 py-0.5 font-semibold text-accent-foreground">
                      {difficultyLabels[q.difficulty]} · {q.question_count} câu
                    </span>
                    <span className="text-ink-3">{formatDate(q.created_at)}</span>
                  </div>

                  <Link
                    href={`/quizzes/${q.id}`}
                    className="font-editorial mt-3 block text-lg font-semibold leading-snug hover:text-primary"
                  >
                    {q.title}
                  </Link>

                  <div className="mt-2 flex items-center gap-1.5 text-xs text-ink-2">
                    <ClipboardList className="size-3.5 shrink-0 text-ink-3" />
                    <span className="truncate">
                      {q.course_title} · {q.document_title}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-3.5">
                  <span className="text-xs text-ink-3">
                    {q.classroom_title ? `Lớp: ${q.classroom_title}` : "Quiz cá nhân"}
                  </span>
                  <div className="flex gap-2">
                    {q.active_attempt_id && (
                      <Link href={`/attempts/${q.active_attempt_id}`}>
                        <Button size="xs">
                          <Play className="size-3" />
                          Làm tiếp
                        </Button>
                      </Link>
                    )}
                    <Link href={`/quizzes/${q.id}`}>
                      <Button size="xs" variant="outline">
                        {user.role === "teacher" ? "Kết quả" : "Mở quiz"}
                      </Button>
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
