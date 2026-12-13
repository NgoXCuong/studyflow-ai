"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  RotateCcw,
  Share2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { ErrorState, LoadingState } from "@/components/feedback";
import { MindmapCanvas } from "@/components/mindmap-canvas";
import { SharedShell } from "@/components/shared-shell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, errorMessage, formatDate } from "@/lib/api";
import { difficultyLabels } from "@/lib/quizzes";
import type { MindNode } from "@/lib/study-materials";
import { cn } from "@/lib/utils";

type SharedCard = {
  front: string;
  back: string;
  excerpt?: { page_number: number; text: string } | null;
};

type SharedQuizQuestion = {
  id: string;
  question: string;
  choices: string[];
  correct_index: number;
  explanation: string;
  topic: string;
};

type SharedDetail = {
  code: string;
  kind: "flashcards" | "mindmap" | "quiz";
  title: string;
  owner_name: string;
  created_at: string;
  payload: {
    cards?: SharedCard[];
    nodes?: MindNode[];
    difficulty?: "easy" | "medium" | "hard";
    questions?: SharedQuizQuestion[];
  };
};

export default function SharedViewerPage() {
  const { code } = useParams<{ code: string }>();
  const router = useRouter();

  const [data, setData] = useState<SharedDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [otherCode, setOtherCode] = useState("");

  // Flashcard state
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Quiz practice state
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const loadShare = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api<SharedDetail>(
        `/shares/${encodeURIComponent(code)}`,
        {},
        false,
      );
      setData(res);
      setCardIdx(0);
      setFlipped(false);
      setAnswers({});
      setSubmitted(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    const t = setTimeout(() => void loadShare(), 0);
    return () => clearTimeout(t);
  }, [loadShare]);

  const cards = data?.payload.cards ?? [];
  const nodes: MindNode[] = (data?.payload.nodes ?? []).map((n) => ({
    ...n,
    source_ids: n.source_ids ?? [],
  }));
  const questions = data?.payload.questions ?? [];

  const quizScore = submitted
    ? questions.filter((q) => answers[q.id] === q.correct_index).length
    : 0;

  return (
    <SharedShell>
      {/* Top Action Bar: Back + Quick Open Another Code */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="size-4" />
            Quay lại
          </Button>
          <Link href="/shared">
            <Button variant="ghost" size="sm">
              Nhập mã khác
            </Button>
          </Link>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (otherCode.trim()) {
              router.push(`/shared/${encodeURIComponent(otherCode.trim().toUpperCase())}`);
              setOtherCode("");
            }
          }}
          className="flex items-center gap-1.5"
        >
          <Input
            value={otherCode}
            onChange={(e) => setOtherCode(e.target.value)}
            placeholder="Dán mã SF-..."
            className="h-9 w-44 font-mono text-xs uppercase"
          />
          <Button type="submit" size="sm" variant="outline">
            Mở mã
          </Button>
        </form>
      </div>

      {loading ? (
        <LoadingState label="Đang mở học liệu chia sẻ..." />
      ) : error || !data ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-border bg-card p-8 text-center">
          <ErrorState message={error || "Không tìm thấy mã chia sẻ này."} retry={loadShare} />
          <Link href="/shared" className="mt-4 inline-block">
            <Button variant="outline">Nhập lại mã khác</Button>
          </Link>
        </div>
      ) : (
        <>
          {/* Header Info Card */}
          <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border bg-card p-6">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  {data.kind === "flashcards"
                    ? "Flashcard"
                    : data.kind === "mindmap"
                      ? "Sơ đồ tư duy"
                      : "Bộ Quiz"}
                </Badge>
                <span className="rounded bg-secondary px-2 py-0.5 font-mono text-xs font-semibold text-foreground">
                  {data.code}
                </span>
                {data.payload.difficulty && (
                  <Badge variant="outline">
                    {difficultyLabels[data.payload.difficulty]}
                  </Badge>
                )}
              </div>
              <h1 className="font-editorial mt-2 text-2xl font-semibold sm:text-3xl">
                {data.title}
              </h1>
              <p className="mt-1 text-xs text-ink-3">
                Chia sẻ bởi <strong className="text-foreground">{data.owner_name}</strong> ·{" "}
                {formatDate(data.created_at)}
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void navigator.clipboard.writeText(data.code);
                toast.success(`Đã sao chép mã ${data.code}`);
              }}
            >
              <Copy className="size-3.5" />
              Chép mã {data.code}
            </Button>
          </section>

          {/* 1. FLASHCARDS 3D VIEWER */}
          {data.kind === "flashcards" && cards.length > 0 && (
            <section className="mx-auto max-w-2xl space-y-5">
              <div
                className="cursor-pointer select-none"
                style={{ perspective: "1200px" }}
                onClick={() => setFlipped((v) => !v)}
              >
                <div
                  className="relative min-h-[290px] w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{
                    transformStyle: "preserve-3d",
                    transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
                  }}
                >
                  <div
                    className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border-[1.5px] border-border bg-card p-7 shadow-sm"
                    style={{ backfaceVisibility: "hidden" }}
                  >
                    <div className="absolute inset-x-0 top-0 h-1.5 bg-primary" />
                    <div className="flex items-center justify-between text-xs text-ink-3">
                      <span className="font-semibold text-primary">
                        Câu hỏi · Thẻ {cardIdx + 1} / {cards.length}
                      </span>
                      {cards[cardIdx].excerpt && (
                        <span className="rounded bg-accent px-2 py-0.5 font-semibold text-primary">
                          Trang {cards[cardIdx].excerpt!.page_number}
                        </span>
                      )}
                    </div>
                    <div className="my-6 flex flex-1 items-center justify-center text-center">
                      <p className="font-editorial text-2xl font-semibold leading-snug whitespace-pre-wrap">
                        {cards[cardIdx].front}
                      </p>
                    </div>
                    <div className="border-t border-border pt-3 text-center text-xs text-ink-3">
                      Chạm vào thẻ để lật xem đáp án
                    </div>
                  </div>

                  <div
                    className="absolute inset-0 flex flex-col justify-between overflow-hidden rounded-2xl border-[1.5px] border-primary/50 bg-accent/45 p-7 shadow-sm"
                    style={{
                      backfaceVisibility: "hidden",
                      transform: "rotateY(180deg)",
                    }}
                  >
                    <div className="absolute inset-x-0 top-0 h-1.5 bg-[#E5A93C]" />
                    <div className="flex items-center justify-between text-xs text-ink-2">
                      <span className="font-semibold text-foreground">
                        Đáp án · Thẻ {cardIdx + 1} / {cards.length}
                      </span>
                    </div>
                    <div className="my-6 flex flex-1 items-center justify-center overflow-y-auto text-center">
                      <p className="text-base font-medium leading-relaxed whitespace-pre-wrap">
                        {cards[cardIdx].back}
                      </p>
                    </div>
                    <div className="border-t border-primary/20 pt-3 text-center text-xs text-ink-2">
                      Chạm để lật lại câu hỏi
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setCardIdx((i) => (i - 1 + cards.length) % cards.length);
                    setFlipped(false);
                  }}
                >
                  <ChevronLeft className="size-4" />
                  Thẻ trước
                </Button>
                <span className="min-w-[70px] text-center text-sm font-semibold tabular-nums">
                  {cardIdx + 1} / {cards.length}
                </span>
                <Button
                  variant="outline"
                  onClick={() => {
                    setCardIdx((i) => (i + 1) % cards.length);
                    setFlipped(false);
                  }}
                >
                  Thẻ sau
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </section>
          )}

          {/* 2. MINDMAP INTERACTIVE VIEWER */}
          {data.kind === "mindmap" && nodes.length > 0 && (
            <section className="rounded-2xl border border-border bg-card p-5">
              <MindmapCanvas
                nodes={nodes}
                busy
                onJumpPage={(p) =>
                  toast.info(`Nhánh này tham chiếu Trang ${p} của giáo trình gốc.`)
                }
                onAddChild={() => toast.info("Chế độ xem chia sẻ chỉ đọc.")}
                onEditNode={() => toast.info("Chế độ xem chia sẻ chỉ đọc.")}
                onQuickRename={() => toast.info("Chế độ xem chia sẻ chỉ đọc.")}
                onDeleteNode={() => toast.info("Chế độ xem chia sẻ chỉ đọc.")}
                onAskNode={() =>
                  toast.info("Mở tài liệu PDF và nhập mã chia sẻ này để dùng cùng AI.")
                }
              />
            </section>
          )}

          {/* 3. QUIZ INTERACTIVE PRACTICE VIEWER */}
          {data.kind === "quiz" && questions.length > 0 && (
            <section className="space-y-4">
              {submitted && (
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/40 bg-accent/50 p-5">
                  <div>
                    <div className="text-xs font-semibold text-primary">
                      Kết quả luyện tập nhanh
                    </div>
                    <div className="font-editorial mt-1 text-3xl font-semibold">
                      {quizScore} / {questions.length} câu đúng (
                      {Math.round((quizScore / questions.length) * 100)}%)
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setAnswers({});
                      setSubmitted(false);
                    }}
                  >
                    <RotateCcw className="size-4" />
                    Làm lại
                  </Button>
                </div>
              )}

              {questions.map((q, qIdx) => {
                const chosen = answers[q.id];
                return (
                  <article
                    key={q.id}
                    className="rounded-2xl border border-border bg-card p-5 sm:p-6"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-3">
                      <span className="font-semibold text-primary">
                        Câu {qIdx + 1} / {questions.length}
                      </span>
                      <Badge variant="outline">{q.topic}</Badge>
                    </div>
                    <h3 className="mt-2 text-base font-semibold text-foreground">
                      {q.question}
                    </h3>

                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {q.choices.map((choice, cIdx) => {
                        const isSelected = chosen === cIdx;
                        const isCorrect = submitted && cIdx === q.correct_index;
                        const isWrong = submitted && isSelected && cIdx !== q.correct_index;
                        return (
                          <button
                            key={cIdx}
                            type="button"
                            disabled={submitted}
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [q.id]: cIdx }))
                            }
                            className={cn(
                              "flex items-start gap-2.5 rounded-xl border p-3.5 text-left text-sm transition-colors",
                              isCorrect
                                ? "border-[#15803D] bg-[#ECFDF3] font-semibold text-[#14532D] dark:bg-[#0F291E] dark:text-[#DCFCE7]"
                                : isWrong
                                  ? "border-destructive bg-destructive/10 text-destructive"
                                  : isSelected
                                    ? "border-primary bg-accent/60 font-medium text-foreground"
                                    : "border-border bg-secondary/25 hover:border-primary/50",
                            )}
                          >
                            <span className="mt-0.5 font-bold">
                              {String.fromCharCode(65 + cIdx)}.
                            </span>
                            <span className="flex-1">{choice}</span>
                            {isCorrect && (
                              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#15803D]" />
                            )}
                            {isWrong && (
                              <XCircle className="mt-0.5 size-4 shrink-0 text-destructive" />
                            )}
                          </button>
                        );
                      })}
                    </div>

                    {submitted && q.explanation && (
                      <div className="mt-4 rounded-xl border border-border bg-secondary/45 p-3.5 text-xs leading-relaxed text-ink-2">
                        <strong className="text-foreground">Giải thích: </strong>
                        {q.explanation}
                      </div>
                    )}
                  </article>
                );
              })}

              {!submitted && (
                <div className="flex justify-end">
                  <Button
                    size="lg"
                    onClick={() => {
                      setSubmitted(true);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    <Share2 className="size-4" />
                    Nộp bài &amp; xem đáp án
                  </Button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </SharedShell>
  );
}
