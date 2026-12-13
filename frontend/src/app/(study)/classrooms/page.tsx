"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Plus, QrCode, Users } from "lucide-react";
import { toast } from "sonner";
import { AppSelect } from "@/components/app-select";
import { useUser } from "@/components/app-shell";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, formatDate, jsonBody } from "@/lib/api";
import {
  classroomCodeFromHash,
  parseClassroomInvite,
} from "@/lib/classroom-invites";
import { listAll, type Classroom, type Course } from "@/lib/courses";
import { pickCourseCover, STUDY_PHOTOS } from "@/lib/photos";

export default function ClassroomsPage() {
  const { user } = useUser();
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [teachingCourses, setTeachingCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Student join state
  const [inviteInput, setInviteInput] = useState(() => {
    if (typeof window === "undefined") return "";
    return classroomCodeFromHash(window.location.hash) ?? "";
  });
  const [joining, setJoining] = useState(false);

  // Teacher create classroom dialog state
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [newCourseTitle, setNewCourseTitle] = useState("");
  const [classroomTitle, setClassroomTitle] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  const loadClassrooms = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [clsList, courseList] = await Promise.all([
        listAll<Classroom>("/classrooms"),
        user.role === "teacher"
          ? listAll<Course>("/courses").catch(() => [])
          : Promise.resolve([]),
      ]);
      setClassrooms(clsList);
      const teaching = courseList.filter((c) => c.kind === "teaching");
      setTeachingCourses(teaching);
      if (teaching.length > 0) {
        setSelectedCourseId((prev) => prev || teaching[0].id);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [user.role]);

  useEffect(() => {
    const t = setTimeout(() => void loadClassrooms(), 0);
    return () => clearTimeout(t);
  }, [loadClassrooms]);

  async function handleCreateClassroom(e: React.FormEvent) {
    e.preventDefault();
    if (!classroomTitle.trim()) return;
    setCreateError("");
    setCreating(true);
    try {
      let targetCourseId = selectedCourseId;
      // Nếu giảng viên chưa có môn giảng dạy nào, tự tạo môn giảng dạy trước
      if (!targetCourseId) {
        if (!newCourseTitle.trim()) {
          setCreateError("Vui lòng nhập tên môn giảng dạy.");
          setCreating(false);
          return;
        }
        const createdCourse = await api<Course>(
          "/courses",
          jsonBody({
            kind: "teaching",
            title: newCourseTitle.trim(),
            description: null,
          }),
        );
        targetCourseId = createdCourse.id;
        setTeachingCourses((prev) => [createdCourse, ...prev]);
        setSelectedCourseId(createdCourse.id);
      }

      const created = await api<Classroom>(
        `/courses/${targetCourseId}/classrooms`,
        jsonBody({ title: classroomTitle.trim() }),
      );
      setClassrooms((prev) => [created, ...prev]);
      setClassroomTitle("");
      setNewCourseTitle("");
      setCreateOpen(false);
      toast.success(`Đã tạo lớp "${created.title}".`);
    } catch (err) {
      setCreateError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  async function joinClassroom(e: React.FormEvent) {
    e.preventDefault();
    const code = parseClassroomInvite(inviteInput, window.location.origin);
    if (!code) {
      toast.error("Mã tham gia hoặc liên kết lớp học không hợp lệ.");
      return;
    }
    setJoining(true);
    try {
      const joined = await api<Classroom>(
        "/classrooms/join",
        jsonBody({ join_code: code }),
      );
      toast.success(`Đã tham gia lớp "${joined.title}".`);
      setInviteInput("");
      await loadClassrooms();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setJoining(false);
    }
  }

  async function scanQrImage(file: File | null) {
    if (!file) return;
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const reader = new BrowserQRCodeReader();
      const url = URL.createObjectURL(file);
      try {
        const result = await reader.decodeFromImageUrl(url);
        const parsed = parseClassroomInvite(
          result.getText(),
          window.location.origin,
        );
        if (!parsed) {
          toast.error("Mã QR không chứa mã mời lớp hợp lệ.");
          return;
        }
        setInviteInput(parsed);
        toast.success("Đã đọc mã lớp từ ảnh QR. Bấm Tham gia để xác nhận.");
      } finally {
        URL.revokeObjectURL(url);
      }
    } catch {
      toast.error("Không đọc được mã QR từ ảnh đã chọn.");
    }
  }

  return (
    <div className="space-y-6">
      {/* Full-width Campus Hall Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-border">
        <img
          src={STUDY_PHOTOS.campusHall}
          alt="Không gian lớp học đại học"
          className="h-56 w-full object-cover"
        />
        <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/85 via-black/45 to-black/15 p-6 text-white sm:p-8">
          <h1 className="font-editorial text-3xl font-semibold">
            Không gian Lớp học
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-white/85">
            {user.role === "teacher"
              ? "Quản lý các lớp giảng dạy, tạo mã mời QR, công bố tài liệu PDF và giao bài quiz cho sinh viên."
              : "Tham gia lớp bằng mã mời, đường dẫn hoặc ảnh QR để nhận tài liệu bài giảng và bài tập từ giảng viên."}
          </p>
        </div>
      </section>

      {/* Join Bar Card (Student) */}
      {user.role === "student" && (
        <form
          onSubmit={joinClassroom}
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-card p-5"
        >
          <Input
            className="min-w-[240px] flex-1"
            placeholder="Dán mã tham gia hoặc đường dẫn mời vào lớp..."
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value)}
          />
          <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border-[1.5px] border-input bg-card px-3.5 text-sm font-medium hover:border-foreground/60">
            <QrCode className="size-4" />
            <span>Quét ảnh QR</span>
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => scanQrImage(e.target.files?.[0] ?? null)}
            />
          </label>
          <Button type="submit" disabled={joining || !inviteInput.trim()}>
            {joining ? "Đang tham gia..." : "Tham gia lớp"}
          </Button>
        </form>
      )}

      {/* Horizontal Photo Cards List */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <h2 className="font-editorial text-xl font-semibold">
            Lớp học của bạn ({classrooms.length})
          </h2>

          {user.role === "teacher" && (
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger render={<Button size="sm" />}>
                <Plus className="size-4" />
                Tạo lớp học
              </DialogTrigger>
              <DialogContent className="bg-card sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="font-editorial text-2xl">
                    Tạo lớp học mới
                  </DialogTitle>
                  <DialogDescription>
                    Mỗi lớp học gắn với một môn giảng dạy để quản lý tài liệu và giao quiz.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleCreateClassroom} className="mt-2 space-y-4">
                  {createError && <ErrorState message={createError} />}

                  {teachingCourses.length > 0 ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="cls-course">Môn giảng dạy</Label>
                      <AppSelect
                        id="cls-course"
                        ariaLabel="Chọn môn giảng dạy"
                        className="w-full"
                        value={selectedCourseId}
                        onValueChange={setSelectedCourseId}
                        options={teachingCourses.map((c) => ({
                          value: c.id,
                          label: c.title,
                        }))}
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <Label htmlFor="new-course-title">
                        Tên môn giảng dạy (tự tạo kèm theo)
                      </Label>
                      <Input
                        id="new-course-title"
                        required
                        placeholder="Ví dụ: Nguyên lý Hệ điều hành"
                        value={newCourseTitle}
                        onChange={(e) => setNewCourseTitle(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="cls-title">Tên lớp học</Label>
                    <Input
                      id="cls-title"
                      required
                      placeholder="Ví dụ: Hệ điều hành — K65 Nhóm 01"
                      value={classroomTitle}
                      onChange={(e) => setClassroomTitle(e.target.value)}
                    />
                  </div>

                  <div className="flex justify-end gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setCreateOpen(false)}
                    >
                      Hủy
                    </Button>
                    <Button type="submit" disabled={creating}>
                      {creating ? "Đang tạo..." : "Tạo lớp học"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          )}
        </div>

        {loading ? (
          <LoadingState label="Đang tải danh sách lớp học..." />
        ) : error ? (
          <ErrorState message={error} retry={loadClassrooms} />
        ) : classrooms.length === 0 ? (
          <EmptyState
            title="Chưa có lớp học nào"
            description={
              user.role === "teacher"
                ? "Bấm nút Tạo lớp học ở góc trên để mở lớp mới và phát mã mời QR cho sinh viên."
                : "Nhập mã mời từ giảng viên vào ô phía trên để tham gia lớp học đầu tiên."
            }
            action={
              user.role === "teacher" ? (
                <Button onClick={() => setCreateOpen(true)}>
                  <Plus className="size-4" />
                  Tạo lớp học đầu tiên
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {classrooms.map((cls) => (
              <Link
                key={cls.id}
                href={`/classrooms/${cls.id}`}
                className="group grid overflow-hidden rounded-xl border border-border bg-background/50 transition-colors hover:border-primary sm:grid-cols-[180px_1fr]"
              >
                <div className="relative h-36 sm:h-full">
                  <img
                    src={pickCourseCover(cls.id)}
                    alt={cls.title}
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-2.5 top-2.5 rounded bg-black/75 px-2 py-0.5 text-[11px] font-medium text-white">
                    {cls.join_enabled ? "Đang mở" : "Đã đóng"}
                  </span>
                </div>
                <div className="flex flex-col justify-between p-5">
                  <div>
                    <h3 className="font-editorial text-xl font-semibold group-hover:text-primary">
                      {cls.title}
                    </h3>
                    <p className="mt-1 text-xs text-ink-2">
                      Tài liệu PDF công bố, danh sách thành viên và quiz giao lớp.
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5" />
                      Tạo {formatDate(cls.created_at)}
                    </span>
                    <span className="font-semibold text-primary">Vào lớp</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
