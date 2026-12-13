"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Check,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { AppSelect } from "@/components/app-select";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, jsonBody } from "@/lib/api";
import { listAll, type Course } from "@/lib/courses";
import { STUDY_PHOTOS } from "@/lib/photos";
import {
  examDateLabel,
  taskKindLabel,
  vietnamDateTime,
  vietnamInputTime,
  type PlanSummary,
  type StudyPlan,
  type StudyTask,
} from "@/lib/study-plans";
import { cn } from "@/lib/utils";

type SlotDraft = { start: string; end: string };

function defaultSlots(): SlotDraft[] {
  return [1, 2, 3].map((offset) => {
    const d = new Date(Date.now() + offset * 86400_000)
      .toISOString()
      .slice(0, 10);
    return { start: `${d}T19:30`, end: `${d}T21:30` };
  });
}

function StudyPlansContent() {
  const searchParams = useSearchParams();
  const initialCourseId = searchParams.get("course_id") ?? "";

  const [courses, setCourses] = useState<Course[]>([]);
  const [plans, setPlans] = useState<PlanSummary[]>([]);
  const [activePlanId, setActivePlanId] = useState("");
  const [plan, setPlan] = useState<StudyPlan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Editor mode: null | "create" | "edit"
  const [editorMode, setEditorMode] = useState<"create" | "edit" | null>(null);
  const [courseId, setCourseId] = useState(initialCourseId);
  const [goal, setGoal] = useState("Đạt trên 70% tất cả các chủ đề trước kỳ thi");
  const [examDate, setExamDate] = useState(() => {
    const d = new Date(Date.now() + 10 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [slots, setSlots] = useState<SlotDraft[]>(defaultSlots);
  const [readMinutes, setReadMinutes] = useState(25);
  const [quizMinutes, setQuizMinutes] = useState(20);
  const [reviewMinutes, setReviewMinutes] = useState(15);
  const [savingPlan, setSavingPlan] = useState(false);

  const [rescheduling, setRescheduling] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cList, pList] = await Promise.all([
        listAll<Course>("/courses"),
        listAll<PlanSummary>("/study-plans"),
      ]);
      setCourses(cList);
      setPlans(pList);
      if (!courseId && cList.length > 0) setCourseId(cList[0].id);
      if (pList.length > 0) {
        const match = initialCourseId
          ? pList.find((p) => p.course_id === initialCourseId)
          : pList[0];
        setActivePlanId((prev) => prev || match?.id || pList[0].id);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId, initialCourseId]);

  useEffect(() => {
    const t = setTimeout(() => void loadList(), 0);
    return () => clearTimeout(t);
  }, [loadList]);

  const loadPlanDetail = useCallback(async (id: string) => {
    if (!id) {
      setPlan(null);
      return;
    }
    try {
      setPlan(await api<StudyPlan>(`/study-plans/${id}`));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }, []);

  useEffect(() => {
    if (!activePlanId) return;
    const t = setTimeout(() => void loadPlanDetail(activePlanId), 0);
    return () => clearTimeout(t);
  }, [activePlanId, loadPlanDetail]);

  function openCreateForm() {
    setGoal("Đạt trên 70% tất cả các chủ đề trước kỳ thi");
    setExamDate(new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10));
    setSlots(defaultSlots());
    setReadMinutes(25);
    setQuizMinutes(20);
    setReviewMinutes(15);
    setEditorMode("create");
  }

  function openEditForm() {
    if (!plan) return;
    setCourseId(plan.course_id);
    setGoal(plan.goal);
    setExamDate(plan.exam_date);
    setSlots(
      plan.availability.length > 0
        ? plan.availability.map((s) => ({
            start: vietnamInputTime(s.start_at),
            end: vietnamInputTime(s.end_at),
          }))
        : defaultSlots(),
    );
    setReadMinutes(plan.read_minutes);
    setQuizMinutes(plan.quiz_minutes);
    setReviewMinutes(plan.review_minutes);
    setEditorMode("edit");
  }

  function addSlot() {
    const last = slots[slots.length - 1];
    const baseDate = last?.start
      ? new Date(`${last.start.slice(0, 10)}T00:00:00Z`)
      : new Date();
    baseDate.setUTCDate(baseDate.getUTCDate() + 1);
    const nextDay = baseDate.toISOString().slice(0, 10);
    setSlots((prev) => [...prev, { start: `${nextDay}T19:30`, end: `${nextDay}T21:30` }]);
  }

  function removeSlot(idx: number) {
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  }

  async function submitPlan(e: React.FormEvent) {
    e.preventDefault();
    if (slots.length === 0) {
      toast.error("Cần ít nhất 1 khung giờ rảnh.");
      return;
    }
    setSavingPlan(true);
    const payload = {
      goal: goal.trim(),
      exam_date: examDate,
      availability: slots.map((s) => ({
        start_at: `${s.start}:00+07:00`,
        end_at: `${s.end}:00+07:00`,
      })),
      read_minutes: Number(readMinutes),
      quiz_minutes: Number(quizMinutes),
      review_minutes: Number(reviewMinutes),
    };
    try {
      if (editorMode === "edit" && plan) {
        const updated = await api<StudyPlan>(`/study-plans/${plan.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setPlan(updated);
        setPlans((prev) =>
          prev.map((p) =>
            p.id === updated.id
              ? { ...p, goal: updated.goal, exam_date: updated.exam_date }
              : p,
          ),
        );
        setEditorMode(null);
        toast.success("Đã cập nhật kế hoạch và xếp lại lịch.");
      } else {
        if (!courseId) return;
        const created = await api<StudyPlan>(
          "/study-plans",
          jsonBody({ course_id: courseId, ...payload }),
        );
        setPlans((prev) => [created, ...prev]);
        setActivePlanId(created.id);
        setPlan(created);
        setEditorMode(null);
        toast.success("Đã tạo kế hoạch ôn tập.");
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSavingPlan(false);
    }
  }

  async function toggleTask(task: StudyTask) {
    if (!plan) return;
    const nextCompleted = !task.completed_at;
    try {
      const updated = await api<StudyPlan>(
        `/study-plans/${plan.id}/tasks/${task.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ completed: nextCompleted }),
        },
      );
      setPlan(updated);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function reschedule() {
    if (!plan) return;
    setRescheduling(true);
    try {
      const updated = await api<StudyPlan>(
        `/study-plans/${plan.id}/reschedule`,
        { method: "POST" },
      );
      setPlan(updated);
      toast.success("Đã xếp lại lịch cho các nhiệm vụ chưa hoàn thành.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRescheduling(false);
    }
  }

  async function deletePlan() {
    if (!plan) return;
    setDeleting(true);
    try {
      await api(`/study-plans/${plan.id}`, { method: "DELETE" });
      setPlans((prev) => prev.filter((p) => p.id !== plan.id));
      setPlan(null);
      setActivePlanId("");
      setConfirmDelete(false);
      toast.success("Đã xóa kế hoạch ôn tập.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  const scheduledTasks = (plan?.tasks ?? []).filter((t) => t.scheduled_at);
  const unscheduledTasks = (plan?.tasks ?? []).filter((t) => !t.scheduled_at);

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
      {/* Left Column: Switcher & Actions */}
      <aside className="space-y-5 lg:sticky lg:top-[80px]">
        <div className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="relative h-40 overflow-hidden">
            <img
              src={STUDY_PHOTOS.studyPlanCoffee}
              alt="Bàn học lập kế hoạch ôn thi"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 text-white">
              <h1 className="font-editorial text-2xl font-semibold">
                Kế hoạch ôn thi
              </h1>
              <p className="text-xs text-white/80">
                Xếp lịch tự động theo khung giờ rảnh (UTC+7)
              </p>
            </div>
          </div>

          <div className="space-y-4 p-5">
            {plans.length > 0 && (
              <div className="space-y-1.5">
                <label htmlFor="plan-select" className="text-xs font-medium text-ink-3">
                  Kế hoạch đang theo dõi
                </label>
                <AppSelect
                  id="plan-select"
                  ariaLabel="Chọn kế hoạch"
                  className="w-full"
                  value={activePlanId}
                  onValueChange={(id) => {
                    setActivePlanId(id);
                    setEditorMode(null);
                  }}
                  options={plans.map((p) => ({
                    value: p.id,
                    label: `${p.course_title} — Thi ${examDateLabel(p.exam_date)}`,
                  }))}
                />
              </div>
            )}

            <Button
              className="w-full"
              variant={editorMode === "create" ? "outline" : "default"}
              onClick={() =>
                editorMode === "create" ? setEditorMode(null) : openCreateForm()
              }
            >
              <Plus className="size-4" />
              {editorMode === "create" ? "Đóng biểu mẫu" : "Tạo kế hoạch mới"}
            </Button>

            {plan && (
              <div className="space-y-2 border-t border-border pt-3">
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() =>
                    editorMode === "edit" ? setEditorMode(null) : openEditForm()
                  }
                >
                  <Pencil className="size-3.5" />
                  {editorMode === "edit" ? "Đóng chỉnh sửa" : "Chỉnh sửa khung giờ & thời lượng"}
                </Button>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    disabled={rescheduling}
                    onClick={reschedule}
                  >
                    <RefreshCw className="size-3.5" />
                    {rescheduling ? "Đang xếp..." : "Xếp lại lịch"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="text-destructive"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Xóa kế hoạch"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {unscheduledTasks.length > 0 && (
          <div className="sticky-note space-y-2 rounded-2xl p-5">
            <h3 className="font-editorial text-lg font-semibold">
              Chưa xếp được lịch ({unscheduledTasks.length})
            </h3>
            <ul className="space-y-1.5 text-xs leading-relaxed">
              {unscheduledTasks.map((t) => (
                <li key={t.id}>
                  <strong>{t.topic}</strong> ({taskKindLabel[t.kind]}, {t.duration_minutes}p) —{" "}
                  {t.unscheduled_reason || "Khung giờ rảnh đã kín"}
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>

      {/* Right Column: Advanced Editor + Task Cards */}
      <section className="space-y-5">
        {editorMode && (
          <form
            onSubmit={submitPlan}
            className="space-y-5 rounded-2xl border border-border bg-card p-6"
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h2 className="font-editorial text-xl font-semibold">
                {editorMode === "edit"
                  ? "Chỉnh sửa kế hoạch ôn tập"
                  : "Thiết lập kế hoạch ôn tập mới"}
              </h2>
              <Button
                type="button"
                size="icon-xs"
                variant="ghost"
                onClick={() => setEditorMode(null)}
              >
                <X className="size-4" />
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {editorMode === "create" && (
                <div className="space-y-1.5">
                  <Label htmlFor="plan-course">Môn học</Label>
                  <AppSelect
                    id="plan-course"
                    ariaLabel="Chọn môn học"
                    className="w-full"
                    value={courseId}
                    onValueChange={setCourseId}
                    options={courses.map((c) => ({ value: c.id, label: c.title }))}
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="plan-exam">Ngày thi dự kiến</Label>
                <Input
                  id="plan-exam"
                  type="date"
                  required
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="plan-goal">Mục tiêu ôn tập</Label>
                <Input
                  id="plan-goal"
                  required
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                />
              </div>
            </div>

            {/* Custom Task Durations */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="read-min">Đọc tài liệu (phút)</Label>
                <Input
                  id="read-min"
                  type="number"
                  min={5}
                  max={240}
                  required
                  value={readMinutes}
                  onChange={(e) => setReadMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="quiz-min">Luyện quiz (phút)</Label>
                <Input
                  id="quiz-min"
                  type="number"
                  min={5}
                  max={240}
                  required
                  value={quizMinutes}
                  onChange={(e) => setQuizMinutes(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="review-min">Kiểm tra lại (phút)</Label>
                <Input
                  id="review-min"
                  type="number"
                  min={5}
                  max={240}
                  required
                  value={reviewMinutes}
                  onChange={(e) => setReviewMinutes(Number(e.target.value))}
                />
              </div>
            </div>

            {/* Multiple Availability Slots */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label>Các khung giờ rảnh trong tuần (UTC+7)</Label>
                <Button type="button" size="xs" variant="outline" onClick={addSlot}>
                  <Plus className="size-3.5" />
                  Thêm khung giờ
                </Button>
              </div>
              <div className="space-y-2.5">
                {slots.map((slot, idx) => (
                  <div
                    key={idx}
                    className="grid items-center gap-2 rounded-lg border border-border bg-secondary/30 p-3 sm:grid-cols-[1fr_1fr_auto]"
                  >
                    <Input
                      type="datetime-local"
                      required
                      aria-label={`Bắt đầu khung ${idx + 1}`}
                      value={slot.start}
                      onChange={(e) =>
                        setSlots((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, start: e.target.value } : s,
                          ),
                        )
                      }
                    />
                    <Input
                      type="datetime-local"
                      required
                      aria-label={`Kết thúc khung ${idx + 1}`}
                      value={slot.end}
                      onChange={(e) =>
                        setSlots((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, end: e.target.value } : s,
                          ),
                        )
                      }
                    />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      disabled={slots.length <= 1}
                      className="text-ink-3 hover:text-destructive"
                      onClick={() => removeSlot(idx)}
                      aria-label="Xóa khung giờ"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorMode(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={savingPlan || !courseId}>
                {savingPlan
                  ? "Đang lưu & xếp lịch..."
                  : editorMode === "edit"
                    ? "Lưu thay đổi"
                    : "Tạo & xếp lịch"}
              </Button>
            </div>
          </form>
        )}

        <div className="rounded-2xl border border-border bg-card p-6">
          {loading ? (
            <LoadingState label="Đang tải kế hoạch ôn tập..." />
          ) : error ? (
            <ErrorState message={error} retry={loadList} />
          ) : !plan ? (
            <EmptyState
              title="Chưa có kế hoạch ôn tập nào"
              description="Bấm Tạo kế hoạch mới ở cột bên trái để hệ thống tự động xếp lịch ôn theo thời gian rảnh."
            />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
                <div>
                  <h2 className="font-editorial text-2xl font-semibold">
                    {plan.course_title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-2">
                    Mục tiêu: {plan.goal} · Đọc {plan.read_minutes}p · Quiz{" "}
                    {plan.quiz_minutes}p · Ôn {plan.review_minutes}p
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground">
                  <CalendarDays className="size-3.5" />
                  Ngày thi: {examDateLabel(plan.exam_date)}
                </span>
              </div>

              {scheduledTasks.length === 0 ? (
                <p className="py-6 text-sm text-ink-3">
                  Chưa có nhiệm vụ nào được xếp vào khung giờ rảnh.
                </p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {scheduledTasks.map((task) => {
                    const done = Boolean(task.completed_at);
                    return (
                      <article
                        key={task.id}
                        className={cn(
                          "flex flex-col justify-between rounded-xl border border-border bg-background/50 p-4",
                          done && "opacity-70",
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => toggleTask(task)}
                            className={cn(
                              "mt-0.5 grid size-5 shrink-0 place-items-center rounded border",
                              done
                                ? "border-primary bg-primary text-primary-foreground"
                                : "border-border hover:border-foreground/50",
                            )}
                            aria-label="Đánh dấu hoàn thành"
                          >
                            {done && <Check className="size-3.5" />}
                          </button>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-primary">
                              {task.scheduled_at ? vietnamDateTime(task.scheduled_at) : ""} ·{" "}
                              {task.duration_minutes} phút
                            </div>
                            <div className={cn("mt-0.5 font-semibold", done && "line-through text-ink-3")}>
                              {task.topic}
                            </div>
                            <div className="mt-1 text-xs text-ink-3">
                              {taskKindLabel[task.kind]} · {task.reason}
                            </div>
                          </div>
                        </div>

                        {(task.document_id || task.quiz_id) && (
                          <div className="mt-3 flex gap-2 border-t border-border pt-3">
                            {task.document_id && (
                              <Link
                                href={`/documents/${task.document_id}${task.page_number ? `?page=${task.page_number}` : ""}`}
                              >
                                <Button size="xs" variant="outline">
                                  Mở tài liệu
                                </Button>
                              </Link>
                            )}
                            {task.quiz_id && (
                              <Link href={`/quizzes/${task.quiz_id}`}>
                                <Button size="xs">Làm quiz</Button>
                              </Link>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Xóa kế hoạch ôn tập?"
        description="Toàn bộ lịch nhiệm vụ trong kế hoạch này sẽ bị xóa vĩnh viễn."
        confirmLabel="Xóa kế hoạch"
        destructive
        pending={deleting}
        onConfirm={deletePlan}
      />
    </div>
  );
}

export default function StudyPlansPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <StudyPlansContent />
    </Suspense>
  );
}
