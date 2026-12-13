"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BookOpen,
  CalendarCheck2,
  ClipboardList,
  Cpu,
  FileCheck2,
  GraduationCap,
  RefreshCw,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useUser } from "@/components/app-shell";
import { ErrorState, LoadingState } from "@/components/feedback";
import { useTheme } from "@/components/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { api, errorMessage, formatDate, type User } from "@/lib/api";
import type { ClassroomReport } from "@/lib/classroom-reports";
import { listAll, type Classroom, type Course } from "@/lib/courses";
import {
  operationLabel,
  processingStatusLabel,
  type ProcessingOverview,
  type UsageOverview,
} from "@/lib/operations";
import type { StudentOverview } from "@/lib/overview";
import { toPercent } from "@/lib/photos";
import type { QuizListItem } from "@/lib/quizzes";

function useChartPalette() {
  const { theme } = useTheme();
  const isDark = theme === "dark";
  return {
    primary: isDark ? "#E5A93C" : "#1B4D3E",
    secondary: isDark ? "#60A5FA" : "#2563EB",
    ok: isDark ? "#4ADE80" : "#15803D",
    warn: isDark ? "#FBBF24" : "#D97706",
    danger: isDark ? "#F87171" : "#B42318",
    grid: isDark ? "#2B303A" : "#E5E2D8",
    axis: isDark ? "#9CA3AF" : "#667085",
    tooltipBg: isDark ? "#1A1D22" : "#FFFFFF",
    tooltipBorder: isDark ? "#374151" : "#DCD9CE",
    tooltipText: isDark ? "#ECEFF4" : "#141513",
  };
}

function shortDay(iso: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
  }).format(new Date(iso));
}

