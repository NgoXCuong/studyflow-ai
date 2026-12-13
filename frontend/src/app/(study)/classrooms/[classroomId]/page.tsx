"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Copy, FileText, RefreshCw, Trash2, Upload, Users } from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/app-shell";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api, errorMessage, formatDate } from "@/lib/api";
import { classroomInviteUrl } from "@/lib/classroom-invites";
import { listAll, type Classroom, type Member } from "@/lib/courses";
import {
  documentMaxSize,
  documentStatus,
  formatFileSize,
  type StudyDocument,
} from "@/lib/documents";
import { pickCourseCover } from "@/lib/photos";
import type { QuizListItem } from "@/lib/quizzes";

export default function ClassroomDetailPage() {
  const { classroomId } = useParams<{ classroomId: string }>();
  const router = useRouter();
  const { user } = useUser();

  const [classroom, setClassroom] = useState<Classroom | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [quizzes, setQuizzes] = useState<QuizListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [joinCode, setJoinCode] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);

  const isTeacher = user.role === "teacher" || user.role === "admin";

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const cls = await api<Classroom>(`/classrooms/${classroomId}`);
      setClassroom(cls);
      const [mems, docs, qzs] = await Promise.all([
        listAll<Member>(`/classrooms/${classroomId}/members`).catch(() => []),
        listAll<StudyDocument>(
          `/courses/${cls.course_id}/documents?classroom_id=${classroomId}`,
        ).catch(() => []),
        listAll<QuizListItem>(`/classrooms/${classroomId}/quizzes`).catch(() => []),
      ]);
      setMembers(mems);
      setDocuments(docs);
      setQuizzes(qzs);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [classroomId]);

  useEffect(() => {
    const t = setTimeout(() => void loadAll(), 0);
    return () => clearTimeout(t);
  }, [loadAll]);

  // Restore saved join code & QR for this classroom on teacher's browser
  useEffect(() => {
    if (!isTeacher || !classroom) return;
    if (!classroom.join_enabled) {
      setJoinCode("");
      setQrDataUrl("");
      return;
    }
    const saved = window.localStorage.getItem(`studyflow-join-code-${classroomId}`);
    if (!saved) return;
    setJoinCode(saved);
    void import("qrcode").then(async (QRCode) => {
      const url = classroomInviteUrl(window.location.origin, saved);
      setQrDataUrl(await QRCode.toDataURL(url, { width: 220, margin: 1 }));
    });
  }, [classroom, classroomId, isTeacher]);

  async function regenerateCode() {
    try {
      const res = await api<{ join_code: string }>(
        `/classrooms/${classroomId}/join-code`,
        { method: "POST" },
      );
      setJoinCode(res.join_code);
      window.localStorage.setItem(`studyflow-join-code-${classroomId}`, res.join_code);
      setClassroom((prev) => (prev ? { ...prev, join_enabled: true } : prev));
      const QRCode = await import("qrcode");
      const url = classroomInviteUrl(window.location.origin, res.join_code);
      setQrDataUrl(await QRCode.toDataURL(url, { width: 220, margin: 1 }));
      toast.success("Đã tạo và lưu mã mời lớp học mới.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function toggleJoinEnabled() {
    if (!classroom) return;
    try {
      const updated = await api<Classroom>(`/classrooms/${classroomId}`, {
        method: "PATCH",
        body: JSON.stringify({ join_enabled: !classroom.join_enabled }),
      });
      setClassroom(updated);
      toast.success(updated.join_enabled ? "Đã mở lớp nhận sinh viên." : "Đã khóa tham gia lớp.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function uploadClassroomDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!uploadFile || !classroom) return;
    if (uploadFile.size > documentMaxSize) {
      toast.error("Tệp PDF vượt quá 20 MiB.");
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", uploadFile);
      fd.append("title", uploadFile.name.replace(/\.pdf$/i, ""));
      fd.append("classroom_id", classroomId);
      const created = await api<StudyDocument>(
        `/courses/${classroom.course_id}/documents`,
        { method: "POST", body: fd },
      );
      setDocuments((prev) => [created, ...prev]);
      setUploadFile(null);
      toast.success("Đã tải tài liệu vào lớp.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function publishDoc(docId: string) {
    try {
      const updated = await api<StudyDocument>(`/documents/${docId}`, {
        method: "PATCH",
        body: JSON.stringify({ published: true }),
      });
      setDocuments((prev) => prev.map((d) => (d.id === docId ? updated : d)));
      toast.success("Đã công bố tài liệu cho sinh viên trong lớp.");
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  function removeMember(studentId: string) {
    setConfirmState({
      title: "Xóa sinh viên khỏi lớp?",
      description: "Sinh viên sẽ không còn quyền truy cập tài liệu và bài quiz của lớp này.",
      confirmLabel: "Xóa sinh viên",
      action: async () => {
        try {
          await api(`/classrooms/${classroomId}/members/${studentId}`, {
            method: "DELETE",
          });
          setMembers((prev) => prev.filter((m) => m.student_id !== studentId));
          toast.success("Đã xóa sinh viên khỏi lớp.");
        } catch (err) {
          toast.error(errorMessage(err));
        }
      },
    });
  }

  function leaveClassroom() {
    setConfirmState({
      title: "Rời khỏi lớp học?",
      description: "Bạn sẽ không thể xem tài liệu hoặc bài tập mới của lớp sau khi rời.",
      confirmLabel: "Rời lớp",
      action: async () => {
        try {
          await api(`/classrooms/${classroomId}/members/me`, { method: "DELETE" });
          toast.success("Đã rời lớp học.");
          router.replace("/classrooms");
        } catch (err) {
          toast.error(errorMessage(err));
        }
      },
    });
  }

  if (loading) return <LoadingState label="Đang tải thông tin lớp học..." />;
  if (error || !classroom) {
    return <ErrorState message={error || "Không tìm thấy lớp học."} retry={loadAll} />;
  }

  return (
    <div className="space-y-7">
      <div className="relative overflow-hidden rounded-xl border border-border">
        <img
          src={pickCourseCover(classroom.id)}
          alt={classroom.title}
          className="h-40 w-full object-cover"
        />
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/40 to-black/15 p-6 text-white">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Link href="/classrooms" className="text-xs text-white/80 hover:underline">
                Lớp học
              </Link>
              <h1 className="font-editorial mt-1 text-3xl font-semibold">
                {classroom.title}
              </h1>
            </div>
            <div className="flex flex-wrap gap-2">
              {isTeacher ? (
                <>
                  <Link href={`/reports?classroom_id=${classroom.id}`}>
                    <Button size="sm">Báo cáo lớp</Button>
                  </Link>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/40 bg-white/15 text-white hover:bg-white/25 hover:text-white"
                    onClick={toggleJoinEnabled}
                  >
                    {classroom.join_enabled ? "Khóa tham gia" : "Mở tham gia"}
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="destructive" onClick={leaveClassroom}>
                  Rời lớp
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      <Tabs defaultValue="documents" className="space-y-5">
        <TabsList className="bg-secondary">
          <TabsTrigger value="documents">
            <FileText className="mr-1.5 size-3.5" />
            Tài liệu PDF ({documents.length})
          </TabsTrigger>
          <TabsTrigger value="quizzes">
            Quiz đã giao ({quizzes.length})
          </TabsTrigger>
          <TabsTrigger value="members">
            <Users className="mr-1.5 size-3.5" />
            Thành viên &amp; lời mời ({members.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="documents" className="space-y-4">
          {isTeacher && (
            <form
              onSubmit={uploadClassroomDoc}
              className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-4"
            >
              <Input
                type="file"
                accept="application/pdf,.pdf"
                className="max-w-sm"
                onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
              />
              <Button type="submit" disabled={uploading || !uploadFile}>
                <Upload className="size-4" />
                {uploading ? "Đang tải..." : "Tải PDF vào lớp"}
              </Button>
            </form>
          )}
          {documents.length === 0 ? (
            <EmptyState title="Chưa có tài liệu nào trong lớp" />
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div>
                    <Link
                      href={`/documents/${doc.id}`}
                      className="font-semibold hover:text-primary"
                    >
                      {doc.title}
                    </Link>
                    <div className="text-xs text-ink-3">
                      {documentStatus[doc.status]} · {formatFileSize(doc.size_bytes)} ·{" "}
                      {doc.published_at ? "Đã công bố" : "Bản nháp"}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {isTeacher && !doc.published_at && (
                      <Button size="sm" onClick={() => publishDoc(doc.id)}>
                        Công bố
                      </Button>
                    )}
                    <Link href={`/documents/${doc.id}`}>
                      <Button size="sm" variant="outline">
                        Mở phòng đọc
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="quizzes">
          {quizzes.length === 0 ? (
            <EmptyState title="Chưa có quiz nào được giao vào lớp" />
          ) : (
            <div className="divide-y divide-border rounded-xl border border-border bg-card">
              {quizzes.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between gap-3 px-5 py-3.5"
                >
                  <div>
                    <div className="font-semibold">{q.title}</div>
                    <div className="text-xs text-ink-3">
                      {q.question_count} câu · {formatDate(q.created_at)}
                    </div>
                  </div>
                  <Link href={`/quizzes/${q.id}`}>
                    <Button size="sm">
                      {isTeacher ? "Xem kết quả" : "Làm bài"}
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="members" className="grid gap-6 lg:grid-cols-2">
          {isTeacher && (
            <div className="space-y-4 rounded-xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-xl font-semibold">
                  Mã mời &amp; QR
                </h2>
                <Button size="sm" variant="outline" onClick={regenerateCode}>
                  <RefreshCw className="size-3.5" />
                  Tạo mã mời mới
                </Button>
              </div>
              <p className="text-xs text-ink-2">
                Mã chỉ hiển thị ngay sau khi tạo để bảo mật. Tạo mã mới sẽ vô hiệu hóa mã cũ.
              </p>
              {joinCode && (
                <div className="space-y-3 rounded-lg border border-border bg-secondary/50 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <code className="truncate text-xs font-semibold">{joinCode}</code>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => {
                        void navigator.clipboard.writeText(
                          classroomInviteUrl(window.location.origin, joinCode),
                        );
                        toast.success("Đã sao chép liên kết mời.");
                      }}
                    >
                      <Copy className="size-3" />
                      Chép link
                    </Button>
                  </div>
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="Mã QR tham gia lớp"
                      className="mx-auto size-44 rounded border border-border bg-white p-2"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-editorial mb-3 text-xl font-semibold">
              Danh sách thành viên ({members.length})
            </h2>
            {members.length === 0 ? (
              <p className="text-sm text-ink-3">Chưa có sinh viên nào tham gia.</p>
            ) : (
              <div className="divide-y divide-border">
                {members.map((m) => (
                  <div
                    key={m.student_id}
                    className="flex items-center justify-between py-2.5 text-sm"
                  >
                    <div>
                      <div className="font-medium">{m.full_name}</div>
                      <div className="text-xs text-ink-3">
                        Tham gia {formatDate(m.joined_at)}
                      </div>
                    </div>
                    {isTeacher && (
                      <Button
                        size="icon-xs"
                        variant="ghost"
                        className="text-ink-3 hover:text-destructive"
                        onClick={() => removeMember(m.student_id)}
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
