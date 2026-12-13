"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, BookOpen, Calendar, Plus, Search } from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { api, errorMessage, formatDate, jsonBody } from "@/lib/api";
import { listAll, type Course } from "@/lib/courses";
import { pickCourseCover, STUDY_PHOTOS } from "@/lib/photos";
import { cn } from "@/lib/utils";

export default function CoursesPage() {
  const { user } = useUser();
  const [courses, setCourses] = useState<Course[]>([]);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | "personal" | "teaching">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setCourses(await listAll<Course>("/courses"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadCourses(), 0);
    return () => clearTimeout(t);
  }, [loadCourses]);

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const kind = user.role === "teacher" ? "teaching" : "personal";
      const created = await api<Course>(
        "/courses",
        jsonBody({
          kind,
          title: title.trim(),
          description: description.trim() || null,
        }),
      );
      setCourses((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
      setOpen(false);
      toast.success("Đã tạo môn học mới.");
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const filtered = courses.filter((c) => {
    if (kindFilter !== "all" && c.kind !== kindFilter) return false;
    return c.title.toLowerCase().includes(query.trim().toLowerCase());
  });

  const personalCount = courses.filter((c) => c.kind === "personal").length;
  const teachingCount = courses.filter((c) => c.kind === "teaching").length;

  return (
    <div className="space-y-6">
      {/* Compact Full-Width Editorial Header Banner (no redundant double-sidebar) */}
      <section className="grid overflow-hidden rounded-2xl border border-border bg-card lg:h-[188px] lg:grid-cols-[1.4fr_0.6fr]">
        <div className="flex flex-col justify-between gap-3 p-5 sm:px-6 sm:py-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-editorial text-2xl font-semibold sm:text-3xl">
                {user.role === "teacher"
                  ? "Môn giảng dạy & giáo trình"
                  : user.role === "admin"
                    ? "Tất cả môn học hệ thống"
                    : "Tủ môn học & giáo trình"}
              </h1>
              <p className="mt-1 text-sm text-ink-2">
                Tổ chức giáo trình PDF theo từng môn, chương mục và mở trực tiếp Phòng đọc tích hợp AI.
              </p>
            </div>

            {user.role !== "admin" && (
              <Dialog open={open} onOpenChange={setOpen}>
                <DialogTrigger render={<Button size="sm" />}>
                  <Plus className="size-4" />
                  Tạo môn học mới
                </DialogTrigger>
                <DialogContent className="bg-card sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle className="font-editorial text-2xl">
                      {user.role === "teacher"
                        ? "Tạo môn giảng dạy"
                        : "Tạo môn học cá nhân"}
                    </DialogTitle>
                    <DialogDescription>
                      Thêm môn học mới để tổ chức tài liệu PDF theo chương và chủ đề.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={createCourse} className="mt-2 space-y-4">
                    {formError && <ErrorState message={formError} />}
                    <div className="space-y-1.5">
                      <Label htmlFor="course-title">Tên môn học</Label>
                      <Input
                        id="course-title"
                        required
                        placeholder="Ví dụ: Nguyên lý Hệ điều hành"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="course-desc">Mô tả (tùy chọn)</Label>
                      <Textarea
                        id="course-desc"
                        rows={3}
                        placeholder="Ghi chú học kỳ, mục tiêu hoặc nội dung chính..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setOpen(false)}
                      >
                        Hủy
                      </Button>
                      <Button type="submit" disabled={saving}>
                        {saving ? "Đang tạo..." : "Tạo môn học"}
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-border bg-secondary/70 p-1 text-xs">
              {(
                [
                  ["all", `Tất cả (${courses.length})`],
                  ["personal", `Cá nhân (${personalCount})`],
                  ["teaching", `Lớp học (${teachingCount})`],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={cn(
                    "rounded-md px-3 py-1.5 font-medium transition-colors",
                    kindFilter === k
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
                placeholder="Tìm tên môn học..."
                className="h-9 pl-9 text-sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="relative h-40 overflow-hidden border-t border-border lg:h-full lg:border-l lg:border-t-0">
          <img
            src={STUDY_PHOTOS.heroDay}
            alt="Kệ sách thư viện môn học"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-x-3 bottom-3 rounded-lg bg-black/75 px-3 py-2 text-xs text-white backdrop-blur-sm">
            {courses.length} môn học đang lưu trữ tài liệu &amp; lộ trình ôn tập
          </div>
        </div>
      </section>

      {/* Main 3-Column Responsive Course Grid */}
      <section className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="size-4 text-primary" />
            <h2 className="font-editorial text-xl font-semibold">
              Danh sách môn học ({filtered.length})
            </h2>
          </div>
          <span className="text-xs text-ink-3">Chọn môn để mở tài liệu PDF</span>
        </div>

        {loading ? (
          <LoadingState label="Đang tải danh sách môn học..." />
        ) : error ? (
          <ErrorState message={error} retry={loadCourses} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title="Chưa có môn học phù hợp"
            description="Bấm Tạo môn học mới ở góc trên hoặc thử từ khóa tìm kiếm khác."
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((course) => (
              <Link
                key={course.id}
                href={`/courses/${course.id}`}
                className="group card-lift flex flex-col overflow-hidden rounded-xl border border-border bg-background/50"
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={pickCourseCover(course.id)}
                    alt={course.title}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                  <span className="absolute left-3 top-3 rounded-md bg-black/75 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-xs">
                    {course.kind === "personal" ? "Môn cá nhân" : "Môn giảng dạy"}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-editorial text-xl font-semibold leading-snug text-foreground group-hover:text-primary">
                    {course.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-sm text-ink-2">
                    {course.description ||
                      "Mở môn học để quản lý tài liệu PDF, chương mục và luyện tập."}
                  </p>
                  <div className="mt-auto flex items-center justify-between border-t border-border/70 pt-3.5 text-xs text-ink-3">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3.5" />
                      {formatDate(course.updated_at)}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-primary">
                      Mở môn học
                      <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
                    </span>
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
