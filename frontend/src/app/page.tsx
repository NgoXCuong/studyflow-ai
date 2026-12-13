"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileSearch,
  FileText,
  GraduationCap,
  KeyRound,
  Layers,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { BrandMark } from "@/components/brand-logo";
import { SiteFooter } from "@/components/site-footer";
import { useTheme } from "@/components/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { api, type User } from "@/lib/api";
import { STUDY_PHOTOS } from "@/lib/photos";
import { cn } from "@/lib/utils";

type PublicCourse = {
  id: string;
  code: string;
  title: string;
  category: string;
  instructor: string;
  level: string;
  chaptersCount: number;
  pdfCount: number;
  quizCount: number;
  studentsCount: number;
  cover: string;
  summary: string;
  syllabus: string[];
  outcomes: string[];
};

const PUBLIC_CATEGORIES = [
  "Tất cả",
  "Khoa học máy tính",
  "Toán & Dữ liệu",
  "Kinh tế & Quản trị",
  "Ngoại ngữ",
] as const;

const PUBLIC_COURSES: PublicCourse[] = [
  {
    id: "cs-os",
    code: "INT3306",
    title: "Hệ điều hành & Quản lý tiến trình",
    category: "Khoa học máy tính",
    instructor: "TS. Nguyễn Minh Quân",
    level: "Đại học · Năm 2",
    chaptersCount: 6,
    pdfCount: 8,
    quizCount: 12,
    studentsCount: 184,
    cover: STUDY_PHOTOS.courseCovers[0],
    summary:
      "Giáo trình chuẩn đại học bao gồm lập lịch CPU, đồng bộ tiến trình, Deadlock, bộ nhớ ảo và hệ thống tệp — tích hợp sẵn ngân hàng câu hỏi và Flashcard ôn thi.",
    syllabus: [
      "Chương 1: Tổng quan kiến trúc Hệ điều hành & System Call",
      "Chương 2: Tiến trình, luồng và thuật toán lập lịch CPU",
      "Chương 3: Đồng bộ hóa tiến trình & bài toán Mutex / Semaphore",
      "Chương 4: Phát hiện, phòng tránh và xử lý Deadlock",
      "Chương 5: Quản lý bộ nhớ chính & Phân trang bộ nhớ ảo",
      "Chương 6: Hệ thống tệp và lập lịch đĩa",
    ],
    outcomes: [
      "Hỏi đáp RAG trực tiếp trên từng chương giáo trình PDF có số trang trích dẫn.",
      "Luyện tập 12 bộ Quiz trắc nghiệm tự chấm kèm giải thích chi tiết.",
      "Tự động xếp lịch ôn tập tập trung vào các chương dưới ngưỡng 70%.",
    ],
  },
  {
    id: "cs-db",
    code: "INT2211",
    title: "Cơ sở dữ liệu quan hệ & Tối ưu truy vấn",
    category: "Khoa học máy tính",
    instructor: "ThS. Trần Thu Hà",
    level: "Đại học · Năm 2",
    chaptersCount: 5,
    pdfCount: 6,
    quizCount: 10,
    studentsCount: 216,
    cover: STUDY_PHOTOS.courseCovers[1],
    summary:
      "Thiết kế mô hình ER, chuẩn hóa 1NF–BCNF, đại số quan hệ, chỉ mục B-Tree và giao dịch ACID kèm bài tập SQL thực hành.",
    syllabus: [
      "Chương 1: Mô hình thực thể liên kết (ERD) & ánh xạ bảng",
      "Chương 2: Đại số quan hệ và truy vấn SQL nâng cao",
      "Chương 3: Phụ thuộc hàm & Chuẩn hóa lược đồ (1NF, 2NF, 3NF, BCNF)",
      "Chương 4: Chỉ mục B+Tree, Hash Index & tối ưu kế hoạch thực thi",
      "Chương 5: Giao dịch ACID, khóa đồng thời và phục hồi dữ liệu",
    ],
    outcomes: [
      "Bôi đen định nghĩa trong slide PDF để sinh Flashcard và Sơ đồ tư duy tức thì.",
      "Thực hành sổ tay câu sai để nắm chắc các dạng bài chuẩn hóa dữ liệu.",
    ],
  },
  {
    id: "math-prob",
    code: "MAT1101",
    title: "Xác suất Thống kê ứng dụng trong Khoa học dữ liệu",
    category: "Toán & Dữ liệu",
    instructor: "PGS.TS. Lê Hoàng Nam",
    level: "Đại học · Năm 1",
    chaptersCount: 5,
    pdfCount: 7,
    quizCount: 14,
    studentsCount: 312,
    cover: STUDY_PHOTOS.courseCovers[2],
    summary:
      "Biến ngẫu nhiên, các phân phối xác suất thông dụng, định lý giới hạn trung tâm, ước lượng khoảng tin cậy và kiểm định giả thuyết thống kê.",
    syllabus: [
      "Chương 1: Không gian mẫu, xác suất có điều kiện & định lý Bayes",
      "Chương 2: Biến ngẫu nhiên rời rạc & liên tục",
      "Chương 3: Phân phối chuẩn, Nhị thức, Poisson và luật số lớn",
      "Chương 4: Ước lượng điểm và khoảng tin cậy",
      "Chương 5: Kiểm định giả thuyết tham số & hồi quy tuyến tính",
    ],
    outcomes: [
      "Hỗ trợ OCR cho tài liệu giáo trình Toán bản scan tiếng Việt.",
      "Theo dõi biểu đồ điểm mạnh/yếu theo từng dạng bài kiểm định.",
    ],
  },
  {
    id: "ai-ml",
    code: "INT3405",
    title: "Nhập môn Học máy & Ứng dụng AI",
    category: "Toán & Dữ liệu",
    instructor: "TS. Phạm Gia Huy",
    level: "Đại học · Năm 3",
    chaptersCount: 6,
    pdfCount: 9,
    quizCount: 11,
    studentsCount: 149,
    cover: STUDY_PHOTOS.courseCovers[3],
    summary:
      "Hồi quy tuyến tính, phân loại Logistic, SVM, Cây quyết định, Random Forest, mạng nơ-ron cơ bản và đánh giá mô hình.",
    syllabus: [
      "Chương 1: Tổng quan Học có giám sát và Không giám sát",
      "Chương 2: Hồi quy tuyến tính, Regularization & Gradient Descent",
      "Chương 3: Phân loại với Logistic Regression, KNN & Naive Bayes",
      "Chương 4: Cây quyết định, Random Forest và Boosting",
      "Chương 5: Phân cụm K-Means & giảm chiều dữ liệu PCA",
      "Chương 6: Đánh giá mô hình (Precision, Recall, F1, ROC-AUC)",
    ],
    outcomes: [
      "Hỏi đáp trực tiếp khái niệm và công thức trên tài liệu PDF gốc.",
      "Tạo bộ thẻ ghi nhớ công thức và sơ đồ so sánh thuật toán.",
    ],
  },
  {
    id: "econ-micro",
    code: "ECO2012",
    title: "Kinh tế học vi mô & Phân tích thị trường",
    category: "Kinh tế & Quản trị",
    instructor: "ThS. Vũ Lan Anh",
    level: "Đại học · Năm 1",
    chaptersCount: 5,
    pdfCount: 5,
    quizCount: 9,
    studentsCount: 175,
    cover: STUDY_PHOTOS.courseCovers[4],
    summary:
      "Quy luật cung cầu, độ co giãn, hành vi người tiêu dùng, lý thuyết sản xuất – chi phí và cấu trúc thị trường cạnh tranh hoàn hảo đến độc quyền.",
    syllabus: [
      "Chương 1: Cung, cầu và cân bằng thị trường",
      "Chương 2: Độ co giãn và chính sách giá của Chính phủ",
      "Chương 3: Lý thuyết hành vi người tiêu dùng",
      "Chương 4: Lý thuyết sản xuất và chi phí doanh nghiệp",
      "Chương 5: Cạnh tranh hoàn hảo, độc quyền & cạnh tranh độc quyền",
    ],
    outcomes: [
      "Ôn tập nhanh định nghĩa kinh tế bằng Flashcard lật thẻ.",
      "Lập kế hoạch ôn thi tự động trước ngày thi cuối kỳ.",
    ],
  },
  {
    id: "eng-ielts",
    code: "ENG2104",
    title: "Tiếng Anh học thuật & Đọc hiểu chuyên ngành",
    category: "Ngoại ngữ",
    instructor: "ThS. Đặng Minh Châu",
    level: "Đại học · Đại cương",
    chaptersCount: 4,
    pdfCount: 6,
    quizCount: 8,
    studentsCount: 240,
    cover: STUDY_PHOTOS.courseCovers[5],
    summary:
      "Kỹ năng đọc hiểu tài liệu khoa học (Skimming/Scanning), từ vựng học thuật cốt lõi, tóm tắt bài báo và luyện đề trắc nghiệm đọc hiểu.",
    syllabus: [
      "Chương 1: Chiến lược đọc nhanh Skimming & Scanning tài liệu học thuật",
      "Chương 2: Từ vựng học thuật (Academic Word List) theo ngữ cảnh",
      "Chương 3: Phân tích cấu trúc đoạn văn và suy luận ý chính",
      "Chương 4: Luyện đề đọc hiểu tổng hợp & quản lý thời gian",
    ],
    outcomes: [
      "Bôi đen thuật ngữ trên PDF tiếng Anh để tạo ngay thẻ từ vựng Flashcard.",
      "Hỏi đáp song ngữ Việt – Anh với trích dẫn đoạn gốc chính xác.",
    ],
  },
];

