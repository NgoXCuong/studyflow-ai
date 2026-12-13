"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Copy,
  Pencil,
  Play,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, formatDate, jsonBody } from "@/lib/api";
import {
  purposeLabel,
  scopeLabel,
  type Attempt,
  type QuizStatistics,
  type StudentAttempt,
} from "@/lib/attempts";
import { listAll } from "@/lib/courses";
import {
  difficultyLabels,
  type QuizDetail,
  type QuizQuestion,
} from "@/lib/quizzes";
import { cn } from "@/lib/utils";

const CHOICE_KEYS = ["A", "B", "C", "D"];

function QuestionEditorCard({
  quizId,
  question,
  index,
  editable,
  onSaved,
}: {
  quizId: string;
  question: QuizQuestion;
  index: number;
  editable: boolean;
  onSaved: (updated: QuizQuestion) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(question.question);
  const [choices, setChoices] = useState<string[]>([...question.choices]);
  const [correctIndex, setCorrectIndex] = useState(question.correct_index);
  const [topic, setTopic] = useState(question.topic);
  const [explanation, setExplanation] = useState(question.explanation);
  const [saving, setSaving] = useState(false);

  function cancelEdit() {
    setText(question.question);
    setChoices([...question.choices]);
    setCorrectIndex(question.correct_index);
    setTopic(question.topic);
    setExplanation(question.explanation);
    setEditing(false);
  }

  async function saveQuestion(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api<QuizQuestion>(
        `/quizzes/${quizId}/questions/${question.id}`,
        {
          method: "PUT",
          body: JSON.stringify({
            question: text.trim(),
            choices: choices.map((c) => c.trim()),
            correct_index: correctIndex,
            explanation: explanation.trim(),
            topic: topic.trim(),
            source_ids: question.sources.map((s) => s.chunk_id),
          }),
        },
      );
      onSaved(updated);
      setEditing(false);
      toast.success(`Đã lưu Câu ${index + 1}.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">Câu {index + 1}</Badge>
            <Badge variant="outline">{question.topic}</Badge>
          </div>
        </div>
        {editable && !editing && (
          <Button size="xs" variant="outline" onClick={() => setEditing(true)}>
            <Pencil className="size-3.5" />
            Chỉnh sửa
          </Button>
        )}
      </CardHeader>

      <CardContent className="pt-4">
        {editing ? (
          <form onSubmit={saveQuestion} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Nội dung câu hỏi</Label>
              <Textarea
                required
                rows={3}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>4 lựa chọn (chọn đáp án đúng ở bên trái)</Label>
              {choices.map((val, idx) => (
                <div key={idx} className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setCorrectIndex(idx)}
                    aria-label={`Đặt đáp án ${CHOICE_KEYS[idx]} là đáp án đúng`}
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-lg border-[1.5px] text-sm font-bold transition-colors",
                      correctIndex === idx
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-card text-ink-2 hover:border-foreground/60",
                    )}
                  >
                    {CHOICE_KEYS[idx]}
                  </button>
                  <Input
                    required
                    value={val}
                    onChange={(e) =>
                      setChoices((prev) =>
                        prev.map((item, i) => (i === idx ? e.target.value : item)),
                      )
                    }
                  />
                </div>
              ))}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Chủ đề</Label>
                <Input
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label>Giải thích đáp án</Label>
                <Textarea
                  required
                  rows={2}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <Button type="button" variant="outline" size="sm" onClick={cancelEdit}>
                <X className="size-3.5" />
                Hủy
              </Button>
              <Button type="submit" size="sm" disabled={saving}>
                <Save className="size-3.5" />
                {saving ? "Đang lưu..." : "Lưu câu hỏi"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <p className="font-semibold leading-relaxed text-foreground">
              {question.question}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {question.choices.map((c, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm",
                    idx === question.correct_index
                      ? "border-[var(--ok)] bg-[var(--accent-soft)] font-medium"
                      : "border-border bg-secondary/30",
                  )}
                >
                  <span className="font-bold">{CHOICE_KEYS[idx]}.</span>
                  <span>{c}</span>
                </div>
              ))}
            </div>
            <div className="rounded-lg border border-border bg-secondary/40 p-3.5 text-xs leading-relaxed text-ink-2">
              <strong className="text-foreground">Giải thích:</strong> {question.explanation}
              {question.sources.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {question.sources.map((s, idx) => (
                    <Link
                      key={`${s.chunk_id}-${idx}`}
                      href={`/documents/${s.document_id}?page=${s.page_number}`}
                      className="rounded bg-accent px-2 py-0.5 font-semibold text-accent-foreground hover:opacity-80"
                    >
                      Nguồn: Trang {s.page_number}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function QuizDetailPage() {
  const { quizId } = useParams<{ quizId: string }>();
  const router = useRouter();
  const { user } = useUser();

  const [quiz, setQuiz] = useState<QuizDetail | null>(null);
  const [titleDraft, setTitleDraft] = useState("");
  const [renaming, setRenaming] = useState(false);

  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [studentAttempts, setStudentAttempts] = useState<StudentAttempt[]>([]);
  const [stats, setStats] = useState<QuizStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [starting, setStarting] = useState(false);
  const [copying, setCopying] = useState(false);

  const [confirmPublish, setConfirmPublish] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionPending, setActionPending] = useState(false);

  const isTeacher = user.role === "teacher";

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const q = await api<QuizDetail>(`/quizzes/${quizId}`);
      setQuiz(q);
      setTitleDraft(q.title);
      if (isTeacher) {
        const [sa, st] = await Promise.all([
          listAll<StudentAttempt>(`/quizzes/${quizId}/results`).catch(() => []),
          api<QuizStatistics>(`/quizzes/${quizId}/statistics`).catch(() => null),
        ]);
        setStudentAttempts(sa);
        setStats(st);
      } else {
        setAttempts(
          await listAll<Attempt>(`/quizzes/${quizId}/attempts`).catch(() => []),
        );
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [quizId, isTeacher]);

  useEffect(() => {
    const t = setTimeout(() => void loadAll(), 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  async function saveTitle(e: React.FormEvent) {
    e.preventDefault();
    if (!quiz || !titleDraft.trim() || titleDraft.trim() === quiz.title) return;
    setRenaming(true);
    try {
      const updated = await api<QuizDetail>(`/quizzes/${quizId}`, {
        method: "PATCH",
        body: JSON.stringify({ title: titleDraft.trim() }),
      });
      setQuiz((prev) => (prev ? { ...prev, title: updated.title } : prev));
      toast.success("Đã cập nhật tên bộ quiz.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRenaming(false);
    }
  }

  async function startAttempt(purpose: "practice" | "diagnostic" = "practice") {
    setStarting(true);
    try {
      const created = await api<Attempt>(
        `/quizzes/${quizId}/attempts`,
        jsonBody({ purpose }),
      );
      router.push(`/attempts/${created.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setStarting(false);
    }
  }

  async function publishQuiz() {
    setActionPending(true);
    try {
      await api(`/quizzes/${quizId}/publish`, { method: "POST" });
      setConfirmPublish(false);
      toast.success(
        isTeacher
          ? "Đã phát hành và giao quiz vào lớp."
          : "Đã phát hành bộ quiz.",
      );
      await loadAll();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActionPending(false);
    }
  }

  async function copyToDraft() {
    setCopying(true);
    try {
      const copied = await api<QuizDetail>(`/quizzes/${quizId}/copy`, {
        method: "POST",
      });
      toast.success("Đã tạo bản sao nháp để chỉnh sửa.");
      router.push(`/quizzes/${copied.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCopying(false);
    }
  }

  async function deleteQuiz() {
    setActionPending(true);
    try {
      await api(`/quizzes/${quizId}`, { method: "DELETE" });
      setConfirmDelete(false);
      toast.success("Đã xóa bộ quiz nháp.");
      router.replace("/quizzes");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActionPending(false);
    }
  }

  if (loading) return <LoadingState label="Đang tải chi tiết quiz..." />;
  if (error || !quiz) {
    return (
      <ErrorState message={error || "Không tìm thấy quiz."} retry={loadAll} />
    );
  }

  const isDraft = quiz.status === "draft";
  const activeAttempt = attempts.find((a) => a.status === "in_progress");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header Card */}
      <Card>
        <CardContent className="space-y-4 pt-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
                <Link href="/quizzes" className="hover:underline">
                  Thư viện Quiz
                </Link>
                <span>/</span>
                <Badge variant={isDraft ? "outline" : "secondary"}>
                  {isDraft ? "Bản nháp (có thể sửa)" : "Đã phát hành (đã khóa)"}
                </Badge>
                <Badge variant="outline">
                  {difficultyLabels[quiz.difficulty]} · {quiz.questions.length} câu
                </Badge>
                {quiz.classroom_id && (
                  <Badge variant="default">Đã giao vào lớp</Badge>
                )}
              </div>

              {isDraft ? (
                <form onSubmit={saveTitle} className="flex flex-wrap items-center gap-2">
                  <Input
                    className="max-w-lg font-editorial text-xl font-semibold"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="outline"
                    disabled={renaming || titleDraft.trim() === quiz.title}
                  >
                    <Save className="size-3.5" />
                    Lưu tên
                  </Button>
                </form>
              ) : (
                <h1 className="font-editorial text-3xl font-semibold">
                  {quiz.title}
                </h1>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {!isTeacher &&
                (activeAttempt ? (
                  <Link href={`/attempts/${activeAttempt.id}`}>
                    <Button>
                      <Play className="size-4" />
                      Tiếp tục lượt đang làm
                    </Button>
                  </Link>
                ) : (
                  <Button disabled={starting} onClick={() => startAttempt("practice")}>
                    <Play className="size-4" />
                    {starting ? "Đang tạo lượt..." : "Bắt đầu làm bài"}
                  </Button>
                ))}

              {isDraft ? (
                <>
                  <Button onClick={() => setConfirmPublish(true)}>
                    <CheckCircle2 className="size-4" />
                    {isTeacher ? "Duyệt & giao lớp" : "Phát hành"}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="size-4" />
                    Xóa nháp
                  </Button>
                </>
              ) : (
                <Button variant="outline" disabled={copying} onClick={copyToDraft}>
                  <Copy className="size-4" />
                  {copying ? "Đang sao chép..." : "Sao chép bản nháp"}
                </Button>
              )}

              <Link href={`/documents/${quiz.document_id}`}>
                <Button variant="outline">Xem tài liệu gốc</Button>
              </Link>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Content Tabs */}
      <Tabs defaultValue={isDraft || isTeacher ? "questions" : "history"} className="space-y-4">
        <TabsList className="bg-secondary">
          <TabsTrigger value="questions">
            {isDraft ? `Biên soạn câu hỏi (${quiz.questions.length})` : `Danh sách câu hỏi (${quiz.questions.length})`}
          </TabsTrigger>
          {isTeacher ? (
            <TabsTrigger value="results">
              Thống kê &amp; Kết quả lớp ({studentAttempts.length})
            </TabsTrigger>
          ) : (
            <TabsTrigger value="history">
              Lịch sử làm bài ({attempts.length})
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="questions" className="space-y-4">
          {quiz.questions.length === 0 ? (
            <EmptyState title="Bộ quiz chưa có câu hỏi nào" />
          ) : (
            quiz.questions.map((q, idx) => (
              <QuestionEditorCard
                key={q.id}
                quizId={quiz.id}
                question={q}
                index={idx}
                editable={isDraft}
                onSaved={(updated) =>
                  setQuiz((prev) =>
                    prev
                      ? {
                          ...prev,
                          questions: prev.questions.map((item) =>
                            item.id === updated.id ? updated : item,
                          ),
                        }
                      : prev,
                  )
                }
              />
            ))
          )}
        </TabsContent>

        {isTeacher ? (
          <TabsContent value="results" className="space-y-5">
            {stats && (
              <div className="grid gap-4 sm:grid-cols-3">
                <Card>
                  <CardHeader className="pb-1">
                    <CardTitle className="text-xs text-ink-3">Lượt đã nộp</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold tabular-nums">
                      {stats.submitted_count}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-1">
                    <CardTitle className="text-xs text-ink-3">Sinh viên tham gia</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold tabular-nums">
                      {stats.student_count}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-1">
                    <CardTitle className="text-xs text-ink-3">Điểm trung bình</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold tabular-nums">
                      {stats.average_score !== null
                        ? `${Math.round(stats.average_score)}%`
                        : "—"}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            <Card>
              <CardHeader>
                <CardTitle className="font-editorial text-xl">
                  Kết quả từng sinh viên ({studentAttempts.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {studentAttempts.length === 0 ? (
                  <p className="text-sm text-ink-3">Chưa có sinh viên nào nộp bài.</p>
                ) : (
                  <div className="divide-y divide-border">
                    {studentAttempts.map((a) => (
                      <Link
                        key={a.id}
                        href={`/attempts/${a.id}`}
                        className="flex items-center justify-between py-3 text-sm hover:text-primary"
                      >
                        <div>
                          <div className="font-medium">{a.student_name}</div>
                          <div className="text-xs text-ink-3">
                            {a.submitted_at ? formatDate(a.submitted_at) : "Đang làm"}
                          </div>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {a.score !== null ? `${Math.round(a.score)}%` : "—"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ) : (
          <TabsContent value="history">
            <Card>
              <CardHeader>
                <CardTitle className="font-editorial text-xl">
                  Lịch sử các lượt làm ({attempts.length})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {attempts.length === 0 ? (
                  <EmptyState
                    title="Bạn chưa làm bộ quiz này"
                    description="Bấm Bắt đầu làm bài ở góc trên để tự chấm điểm và cập nhật kết quả theo chủ đề."
                  />
                ) : (
                  <div className="divide-y divide-border">
                    {attempts.map((a) => (
                      <Link
                        key={a.id}
                        href={`/attempts/${a.id}`}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm hover:text-primary"
                      >
                        <div>
                          <div className="font-medium">
                            {scopeLabel[a.scope]} · {purposeLabel[a.purpose]}
                          </div>
                          <div className="text-xs text-ink-3">
                            {a.status === "submitted" && a.submitted_at
                              ? `Nộp ngày ${formatDate(a.submitted_at)}`
                              : `Đang làm (${a.answered_count}/${a.question_count} câu)`}
                          </div>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {a.score !== null
                            ? `${Math.round(a.score)}% (${a.correct_count}/${a.question_count})`
                            : "Đang làm"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}
      </Tabs>

      {/* Confirm Dialogs */}
      <ConfirmDialog
        open={confirmPublish}
        onOpenChange={setConfirmPublish}
        title={isTeacher ? "Duyệt và giao quiz vào lớp?" : "Phát hành bộ quiz?"}
        description="Sau khi phát hành, bộ quiz sẽ được khóa để đảm bảo tính nhất quán khi chấm điểm. Nếu muốn sửa sau này, bạn có thể dùng nút Sao chép bản nháp."
        confirmLabel={isTeacher ? "Duyệt & giao lớp" : "Phát hành"}
        pending={actionPending}
        onConfirm={publishQuiz}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Xóa bộ quiz nháp?"
        description="Toàn bộ câu hỏi trong bản nháp này sẽ bị xóa vĩnh viễn và không thể khôi phục."
        confirmLabel="Xóa quiz"
        destructive
        pending={actionPending}
        onConfirm={deleteQuiz}
      />
    </div>
  );
}
