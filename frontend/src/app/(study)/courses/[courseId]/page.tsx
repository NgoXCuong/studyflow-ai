"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  FileText,
  Plus,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AppSelect } from "@/components/app-select";
import { useUser } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage, formatDate, jsonBody } from "@/lib/api";
import {
  listAll,
  type Chapter,
  type Classroom,
  type Course,
  type Topic,
} from "@/lib/courses";
import {
  documentMaxSize,
  documentStatus,
  formatFileSize,
  type StudyDocument,
} from "@/lib/documents";
import { pickCourseCover } from "@/lib/photos";
import { cn } from "@/lib/utils";

function CourseDetailContent() {
  const { courseId } = useParams<{ courseId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useUser();

  const defaultTab = searchParams.get("tab") || "documents";

  const [course, setCourse] = useState<Course | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [topics, setTopics] = useState<Topic[]>([]);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Upload PDF state
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadChapterId, setUploadChapterId] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Chapter / Topic / Classroom forms
  const [chapterTitle, setChapterTitle] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [topicChapterId, setTopicChapterId] = useState("");
  const [classroomTitle, setClassroomTitle] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, ch, tp, docs, cls] = await Promise.all([
        api<Course>(`/courses/${courseId}`),
        listAll<Chapter>(`/courses/${courseId}/chapters`),
        listAll<Topic>(`/courses/${courseId}/topics`),
        listAll<StudyDocument>(`/courses/${courseId}/documents`),
        listAll<Classroom>(`/courses/${courseId}/classrooms`).catch(() => []),
      ]);
      setCourse(c);
      setChapters(ch.sort((a, b) => a.position - b.position));
      setTopics(tp);
      setDocuments(docs);
      setClassrooms(cls);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    const t = setTimeout(() => void loadAll(), 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  // Poll document processing statuses automatically
  useEffect(() => {
    const hasPending = documents.some(
      (d) => d.status === "queued" || d.status === "processing",
    );
    if (!hasPending) return;
    const timer = setInterval(async () => {
      try {
        const fresh = await listAll<StudyDocument>(`/courses/${courseId}/documents`);
        setDocuments(fresh);
      } catch {
        // ignore transient poll error
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [documents, courseId]);

  const isOwner = course ? course.owner_id === user.id : false;

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile) return;
    if (uploadFile.size > documentMaxSize) {
      toast.error("Tệp PDF vượt quá giới hạn 20 MiB.");
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", uploadFile);
      formData.append("title", uploadTitle.trim() || uploadFile.name.replace(/\.pdf$/i, ""));
      if (uploadChapterId) formData.append("chapter_id", uploadChapterId);
      const created = await api<StudyDocument>(`/courses/${courseId}/documents`, {
        method: "POST",
        body: formData,
      });
      setDocuments((prev) => [created, ...prev]);
      setUploadTitle("");
      setUploadFile(null);
      toast.success("Đã tải tài liệu lên. Worker đang xử lý cho AI.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  function deleteDocument(docId: string) {
    setConfirmState({
      title: "Xóa tài liệu PDF?",
      description: "Tài liệu sẽ bị gỡ khỏi môn học này.",
      confirmLabel: "Xóa tài liệu",
      action: async () => {
        try {
          await api(`/documents/${docId}`, { method: "DELETE" });
          setDocuments((prev) => prev.filter((d) => d.id !== docId));
          toast.success("Đã xóa tài liệu.");
        } catch (err) {
          toast.error(errorMessage(err));
        }
      },
    });
  }

  async function addChapter(e: React.FormEvent) {
    e.preventDefault();
    if (!chapterTitle.trim()) return;
    try {
      const created = await api<Chapter>(
        `/courses/${courseId}/chapters`,
        jsonBody({ title: chapterTitle.trim() }),
      );
      setChapters((prev) => [...prev, created]);
      setChapterTitle("");
      toast.success("Đã thêm chương mới.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function moveChapter(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= chapters.length) return;
    const reordered = [...chapters];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    setChapters(reordered);
    try {
      await api(`/courses/${courseId}/chapters/reorder`, {
        method: "PUT",
        body: JSON.stringify({ chapter_ids: reordered.map((c) => c.id) }),
      });
    } catch (err) {
      toast.error(errorMessage(err));
      void loadAll();
    }
  }

  async function deleteChapter(id: string) {
    try {
      await api(`/courses/${courseId}/chapters/${id}`, { method: "DELETE" });
      setChapters((prev) => prev.filter((c) => c.id !== id));
      toast.success("Đã xóa chương.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function addTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!topicTitle.trim()) return;
    try {
      const created = await api<Topic>(
        `/courses/${courseId}/topics`,
        jsonBody({
          title: topicTitle.trim(),
          chapter_id: topicChapterId || null,
        }),
      );
      setTopics((prev) => [...prev, created]);
      setTopicTitle("");
      toast.success("Đã thêm chủ đề.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function deleteTopic(id: string) {
    try {
      await api(`/courses/${courseId}/topics/${id}`, { method: "DELETE" });
      setTopics((prev) => prev.filter((t) => t.id !== id));
      toast.success("Đã xóa chủ đề.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function createClassroom(e: React.FormEvent) {
    e.preventDefault();
    if (!classroomTitle.trim()) return;
    try {
      const created = await api<Classroom & { join_code?: string }>(
        `/courses/${courseId}/classrooms`,
        jsonBody({ title: classroomTitle.trim() }),
      );
      setClassrooms((prev) => [created, ...prev]);
      setClassroomTitle("");
      toast.success(
        created.join_code
          ? `Đã tạo lớp. Mã tham gia: ${created.join_code}`
          : "Đã tạo lớp học mới.",
      );
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  function deleteCourse() {
    setConfirmState({
      title: "Xóa môn học này?",
      description: "Môn học cùng các chương, chủ đề liên quan sẽ bị xóa và không thể hoàn tác.",
      confirmLabel: "Xóa môn học",
      action: async () => {
        try {
          await api(`/courses/${courseId}`, { method: "DELETE" });
          toast.success("Đã xóa môn học.");
          router.replace("/courses");
        } catch (err) {
          toast.error(errorMessage(err));
        }
      },
    });
  }

  if (loading) return <LoadingState label="Đang tải chi tiết môn học..." />;
  if (error || !course) return <ErrorState message={error || "Không tìm thấy môn học."} retry={loadAll} />;

  return (
    <div className="space-y-7">
      {/* Banner Header with Real Photo */}
      <div className="relative overflow-hidden rounded-xl border border-border">
        <img
          src={pickCourseCover(course.id)}
          alt={course.title}
          className="h-44 w-full object-cover"
        />
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/45 to-black/15 p-6 text-white">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Link href="/courses" className="text-xs text-white/80 hover:underline">
                Môn học / {course.kind === "personal" ? "Cá nhân" : "Giảng dạy"}
              </Link>
              <h1 className="font-editorial mt-1 text-3xl font-semibold">
                {course.title}
              </h1>
              {course.description && (
                <p className="mt-1 max-w-2xl text-sm text-white/85">
                  {course.description}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {user.role === "student" && (
                <>
                  <Link href={`/progress?course_id=${course.id}`}>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-white/40 bg-white/15 text-white hover:bg-white/25 hover:text-white"
                    >
                      Kết quả chủ đề
                    </Button>
                  </Link>
                  <Link href={`/study-plans?course_id=${course.id}`}>
                    <Button size="sm">Lập kế hoạch ôn</Button>
                  </Link>
                </>
              )}
              {isOwner && (
                <Button size="sm" variant="destructive" onClick={deleteCourse}>
                  <Trash2 className="size-3.5" />
                  Xóa môn
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs defaultValue={defaultTab} className="space-y-5">
        <TabsList className="bg-secondary">
          <TabsTrigger value="documents">
            <FileText className="mr-1.5 size-3.5" />
            Tài liệu PDF ({documents.length})
          </TabsTrigger>
          <TabsTrigger value="structure">
            <BookOpen className="mr-1.5 size-3.5" />
            Chương &amp; Chủ đề ({chapters.length})
          </TabsTrigger>
          {course.kind === "teaching" && (
            <TabsTrigger value="classrooms">
              <Users className="mr-1.5 size-3.5" />
              Lớp học ({classrooms.length})
            </TabsTrigger>
          )}
        </TabsList>

        {/* Tab 1: Documents */}
        <TabsContent value="documents" className="space-y-5">
          {isOwner && (
            <form
              onSubmit={handleUpload}
              className="grid gap-3 rounded-xl border border-border bg-card p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
            >
              <div className="space-y-1.5">
                <Label htmlFor="doc-file">Chọn file PDF (tối đa 20 MiB, 500 trang)</Label>
                <Input
                  id="doc-file"
                  type="file"
                  accept="application/pdf,.pdf"
                  required
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc-title">Tiêu đề hiển thị</Label>
                <Input
                  id="doc-title"
                  placeholder="Để trống sẽ lấy tên file"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                />
              </div>
              <div className="flex items-end gap-2">
                {chapters.length > 0 && (
                  <AppSelect
                    ariaLabel="Chọn chương"
                    size="sm"
                    value={uploadChapterId}
                    onValueChange={setUploadChapterId}
                    options={[
                      { value: "", label: "Không gắn chương" },
                      ...chapters.map((ch) => ({ value: ch.id, label: ch.title })),
                    ]}
                  />
                )}
                <Button type="submit" disabled={uploading || !uploadFile}>
                  <Upload className="size-4" />
                  {uploading ? "Đang tải lên..." : "Tải PDF"}
                </Button>
              </div>
            </form>
          )}

          {documents.length === 0 ? (
            <EmptyState
              title="Chưa có tài liệu PDF nào"
              description="Tải lên giáo trình hoặc slide bài giảng PDF để mở phòng đọc, hỏi đáp RAG và tạo Flashcard."
            />
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-secondary/60 text-left text-xs text-ink-3">
                    <th className="px-4 py-3 font-semibold">Tài liệu</th>
                    <th className="px-4 py-3 font-semibold">Trạng thái AI</th>
                    <th className="hidden px-4 py-3 font-semibold sm:table-cell">Thông tin</th>
                    <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {documents.map((doc) => (
                    <tr key={doc.id} className="hover:bg-secondary/30">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/documents/${doc.id}`}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          {doc.title}
                        </Link>
                        <div className="text-xs text-ink-3">{doc.original_filename}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
                            doc.status === "ready" && "bg-[var(--accent-soft)] text-status-ok",
                            (doc.status === "queued" || doc.status === "processing") &&
                              "bg-[var(--note-bg)] text-status-warn",
                            doc.status === "failed" && "bg-destructive/10 text-destructive",
                          )}
                        >
                          {documentStatus[doc.status]}
                        </span>
                      </td>
                      <td className="hidden px-4 py-3.5 text-xs text-ink-3 sm:table-cell">
                        {formatFileSize(doc.size_bytes)}
                        {doc.page_count ? ` · ${doc.page_count} trang` : ""} ·{" "}
                        {formatDate(doc.created_at)}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link href={`/documents/${doc.id}`}>
                            <Button size="sm" variant="outline">
                              Mở phòng đọc
                            </Button>
                          </Link>
                          {isOwner && (
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              className="text-ink-3 hover:text-destructive"
                              onClick={() => deleteDocument(doc.id)}
                              aria-label="Xóa tài liệu"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </TabsContent>

        {/* Tab 2: Chapters & Topics */}
        <TabsContent value="structure" className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="font-editorial text-xl font-semibold">Chương</h2>
            {isOwner && (
              <form onSubmit={addChapter} className="flex gap-2">
                <Input
                  placeholder="Tên chương mới..."
                  value={chapterTitle}
                  onChange={(e) => setChapterTitle(e.target.value)}
                />
                <Button type="submit" size="sm">
                  <Plus className="size-4" />
                  Thêm
                </Button>
              </form>
            )}
            {chapters.length === 0 ? (
              <p className="text-sm text-ink-3">Chưa có chương nào.</p>
            ) : (
              <div className="divide-y divide-border">
                {chapters.map((ch, idx) => (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <span className="font-medium">
                      {idx + 1}. {ch.title}
                    </span>
                    {isOwner && (
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          disabled={idx === 0}
                          onClick={() => moveChapter(idx, -1)}
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          disabled={idx === chapters.length - 1}
                          onClick={() => moveChapter(idx, 1)}
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-xs"
                          variant="ghost"
                          className="text-ink-3 hover:text-destructive"
                          onClick={() => deleteChapter(ch.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card p-5 space-y-4">
            <h2 className="font-editorial text-xl font-semibold">Chủ đề</h2>
            {isOwner && (
              <form onSubmit={addTopic} className="flex flex-wrap gap-2">
                <Input
                  className="flex-1"
                  placeholder="Tên chủ đề mới..."
                  value={topicTitle}
                  onChange={(e) => setTopicTitle(e.target.value)}
                />
                {chapters.length > 0 && (
                  <AppSelect
                    ariaLabel="Chọn chương cho chủ đề"
                    size="sm"
                    value={topicChapterId}
                    onValueChange={setTopicChapterId}
                    options={[
                      { value: "", label: "Chung" },
                      ...chapters.map((ch) => ({ value: ch.id, label: ch.title })),
                    ]}
                  />
                )}
                <Button type="submit" size="sm">
                  <Plus className="size-4" />
                  Thêm
                </Button>
              </form>
            )}
            {topics.length === 0 ? (
              <p className="text-sm text-ink-3">Chưa có chủ đề nào.</p>
            ) : (
              <div className="divide-y divide-border">
                {topics.map((tp) => (
                  <div
                    key={tp.id}
                    className="flex items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <span>{tp.title}</span>
                    {isOwner && (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        className="text-ink-3 hover:text-destructive"
                        onClick={() => deleteTopic(tp.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* Tab 3: Classrooms */}
        {course.kind === "teaching" && (
          <TabsContent value="classrooms" className="space-y-4">
            {isOwner && (
              <form onSubmit={createClassroom} className="flex max-w-md gap-2">
                <Input
                  placeholder="Tên lớp học mới (VD: Hệ điều hành K65)..."
                  value={classroomTitle}
                  onChange={(e) => setClassroomTitle(e.target.value)}
                />
                <Button type="submit">Tạo lớp</Button>
              </form>
            )}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {classrooms.map((cls) => (
                <Link
                  key={cls.id}
                  href={`/classrooms/${cls.id}`}
                  className="rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary"
                >
                  <div className="font-editorial text-lg font-semibold">
                    {cls.title}
                  </div>
                  <div className="mt-2 text-xs text-ink-3">
                    {cls.join_enabled ? "Đang mở nhận sinh viên" : "Đã khóa tham gia"}
                  </div>
                </Link>
              ))}
            </div>
          </TabsContent>
        )}
      </Tabs>
      <ConfirmDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) setConfirmState(null);
        }}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel}
        destructive
        pending={confirmPending}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmPending(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } finally {
            setConfirmPending(false);
          }
        }}
      />
    </div>
  );
}

export default function CourseDetailPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <CourseDetailContent />
    </Suspense>
  );
}
