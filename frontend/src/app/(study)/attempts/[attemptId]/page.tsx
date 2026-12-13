"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { api, errorMessage, jsonBody } from "@/lib/api";
import { scopeLabel, type Attempt, type AttemptDetail } from "@/lib/attempts";
import { cn } from "@/lib/utils";

const KEYS = ["A", "B", "C", "D"];

export default function AttemptPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();

  const [attempt, setAttempt] = useState<AttemptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const loadAttempt = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setAttempt(await api<AttemptDetail>(`/attempts/${attemptId}`));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [attemptId]);

  useEffect(() => {
    const t = setTimeout(() => void loadAttempt(), 0);
    return () => clearTimeout(t);
  }, [loadAttempt]);

  async function selectChoice(questionId: string, choiceIndex: number) {
    if (!attempt || attempt.status !== "in_progress") return;
    setAttempt((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) =>
              q.id === questionId ? { ...q, selected_index: choiceIndex } : q,
            ),
          }
        : prev,
    );
    try {
      await api(`/attempts/${attemptId}/answers`, {
        method: "PATCH",
        body: JSON.stringify({
          question_id: questionId,
          selected_index: choiceIndex,
        }),
      });
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function submitAttempt() {
    setSubmitting(true);
    try {
      const graded = await api<AttemptDetail>(`/attempts/${attemptId}/submit`, {
        method: "POST",
      });
      setAttempt(graded);
      setConfirmSubmit(false);
      toast.success("Đã nộp bài và chấm điểm.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function retryWrongOnly() {
    if (!attempt) return;
    setRetrying(true);
    try {
      const next = await api<Attempt>(
        `/quizzes/${attempt.quiz_id}/attempts`,
        jsonBody({
          scope: "wrong_only",
          source_attempt_id: attempt.id,
          purpose: "practice",
        }),
      );
      router.push(`/attempts/${next.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRetrying(false);
    }
  }

  if (loading) return <LoadingState label="Đang tải bài làm..." />;
  if (error || !attempt) return <ErrorState message={error || "Không tìm thấy lượt làm bài."} retry={loadAttempt} />;

  const isSubmitted = attempt.status === "submitted";
  const answeredCount = attempt.questions.filter((q) => q.selected_index !== null).length;
  const wrongCount = isSubmitted
    ? attempt.questions.filter((q) => !q.is_correct).length
    : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <Link href={`/quizzes/${attempt.quiz_id}`} className="text-xs text-ink-3 hover:underline">
            Quiz / {scopeLabel[attempt.scope]}
          </Link>
          <h1 className="font-editorial mt-1 text-3xl font-semibold">
            {attempt.title}
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            {isSubmitted
              ? `Kết quả: ${attempt.correct_count}/${attempt.question_count} câu đúng (${Math.round(attempt.score ?? 0)}%)`
              : `Đã trả lời ${answeredCount}/${attempt.question_count} câu · Tự động lưu lựa chọn`}
          </p>
        </div>

        <div className="flex gap-2">
          {!isSubmitted ? (
            <Button disabled={submitting} onClick={() => setConfirmSubmit(true)}>
              {submitting ? "Đang chấm..." : "Nộp bài"}
            </Button>
          ) : (
            <>
              {wrongCount > 0 && (
                <Button variant="outline" disabled={retrying} onClick={retryWrongOnly}>
                  <RotateCcw className="size-4" />
                  Luyện {wrongCount} câu sai
                </Button>
              )}
              <Link href={`/quizzes/${attempt.quiz_id}`}>
                <Button>Quay lại quiz</Button>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Questions List */}
      <div className="space-y-5">
        {attempt.questions.map((q, idx) => (
          <article
            key={q.id}
            className="rounded-xl border border-border bg-card p-6"
          >
            <div className="mb-3 flex items-center justify-between text-xs text-ink-3">
              <span>
                Câu {idx + 1} / {attempt.question_count} · {q.topic}
              </span>
              {isSubmitted && (
                <span
                  className={cn(
                    "font-semibold",
                    q.is_correct ? "text-status-ok" : "text-status-danger",
                  )}
                >
                  {q.is_correct ? "Chính xác" : "Chưa đúng"}
                </span>
              )}
            </div>

            <h2 className="text-[15.5px] font-semibold leading-relaxed">
              {q.question}
            </h2>

            <div className="mt-4 space-y-2">
              {q.choices.map((choice, cIdx) => {
                const isSelected = q.selected_index === cIdx;
                const isRight = isSubmitted && q.correct_index === cIdx;
                const isWrongPick = isSubmitted && isSelected && !q.is_correct;

                return (
                  <button
                    key={cIdx}
                    type="button"
                    disabled={isSubmitted}
                    onClick={() => selectChoice(q.id, cIdx)}
                    className={cn(
                      "flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors",
                      !isSubmitted &&
                        (isSelected
                          ? "border-primary bg-accent font-medium text-accent-foreground"
                          : "border-border hover:border-foreground/40 hover:bg-secondary/40"),
                      isRight && "border-[var(--ok)] bg-[var(--accent-soft)] font-medium",
                      isWrongPick && "border-destructive bg-destructive/10",
                    )}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded bg-secondary text-xs font-semibold text-foreground">
                      {KEYS[cIdx] ?? cIdx + 1}
                    </span>
                    <span className="pt-0.5">{choice}</span>
                  </button>
                );
              })}
            </div>

            {isSubmitted && q.explanation && (
              <div className="mt-4 rounded-lg border border-border bg-secondary/50 p-4 text-xs leading-relaxed">
                <div className="font-semibold text-foreground">Giải thích</div>
                <p className="mt-1 text-ink-2">{q.explanation}</p>
                {q.sources && q.sources.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {q.sources.map((s, sIdx) => (
                      <Link
                        key={`${s.chunk_id}-${sIdx}`}
                        href={`/documents/${s.document_id}?page=${s.page_number}`}
                        className="rounded bg-accent px-2 py-0.5 font-semibold text-accent-foreground hover:opacity-80"
                      >
                        Mở nguồn: Trang {s.page_number}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
      <ConfirmDialog
        open={confirmSubmit}
        onOpenChange={setConfirmSubmit}
        title="Nộp bài và chấm điểm?"
        description={`Bạn đã trả lời ${answeredCount}/${attempt.question_count} câu hỏi. Sau khi nộp bài, hệ thống sẽ chấm điểm ngay lập tức.`}
        confirmLabel="Nộp bài ngay"
        pending={submitting}
        onConfirm={submitAttempt}
      />
    </div>
  );
}