/* ==================== ADMIN CRM ANALYTICS DASHBOARD ==================== */
function AdminDashboard() {
  const palette = useChartPalette();
  const [users, setUsers] = useState<User[]>([]);
  const [processing, setProcessing] = useState<ProcessingOverview | null>(null);
  const [usage, setUsage] = useState<UsageOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [u, p, a] = await Promise.all([
        api<User[]>("/admin/users"),
        api<ProcessingOverview>("/admin/processing"),
        api<UsageOverview>("/admin/ai-usage"),
      ]);
      setUsers(u);
      setProcessing(p);
      setUsage(a);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (loading) return <LoadingState label="Đang tải thống kê hệ thống..." />;
  if (error) return <ErrorState message={error} retry={load} />;

  const students = users.filter((u) => u.role === "student").length;
  const teachers = users.filter((u) => u.role === "teacher").length;
  const admins = users.filter((u) => u.role === "admin").length;
  const activeUsers = users.filter((u) => u.status === "active").length;
  const activeRate = users.length > 0 ? Math.round((activeUsers / users.length) * 100) : 0;

  const readyDocs = processing?.counts.ready ?? 0;
  const failedDocs = processing?.counts.failed ?? 0;
  const totalDocs = processing?.total ?? 0;

  const roleData = [
    { name: "Sinh viên", value: students, color: palette.primary },
    { name: "Giảng viên", value: teachers, color: palette.ok },
    { name: "Quản trị viên", value: admins, color: palette.warn },
  ].filter((d) => d.value > 0);

  // Group user registrations + AI calls by day
  const dayMap = new Map<string, { day: string; users: number; aiCalls: number }>();
  for (const u of users) {
    const d = shortDay(u.created_at);
    const cur = dayMap.get(d) ?? { day: d, users: 0, aiCalls: 0 };
    cur.users += 1;
    dayMap.set(d, cur);
  }
  for (const item of usage?.items ?? []) {
    const d = shortDay(item.created_at);
    const cur = dayMap.get(d) ?? { day: d, users: 0, aiCalls: 0 };
    cur.aiCalls += 1;
    dayMap.set(d, cur);
  }
  const timelineData = Array.from(dayMap.values()).slice(-10);

  const processingBarData = (["ready", "processing", "queued", "failed"] as const).map(
    (k) => ({
      name: processingStatusLabel[k],
      count: processing?.counts[k] ?? 0,
      color:
        k === "ready"
          ? palette.ok
          : k === "failed"
            ? palette.danger
            : k === "processing"
              ? palette.warn
              : palette.secondary,
    }),
  );

  const aiOpData = Object.entries(usage?.operations ?? {}).map(([op, count]) => ({
    name: operationLabel[op] ?? op,
    count,
  }));

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    border: `1px solid ${palette.tooltipBorder}`,
    borderRadius: "10px",
    color: palette.tooltipText,
    fontSize: "13px",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">
            Dashboard Quản trị hệ thống
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Phân tích trực quan tăng trưởng người dùng, hàng đợi tài liệu PDF và lưu lượng dịch vụ AI.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={load}>
          <RefreshCw className="size-4" />
          Làm mới dữ liệu
        </Button>
      </div>

      {/* 4 KPI Cards with Progress Bars */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Tổng người dùng</CardTitle>
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
              <Users className="size-4" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{users.length}</div>
            <div className="mt-2 flex items-center justify-between text-xs text-ink-3">
              <span>Tỷ lệ hoạt động</span>
              <span className="font-semibold text-status-ok">{activeRate}%</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary">
              <div className="h-full rounded-full bg-[var(--ok)]" style={{ width: `${activeRate}%` }} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Tài liệu PDF xử lý</CardTitle>
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
              <FileCheck2 className="size-4" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">
              {readyDocs} <span className="text-base font-normal text-ink-3">/ {totalDocs}</span>
            </div>
            <p className="mt-2 text-xs text-ink-3">
              {failedDocs > 0 ? `${failedDocs} tài liệu lỗi cần kiểm tra` : "Hàng đợi hoạt động ổn định"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Tổng lượt gọi AI</CardTitle>
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
              <Activity className="size-4" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{usage?.total ?? 0}</div>
            <p className="mt-2 text-xs text-ink-3">
              {usage?.success_count ?? 0} thành công · {usage?.failed_count ?? 0} thất bại
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Hiệu năng AI TB</CardTitle>
            <span className="grid size-8 place-items-center rounded-lg bg-accent text-accent-foreground">
              <Cpu className="size-4" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">
              {usage?.average_duration_ms ? `${Math.round(usage.average_duration_ms)} ms` : "—"}
            </div>
            <p className="mt-2 text-xs text-ink-3">
              {usage?.recorded_tokens?.toLocaleString("vi-VN") ?? 0} token đã ghi nhận
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Area Chart (7 cols) + Donut Role Chart (5 cols) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="font-editorial text-xl">
              Xu hướng đăng ký &amp; sử dụng AI theo ngày
            </CardTitle>
            <CardDescription>
              Theo dõi biến động tài khoản mới và lượt gọi mô hình theo thời gian.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradUsers" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={palette.primary} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={palette.primary} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gradAi" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={palette.secondary} stopOpacity={0.35} />
                      <stop offset="95%" stopColor={palette.secondary} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
                  <XAxis dataKey="day" stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend />
                  <Area
                    type="monotone"
                    dataKey="users"
                    name="Tài khoản mới"
                    stroke={palette.primary}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#gradUsers)"
                  />
                  <Area
                    type="monotone"
                    dataKey="aiCalls"
                    name="Lượt gọi AI"
                    stroke={palette.secondary}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#gradAi)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-editorial text-xl">
                Cơ cấu vai trò
              </CardTitle>
              <CardDescription>Phân bổ tài khoản hiện tại</CardDescription>
            </div>
            <Link href="/admin/users" className="text-xs font-semibold text-primary hover:underline">
              Quản lý
            </Link>
          </CardHeader>
          <CardContent>
            <div className="h-[290px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={roleData}
                    cx="50%"
                    cy="48%"
                    innerRadius={64}
                    outerRadius={98}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {roleData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: PDF Processing Bar Chart + AI Operations Bar Chart */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-editorial text-xl">
                Trạng thái xử lý PDF
              </CardTitle>
              <CardDescription>Phân loại tài liệu theo hàng đợi worker</CardDescription>
            </div>
            <Link href="/admin/processing" className="text-xs font-semibold text-primary hover:underline">
              Xem chi tiết
            </Link>
          </CardHeader>
          <CardContent>
            <div className="h-[250px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={processingBarData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
                  <XAxis dataKey="name" stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" name="Số tài liệu" radius={[6, 6, 0, 0]} maxBarSize={52}>
                    {processingBarData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="font-editorial text-xl">
                Lượt gọi AI theo chức năng
              </CardTitle>
              <CardDescription>Tần suất sử dụng RAG, Quiz, Flashcard và Sơ đồ</CardDescription>
            </div>
            <Link href="/admin/ai-usage" className="text-xs font-semibold text-primary hover:underline">
              Xem log AI
            </Link>
          </CardHeader>
          <CardContent>
            {aiOpData.length === 0 ? (
              <div className="flex h-[250px] items-center justify-center text-sm text-ink-3">
                Chưa có lượt gọi AI nào được ghi nhận.
              </div>
            ) : (
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={aiOpData}
                    layout="vertical"
                    margin={{ top: 6, right: 20, left: 20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} horizontal={false} />
                    <XAxis type="number" stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="name" stroke={palette.axis} fontSize={12} width={125} tickLine={false} axisLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Bar dataKey="count" name="Lượt gọi" fill={palette.primary} radius={[0, 6, 6, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ==================== TEACHER ANALYTICS DASHBOARD ==================== */
function TeacherDashboard() {
  const palette = useChartPalette();
  const [courses, setCourses] = useState<Course[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [quizzes, setQuizzes] = useState<QuizListItem[]>([]);
  const [reports, setReports] = useState<ClassroomReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, cls, qz] = await Promise.all([
        listAll<Course>("/courses"),
        listAll<Classroom>("/classrooms"),
        listAll<QuizListItem>("/quizzes"),
      ]);
      setCourses(c);
      setClassrooms(cls);
      setQuizzes(qz);

      const reps = await Promise.all(
        cls.slice(0, 8).map((item) =>
          api<ClassroomReport>(`/classrooms/${item.id}/report`).catch(() => null),
        ),
      );
      setReports(reps.filter((r): r is ClassroomReport => r !== null));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (loading) return <LoadingState label="Đang tải thống kê giảng dạy..." />;
  if (error) return <ErrorState message={error} retry={load} />;

  const totalStudents = reports.reduce((s, r) => s + r.current_member_count, 0);
  const totalSubmissions = reports.reduce((s, r) => s + r.submitted_count, 0);
  const publishedQuizzes = quizzes.filter((q) => q.status === "published").length;

  const classBarData = reports.map((r) => ({
    name: r.classroom_title.length > 18 ? `${r.classroom_title.slice(0, 18)}…` : r.classroom_title,
    students: r.current_member_count,
    submissions: r.submitted_count,
  }));

  const topicAgg = reports
    .flatMap((r) => r.topics)
    .filter((t) => t.accuracy !== null)
    .slice(0, 8)
    .map((t) => ({
      name: t.topic.length > 20 ? `${t.topic.slice(0, 20)}…` : t.topic,
      accuracy: toPercent(t.accuracy) ?? 0,
    }));

  const quizStatusPie = [
    { name: "Đã phát hành", value: publishedQuizzes, color: palette.ok },
    { name: "Bản nháp", value: Math.max(0, quizzes.length - publishedQuizzes), color: palette.warn },
  ].filter((d) => d.value > 0);

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    border: `1px solid ${palette.tooltipBorder}`,
    borderRadius: "10px",
    color: palette.tooltipText,
    fontSize: "13px",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">
            Dashboard Giảng dạy
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Phân tích sĩ số lớp, tỷ lệ nộp bài và độ chính xác theo chủ đề trên toàn bộ lớp phụ trách.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/reports">
            <Button size="sm">Mở báo cáo chi tiết</Button>
          </Link>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="size-4" />
            Làm mới
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Môn giảng dạy</CardTitle>
            <BookOpen className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{courses.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Lớp phụ trách</CardTitle>
            <Users className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{classrooms.length}</div>
            <p className="mt-1 text-xs text-ink-3">{totalStudents} sinh viên đang theo học</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Bộ Quiz</CardTitle>
            <ClipboardList className="size-4 text-status-ok" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{quizzes.length}</div>
            <p className="mt-1 text-xs text-ink-3">{publishedQuizzes} đã phát hành</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Tổng lượt nộp bài</CardTitle>
            <TrendingUp className="size-4 text-status-ok" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{totalSubmissions}</div>
            <p className="mt-1 text-xs text-ink-3">Trên {reports.length} lớp có báo cáo</p>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="font-editorial text-xl">
              So sánh sĩ số &amp; lượt nộp theo lớp
            </CardTitle>
            <CardDescription>Tổng quan mức độ tham gia làm bài giữa các lớp</CardDescription>
          </CardHeader>
          <CardContent>
            {classBarData.length === 0 ? (
              <div className="flex h-[270px] items-center justify-center text-sm text-ink-3">
                Chưa có dữ liệu lớp học để vẽ biểu đồ.
              </div>
            ) : (
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classBarData} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
                    <XAxis dataKey="name" stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                    <Bar dataKey="students" name="Sinh viên" fill={palette.secondary} radius={[6, 6, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="submissions" name="Lượt nộp bài" fill={palette.primary} radius={[6, 6, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="font-editorial text-xl">Trạng thái Quiz</CardTitle>
            <CardDescription>Tỷ lệ phát hành vào lớp</CardDescription>
          </CardHeader>
          <CardContent>
            {quizStatusPie.length === 0 ? (
              <div className="flex h-[270px] items-center justify-center text-sm text-ink-3">
                Chưa có bộ quiz nào.
              </div>
            ) : (
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={quizStatusPie}
                      cx="50%"
                      cy="48%"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {quizStatusPie.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Topic Accuracy across classes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="font-editorial text-xl">
              Độ chính xác theo chủ đề (Ngưỡng 70%)
            </CardTitle>
            <CardDescription>Giúp nhận diện nhanh các chủ đề sinh viên hay làm sai</CardDescription>
          </div>
          <Badge variant="outline">Mốc chuẩn: 70%</Badge>
        </CardHeader>
        <CardContent>
          {topicAgg.length === 0 ? (
            <div className="py-8 text-center text-sm text-ink-3">
              Chưa có đủ lượt nộp bài để thống kê độ chính xác theo chủ đề.
            </div>
          ) : (
            <div className="h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topicAgg} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
                  <XAxis dataKey="name" stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} unit="%" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <ReferenceLine y={70} stroke={palette.danger} strokeDasharray="4 4" />
                  <Bar dataKey="accuracy" name="Tỷ lệ đúng (%)" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {topicAgg.map((t) => (
                      <Cell key={t.name} fill={t.accuracy >= 70 ? palette.ok : palette.warn} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/* ==================== STUDENT ANALYTICS DASHBOARD ==================== */
function StudentDashboard() {
  const palette = useChartPalette();
  const [courses, setCourses] = useState<Course[]>([]);
  const [classrooms, setClassrooms] = useState<Classroom[]>([]);
  const [overview, setOverview] = useState<StudentOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [c, cls, ov] = await Promise.all([
        listAll<Course>("/courses"),
        listAll<Classroom>("/classrooms"),
        api<StudentOverview>("/overview"),
      ]);
      setCourses(c);
      setClassrooms(cls);
      setOverview(ov);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  if (loading) return <LoadingState label="Đang tải thống kê học tập..." />;
  if (error) return <ErrorState message={error} retry={load} />;

  const recentAttempts = [...(overview?.recent_attempts ?? [])].reverse();
  const scoreTrend = recentAttempts.map((a, idx) => ({
    name: a.submitted_at ? shortDay(a.submitted_at) : `Lượt ${idx + 1}`,
    title: a.title,
    score: toPercent(a.score) ?? 0,
  }));

  const avgScore =
    scoreTrend.length > 0
      ? Math.round(scoreTrend.reduce((s, x) => s + x.score, 0) / scoreTrend.length)
      : null;

  const taskDone = overview?.plan_progress.completed_task_count ?? 0;
  const taskTotal = overview?.plan_progress.task_count ?? 0;
  const taskUnscheduled = overview?.plan_progress.unscheduled_task_count ?? 0;
  const taskRemaining = Math.max(0, taskTotal - taskDone);

  const planPieData = [
    { name: "Đã hoàn thành", value: taskDone, color: palette.ok },
    { name: "Chưa hoàn thành", value: taskRemaining, color: palette.primary },
    { name: "Chưa xếp lịch", value: taskUnscheduled, color: palette.warn },
  ].filter((d) => d.value > 0);

  const topics = overview?.analysis?.topics ?? [];
  const radarData = topics.slice(0, 6).map((t) => ({
    topic: t.topic.length > 16 ? `${t.topic.slice(0, 16)}…` : t.topic,
    accuracy: toPercent(t.accuracy) ?? 0,
    threshold: toPercent(overview?.analysis?.review_threshold) ?? 70,
  }));

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    border: `1px solid ${palette.tooltipBorder}`,
    borderRadius: "10px",
    color: palette.tooltipText,
    fontSize: "13px",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">
            Dashboard Thống kê học tập
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Bức tranh toàn diện về điểm số quiz, năng lực từng chủ đề và tiến độ kế hoạch ôn thi.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/progress">
            <Button size="sm">Phân tích chủ đề</Button>
          </Link>
          <Button variant="outline" size="sm" onClick={load}>
            <RefreshCw className="size-4" />
            Làm mới
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Môn học</CardTitle>
            <BookOpen className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{courses.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Lớp tham gia</CardTitle>
            <GraduationCap className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">{classrooms.length}</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Hoàn thành kế hoạch</CardTitle>
            <CalendarCheck2 className="size-4 text-status-ok" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">
              {taskDone} <span className="text-base font-normal text-ink-3">/ {taskTotal}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">Điểm TB gần đây</CardTitle>
            <TrendingUp className="size-4 text-status-ok" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold tabular-nums">
              {avgScore !== null ? `${avgScore}%` : "—"}
            </div>
            <p className="mt-1 text-xs text-ink-3">
              Từ {scoreTrend.length} lượt quiz đã nộp
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Score Trend AreaChart + Plan Progress Donut */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle className="font-editorial text-xl">
              Xu hướng điểm số các lượt Quiz
            </CardTitle>
            <CardDescription>Đường đứt nét đỏ biểu thị ngưỡng mục tiêu 70%</CardDescription>
          </CardHeader>
          <CardContent>
            {scoreTrend.length === 0 ? (
              <div className="flex h-[270px] flex-col items-center justify-center gap-2 text-sm text-ink-3">
                <p>Bạn chưa nộp bài quiz nào.</p>
                <Link href="/quizzes">
                  <Button size="sm" variant="outline">Mở thư viện Quiz</Button>
                </Link>
              </div>
            ) : (
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={scoreTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="gradScore" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={palette.primary} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={palette.primary} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={palette.grid} vertical={false} />
                    <XAxis dataKey="name" stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} />
                    <YAxis domain={[0, 100]} stroke={palette.axis} fontSize={12} tickLine={false} axisLine={false} unit="%" />
                    <Tooltip contentStyle={tooltipStyle} />
                    <ReferenceLine y={70} stroke={palette.danger} strokeDasharray="4 4" />
                    <Area
                      type="monotone"
                      dataKey="score"
                      name="Điểm số (%)"
                      stroke={palette.primary}
                      strokeWidth={2.5}
                      fill="url(#gradScore)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="font-editorial text-xl">Tiến độ ôn tập</CardTitle>
            <CardDescription>Phân bổ nhiệm vụ kế hoạch</CardDescription>
          </CardHeader>
          <CardContent>
            {planPieData.length === 0 ? (
              <div className="flex h-[270px] flex-col items-center justify-center gap-2 text-sm text-ink-3">
                <p>Chưa có kế hoạch ôn tập.</p>
                <Link href="/study-plans">
                  <Button size="sm" variant="outline">Tạo kế hoạch</Button>
                </Link>
              </div>
            ) : (
              <div className="h-[270px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={planPieData}
                      cx="50%"
                      cy="48%"
                      innerRadius={58}
                      outerRadius={90}
                      paddingAngle={4}
                      dataKey="value"
                    >
                      {planPieData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Radar Chart of Topic Mastery */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="font-editorial text-xl">
              Bản đồ năng lực theo chủ đề
            </CardTitle>
            <CardDescription>
              So sánh tỷ lệ trả lời đúng của bạn với ngưỡng chuẩn 70%
            </CardDescription>
          </div>
          {overview?.recent_attempts[0]?.submitted_at && (
            <Badge variant="outline">
              Cập nhật {formatDate(overview.recent_attempts[0].submitted_at)}
            </Badge>
          )}
        </CardHeader>
        <CardContent>
          {radarData.length < 3 ? (
            <div className="py-8 text-center text-sm text-ink-3">
              Cần dữ liệu từ ít nhất 3 chủ đề để vẽ biểu đồ mạng nhện (Radar Chart). Hãy làm thêm quiz ở các chương khác nhau.
            </div>
          ) : (
            <div className="h-[310px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="74%" data={radarData}>
                  <PolarGrid stroke={palette.grid} />
                  <PolarAngleAxis dataKey="topic" tick={{ fill: palette.axis, fontSize: 12 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fill: palette.axis, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend />
                  <Radar
                    name="Ngưỡng 70%"
                    dataKey="threshold"
                    stroke={palette.warn}
                    fill={palette.warn}
                    fillOpacity={0.08}
                    strokeDasharray="4 4"
                  />
                  <Radar
                    name="Độ chính xác (%)"
                    dataKey="accuracy"
                    stroke={palette.primary}
                    fill={palette.primary}
                    fillOpacity={0.35}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useUser();
  if (user.role === "admin") return <AdminDashboard />;
  if (user.role === "teacher") return <TeacherDashboard />;
  return <StudentDashboard />;
}