export default function HomePage() {
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("Tất cả");
  const [selectedCourse, setSelectedCourse] = useState<PublicCourse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    api<User>("/auth/me", { signal: controller.signal }, false)
      .then((data) => {
        if (!controller.signal.aborted) setUser(data);
      })
      .catch(() => {
        // khách chưa đăng nhập
      });
    return () => controller.abort();
  }, []);

  const workspaceHref =
    user?.role === "student"
      ? "/overview"
      : user?.role === "admin"
        ? "/dashboard"
        : "/dashboard";

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PUBLIC_COURSES.filter((course) => {
      const matchCategory =
        selectedCategory === "Tất cả" || course.category === selectedCategory;
      if (!matchCategory) return false;
      if (!q) return true;
      return (
        course.title.toLowerCase().includes(q) ||
        course.code.toLowerCase().includes(q) ||
        course.instructor.toLowerCase().includes(q) ||
        course.category.toLowerCase().includes(q) ||
        course.summary.toLowerCase().includes(q)
      );
    });
  }, [searchQuery, selectedCategory]);

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      {/* Guest Header */}
      <header className="sticky top-0 z-30 border-b-[1.5px] border-structural bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[60px] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-8">
            <Link href="/">
              <BrandMark />
            </Link>

            <nav
              aria-label="Điều hướng khách"
              className="hidden items-center gap-6 text-sm font-medium text-ink-2 md:flex"
            >
              <a href="#intro" className="transition-colors hover:text-primary">
                Giới thiệu
              </a>
              <a href="#courses" className="transition-colors hover:text-primary">
                Khóa học công khai
              </a>
              <a href="#workflow" className="transition-colors hover:text-primary">
                Quy trình học
              </a>
              <a href="#roles" className="transition-colors hover:text-primary">
                Vai trò hệ thống
              </a>
              <Link href="/shared" className="font-semibold text-primary hover:underline">
                Nhập mã chia sẻ
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={toggleTheme}
              title={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
              aria-label={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>

            {user ? (
              <Link href={workspaceHref}>
                <Button size="sm">Vào không gian học</Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="outline" size="sm">
                    Đăng nhập
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="sm">Đăng ký</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-16 px-4 py-10 sm:px-8 sm:py-14">
        {/* 1. Hero & System Introduction */}
        <section
          id="intro"
          className="grid items-center gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:gap-14"
        >
          <div className="animate-fade-up space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-ink-2">
              <GraduationCap className="size-4 text-primary" />
              Nền tảng học tập, giảng dạy và ôn thi theo giáo trình tích hợp AI
            </span>

            <h1 className="font-editorial text-4xl font-semibold leading-[1.14] tracking-tight sm:text-5xl">
              Học sâu từ từng trang giáo trình, ôn thi chủ động cùng AI.
            </h1>

            <p className="max-w-[58ch] text-base leading-relaxed text-ink-2">
              StudyFlow AI kết nối học viên và giảng viên trong một không gian học tập khép kín: đọc giáo trình PDF trực tiếp, hỏi đáp RAG có trích dẫn đúng trang nguồn, tạo Flashcard &amp; Sơ đồ tư duy, luyện Quiz tự chấm điểm và tự động lập kế hoạch ôn tập cá nhân hóa.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              {user ? (
                <Link href={workspaceHref}>
                  <Button size="lg">Mở không gian làm việc</Button>
                </Link>
              ) : (
                <>
                  <Link href="/register">
                    <Button size="lg">
                      <UserPlus className="size-4" />
                      Đăng ký Học viên / Giảng viên
                    </Button>
                  </Link>
                  <a href="#courses">
                    <Button variant="outline" size="lg">
                      Khám phá khóa học
                    </Button>
                  </a>
                </>
              )}
            </div>

            {!user && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-3">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 font-medium text-ink-2 hover:text-primary"
                >
                  Đã có tài khoản? Đăng nhập bằng Email
                </Link>
                <span aria-hidden="true">·</span>
                <Link
                  href="/forgot-password"
                  className="inline-flex items-center gap-1.5 font-medium text-ink-2 hover:text-primary"
                >
                  <KeyRound className="size-3.5" />
                  Quên mật khẩu? Đặt lại ngay
                </Link>
              </div>
            )}

            {/* Key Value Highlights */}
            <div className="grid grid-cols-3 gap-4 border-t border-border pt-6">
              <div>
                <div className="font-editorial text-2xl font-semibold text-foreground">
                  100% nguồn
                </div>
                <div className="mt-0.5 text-xs text-ink-3">
                  Câu trả lời RAG kèm số trang PDF
                </div>
              </div>
              <div>
                <div className="font-editorial text-2xl font-semibold text-foreground">
                  AI cục bộ
                </div>
                <div className="mt-0.5 text-xs text-ink-3">
                  Ollama + pgvector bảo mật dữ liệu
                </div>
              </div>
              <div>
                <div className="font-editorial text-2xl font-semibold text-foreground">
                  Ngưỡng 70%
                </div>
                <div className="mt-0.5 text-xs text-ink-3">
                  Tự phát hiện chủ đề yếu &amp; xếp lịch ôn
                </div>
              </div>
            </div>
          </div>

          {/* Photo Collage */}
          <div className="animate-fade-up delay-2 grid gap-4 sm:grid-cols-2">
            <div className="group relative aspect-[4/3] overflow-hidden rounded-2xl border border-border sm:col-span-2">
              <img
                src={theme === "dark" ? STUDY_PHOTOS.heroNight : STUDY_PHOTOS.heroDay}
                alt="Không gian đọc sách đại học"
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute inset-x-4 bottom-4 rounded-lg bg-black/75 px-4 py-2.5 text-xs text-white backdrop-blur-sm">
                Phòng đọc PDF 3 cột: Tài liệu gốc song song Hỏi đáp RAG, Flashcard, Sơ đồ &amp; Quiz
              </div>
            </div>
            <div className="group aspect-[16/10] overflow-hidden rounded-xl border border-border">
              <img
                src={STUDY_PHOTOS.notebookDesk}
                alt="Ghi chép và tạo Flashcard từ giáo trình"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </div>
            <div className="group aspect-[16/10] overflow-hidden rounded-xl border border-border">
              <img
                src={STUDY_PHOTOS.swissLibrary}
                alt="Không gian học tập hiện đại"
                className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
            </div>
          </div>
        </section>

        {/* 2. Public Courses Catalog: Search + Filter + Detail Modal */}
        <section id="courses" className="scroll-mt-20 space-y-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h2 className="font-editorial text-3xl font-semibold">
                Danh mục khóa học công khai
              </h2>
              <p className="mt-1.5 text-sm text-ink-2">
                Tìm kiếm, lọc theo chuyên ngành và xem trước đề cương giáo trình trước khi đăng ký học.
              </p>
            </div>

            <div className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên khóa học, mã môn, giảng viên..."
                className="pl-9 pr-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Xóa từ khóa tìm kiếm"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-ink-3 hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {PUBLIC_CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={cn(
                    "rounded-full border px-4 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-ink-2 hover:border-foreground/40 hover:text-foreground",
                  )}
                >
                  {category}
                </button>
              );
            })}
            <span className="ml-auto text-xs text-ink-3">
              Hiển thị {filteredCourses.length}/{PUBLIC_COURSES.length} khóa học
            </span>
          </div>

          {/* Course Cards Grid */}
          {filteredCourses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center">
              <p className="font-semibold text-foreground">
                Không tìm thấy khóa học phù hợp với &ldquo;{searchQuery}&rdquo;
              </p>
              <p className="mt-1 text-sm text-ink-2">
                Thử đổi danh mục hoặc xóa bộ lọc để xem toàn bộ khóa học công khai.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCategory("Tất cả");
                }}
              >
                Đặt lại bộ lọc
              </Button>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredCourses.map((course, idx) => (
                <article
                  key={course.id}
                  className={cn(
                    "group card-lift animate-fade-up flex flex-col overflow-hidden rounded-2xl border border-border bg-card",
                    `delay-${(idx % 3) + 1}`,
                  )}
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={course.cover}
                      alt={course.title}
                      className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                    <div className="absolute left-3 top-3 flex items-center gap-1.5">
                      <Badge className="bg-card/95 text-foreground backdrop-blur-sm">
                        {course.category}
                      </Badge>
                    </div>
                    <div className="absolute bottom-3 right-3 rounded bg-black/70 px-2 py-0.5 font-mono text-[11px] font-medium text-white backdrop-blur-sm">
                      {course.code}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <div className="text-xs text-ink-3">
                      {course.instructor} · {course.level}
                    </div>
                    <h3 className="font-editorial mt-1.5 text-xl font-semibold leading-snug text-foreground">
                      {course.title}
                    </h3>
                    <p className="mt-2 line-clamp-2 text-sm text-ink-2">
                      {course.summary}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs text-ink-3">
                      <span className="inline-flex items-center gap-1">
                        <BookOpen className="size-3.5" />
                        {course.chaptersCount} chương
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <FileText className="size-3.5" />
                        {course.pdfCount} PDF
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ClipboardList className="size-3.5" />
                        {course.quizCount} Quiz
                      </span>
                      <span className="ml-auto inline-flex items-center gap-1">
                        <Users className="size-3.5" />
                        {course.studentsCount}
                      </span>
                    </div>

                    <div className="mt-4 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => setSelectedCourse(course)}
                      >
                        Xem chi tiết
                      </Button>
                      <Link
                        href={user ? "/courses" : "/register"}
                        className="flex-1"
                      >
                        <Button size="sm" className="w-full">
                          {user ? "Vào học" : "Tham gia"}
                        </Button>
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 3. 4-Step Learning Flow */}
        <section
          id="workflow"
          className="scroll-mt-20 rounded-2xl border border-border bg-card p-7 sm:p-10"
        >
          <div className="mb-8 max-w-2xl">
            <h2 className="font-editorial text-3xl font-semibold">
              Quy trình học tập và ôn thi khép kín trong 4 bước
            </h2>
            <p className="mt-2 text-sm text-ink-2">
              Từ lúc tải giáo trình PDF lên cho đến khi bước vào phòng thi, mọi kiến thức, bài tập và tiến độ đều được liên kết chặt chẽ.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: FileSearch,
                title: "1. Tải PDF & lập chỉ mục",
                desc: "Hỗ trợ giáo trình PDF tới 500 trang và OCR tiếng Việt/Anh cho tài liệu scan.",
              },
              {
                icon: BookOpen,
                title: "2. Đọc & Hỏi đáp có nguồn",
                desc: "Đặt câu hỏi trực tiếp trong phòng đọc và nhảy ngay tới đúng trang giáo trình gốc.",
              },
              {
                icon: Layers,
                title: "3. Flashcard, Sơ đồ & Quiz",
                desc: "Sinh tự động bằng AI hoặc bôi đen văn bản trên PDF để tạo thẻ lật, sơ đồ và đề luyện tập.",
              },
              {
                icon: CalendarDays,
                title: "4. Lộ trình ôn thi cá nhân",
                desc: "Phân tích chủ đề dưới ngưỡng 70% và tự xếp lịch ôn vào khung giờ rảnh (UTC+7).",
              },
            ].map(({ icon: Icon, title, desc }, idx) => (
              <div
                key={title}
                className={`card-lift animate-fade-up rounded-xl border border-border bg-background/60 p-5 delay-${idx + 1}`}
              >
                <div className="grid size-10 place-items-center rounded-lg bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </div>
                <h3 className="mt-4 font-semibold text-foreground">{title}</h3>
                <p className="mt-1.5 text-sm text-ink-2">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Role-based Value: Students, Teachers & Admin */}
        <section id="roles" className="scroll-mt-20 space-y-6">
          <div className="max-w-2xl">
            <h2 className="font-editorial text-3xl font-semibold">
              Thiết kế chuyên biệt cho từng vai trò
            </h2>
            <p className="mt-1.5 text-sm text-ink-2">
              Mỗi tài khoản sở hữu không gian làm việc riêng với thanh điều hướng bên trái trực quan và hệ thống thống kê chuyên sâu.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <article className="group card-lift overflow-hidden rounded-2xl border border-border bg-card">
              <div className="h-44 overflow-hidden">
                <img
                  src={STUDY_PHOTOS.courseCovers[0]}
                  alt="Học viên tự học và ôn thi"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
              <div className="p-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                  <GraduationCap className="size-4" />
                  Dành cho Học viên
                </div>
                <h3 className="font-editorial mt-2 text-2xl font-semibold">
                  Tự học chủ động, ôn đúng trọng tâm
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-ink-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Học theo giáo trình, tham gia lớp bằng mã mời hoặc quét QR.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Chatbot RAG trích nguồn, Flashcard, Sơ đồ tư duy và sổ tay câu sai.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Biểu đồ điểm mạnh/yếu và lịch ôn thi cá nhân hóa (UTC+7).</span>
                  </li>
                </ul>
              </div>
            </article>

            <article className="group card-lift overflow-hidden rounded-2xl border border-border bg-card">
              <div className="h-44 overflow-hidden">
                <img
                  src={STUDY_PHOTOS.campusHall}
                  alt="Giảng viên quản lý lớp học đại học"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
              <div className="p-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                  <Users className="size-4" />
                  Dành cho Giảng viên
                </div>
                <h3 className="font-editorial mt-2 text-2xl font-semibold">
                  Soạn quiz nhanh, nắm rõ lỗ hổng lớp
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-ink-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Quản lý môn giảng dạy, công bố tài liệu PDF và tạo mã lớp QR.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>AI sinh bản nháp trắc nghiệm từ giáo trình, biên soạn và giao bài.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Báo cáo lớp theo quiz, chủ đề hay sai và học viên cần hỗ trợ.</span>
                  </li>
                </ul>
              </div>
            </article>

            <article className="group card-lift overflow-hidden rounded-2xl border border-border bg-card">
              <div className="h-44 overflow-hidden">
                <img
                  src={STUDY_PHOTOS.swissLibrary}
                  alt="Quản trị hệ thống học tập"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
              <div className="p-6">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
                  <ShieldCheck className="size-4" />
                  Dành cho Quản trị viên
                </div>
                <h3 className="font-editorial mt-2 text-2xl font-semibold">
                  Vận hành tập trung chuẩn CRM
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-ink-2">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Quản lý tài khoản, phân quyền, khóa/mở khóa và nhật ký quản trị.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Giám sát hàng đợi xử lý OCR/PDF và thống kê lượt gọi AI cục bộ.</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                    <span>Dashboard trực quan toàn hệ thống theo thời gian thực.</span>
                  </li>
                </ul>
              </div>
            </article>
          </div>
        </section>

        {/* 5. Final Call to Action Banner */}
        <section className="relative overflow-hidden rounded-2xl border border-border">
          <img
            src={STUDY_PHOTOS.overviewLibrary}
            alt="Thư viện đại học"
            className="h-64 w-full object-cover"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/72 p-6 text-center text-white">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-medium text-[#FDE68A] backdrop-blur-sm">
              <Sparkles className="size-3.5" />
              Sẵn sàng cho kỳ học mới
            </span>
            <h2 className="font-editorial mt-3 max-w-xl text-3xl font-semibold">
              Bắt đầu học tập và giảng dạy gọn gàng hơn ngay hôm nay.
            </h2>
            <p className="mt-2 max-w-lg text-sm text-white/85">
              Đăng ký miễn phí tài khoản Học viên hoặc Giảng viên để tải lên giáo trình PDF đầu tiên và trải nghiệm trợ lý AI trích dẫn trang nguồn.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href={user ? workspaceHref : "/register"}>
                <Button size="lg">
                  {user ? "Vào không gian làm việc" : "Đăng ký miễn phí"}
                </Button>
              </Link>
              {!user && (
                <Link href="/login">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-white/40 bg-white/15 text-white hover:bg-white/25 hover:text-white"
                  >
                    Đăng nhập
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Public Course Detail Dialog */}
      <Dialog
        open={Boolean(selectedCourse)}
        onOpenChange={(open) => {
          if (!open) setSelectedCourse(null);
        }}
      >
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-2xl">
          {selectedCourse && (
            <div className="flex max-h-[86dvh] flex-col">
              <div className="relative h-48 shrink-0 overflow-hidden border-b border-border">
                <img
                  src={selectedCourse.cover}
                  alt={selectedCourse.title}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent px-6 pb-4 pt-10 text-white">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-white/95 px-2.5 py-0.5 text-xs font-semibold text-[#141513]">
                      {selectedCourse.category}
                    </span>
                    <span className="rounded bg-black/55 px-2 py-0.5 font-mono text-xs text-white/95 backdrop-blur-xs">
                      {selectedCourse.code}
                    </span>
                    <span className="text-xs text-white/90">
                      · {selectedCourse.level}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-sm">
                <DialogHeader className="mx-0 mt-0 rounded-none border-0 bg-transparent p-0">
                  <DialogTitle className="font-editorial text-2xl leading-snug text-foreground">
                    {selectedCourse.title}
                  </DialogTitle>
                  <DialogDescription className="text-sm text-ink-2">
                    Giảng viên phụ trách:{" "}
                    <strong className="text-foreground">{selectedCourse.instructor}</strong>{" "}
                    · {selectedCourse.chaptersCount} chương · {selectedCourse.pdfCount} tài liệu PDF ·{" "}
                    {selectedCourse.quizCount} bộ Quiz
                  </DialogDescription>
                </DialogHeader>

                <p className="leading-relaxed text-ink-2">{selectedCourse.summary}</p>

                <div>
                  <h4 className="font-semibold text-foreground">
                    Đề cương chương trình học
                  </h4>
                  <ul className="mt-2.5 space-y-2 rounded-xl border border-border bg-secondary/40 p-4 text-ink-2">
                    {selectedCourse.syllabus.map((chapter) => (
                      <li key={chapter} className="flex items-start gap-2.5">
                        <BookOpen className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>{chapter}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold text-foreground">
                    Công cụ AI đi kèm khóa học
                  </h4>
                  <ul className="mt-2.5 space-y-2 text-ink-2">
                    {selectedCourse.outcomes.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <DialogFooter className="mx-0 mb-0 shrink-0 gap-2 rounded-none border-t border-border bg-secondary/40 px-6 py-4 sm:justify-between">
                <Button
                  variant="outline"
                  onClick={() => setSelectedCourse(null)}
                >
                  Đóng
                </Button>
                <div className="flex flex-wrap gap-2">
                  {!user && (
                    <Link href="/login">
                      <Button variant="outline">Đăng nhập</Button>
                    </Link>
                  )}
                  <Link href={user ? "/courses" : "/register"}>
                    <Button>
                      {user ? "Mở trong Môn học" : "Đăng ký để tham gia học"}
                    </Button>
                  </Link>
                </div>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <SiteFooter />
    </div>
  );
}
