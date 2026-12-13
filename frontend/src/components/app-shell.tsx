"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ClipboardList,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Share2,
  ShieldCheck,
  Sun,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { BrandLogoIcon, BrandMark } from "@/components/brand-logo";
import { ErrorState, LoadingState } from "@/components/feedback";
import { SiteFooter } from "@/components/site-footer";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { api, ApiError, errorMessage, roleLabel, type User } from "@/lib/api";
import { classroomCodeFromHash } from "@/lib/classroom-invites";
import { cn } from "@/lib/utils";

export { BrandMark } from "@/components/brand-logo";

const UserContext = createContext<{
  user: User;
  updateUser: (user: User) => void;
} | null>(null);

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error("useUser phải được dùng trong AppShell");
  return ctx;
}

type NavGroup = {
  label: string;
  items: { href: string; label: string; icon: LucideIcon }[];
};

function getRoleNavConfig(role: User["role"]): {
  homeHref: string;
  suffix: string;
  rootBreadcrumb: string;
  groups: NavGroup[];
} {
  if (role === "admin") {
    return {
      homeHref: "/dashboard",
      suffix: "CRM",
      rootBreadcrumb: "Quản trị",
      groups: [
        {
          label: "Tổng quan",
          items: [
            { href: "/dashboard", label: "Dashboard thống kê", icon: BarChart3 },
          ],
        },
        {
          label: "Quản trị người dùng",
          items: [
            { href: "/admin/users", label: "Quản lý tài khoản", icon: ShieldCheck },
            { href: "/admin/audit-logs", label: "Nhật ký quản trị", icon: ClipboardList },
          ],
        },
        {
          label: "Vận hành hệ thống & AI",
          items: [
            { href: "/admin/processing", label: "Hàng đợi xử lý PDF", icon: FileClock },
            { href: "/admin/ai-usage", label: "Giám sát sử dụng AI", icon: Activity },
          ],
        },
        {
          label: "Nội dung học thuật",
          items: [
            { href: "/courses", label: "Tất cả môn học", icon: BookOpen },
            { href: "/classrooms", label: "Tất cả lớp học", icon: Users },
          ],
        },
      ],
    };
  }

  if (role === "teacher") {
    return {
      homeHref: "/dashboard",
      suffix: "Giảng viên",
      rootBreadcrumb: "Giảng dạy",
      groups: [
        {
          label: "Tổng quan",
          items: [
            { href: "/dashboard", label: "Dashboard thống kê", icon: BarChart3 },
            { href: "/reports", label: "Báo cáo lớp học", icon: ChartNoAxesCombined },
          ],
        },
        {
          label: "Khóa học & giáo trình",
          items: [
            { href: "/courses", label: "Môn giảng dạy", icon: BookOpen },
            { href: "/classrooms", label: "Lớp học & mã mời", icon: Users },
          ],
        },
        {
          label: "Kiểm tra & đánh giá",
          items: [
            { href: "/quizzes", label: "Quiz & giao bài", icon: ClipboardList },
            { href: "/shared", label: "Mở mã chia sẻ", icon: Share2 },
          ],
        },
      ],
    };
  }

  return {
    homeHref: "/overview",
    suffix: "Học viên",
    rootBreadcrumb: "Học tập",
    groups: [
      {
        label: "Tổng quan",
        items: [
          { href: "/overview", label: "Tổng quan hôm nay", icon: LayoutDashboard },
          { href: "/dashboard", label: "Dashboard thống kê", icon: BarChart3 },
        ],
      },
      {
        label: "Học tập",
        items: [
          { href: "/courses", label: "Môn học & giáo trình", icon: BookOpen },
          { href: "/classrooms", label: "Lớp học & mã QR", icon: Users },
        ],
      },
      {
        label: "Ôn tập & thi",
        items: [
          { href: "/quizzes", label: "Quiz & luyện tập", icon: ClipboardList },
          { href: "/progress", label: "Điểm mạnh & yếu", icon: ChartNoAxesCombined },
          { href: "/study-plans", label: "Kế hoạch ôn thi", icon: CalendarDays },
          { href: "/shared", label: "Mở mã chia sẻ", icon: Share2 },
        ],
      },
    ],
  };
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [pendingLogout, setPendingLogout] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("studyflow-sidebar-collapsed") === "1";
  });
  const [readingRoomExpanded, setReadingRoomExpanded] = useState(false);

  function toggleSidebar() {
    if (pathname.startsWith("/documents/")) {
      setReadingRoomExpanded((prev) => !prev);
      return;
    }
    setSidebarCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem("studyflow-sidebar-collapsed", next ? "1" : "0");
      return next;
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    api<User>("/auth/me", { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) {
          setUser(data);
          setError("");
        }
      },
      (err) => {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          const code =
            window.location.pathname === "/classrooms"
              ? classroomCodeFromHash(window.location.hash)
              : null;
          router.replace(
            code ? `/login#join-code=${encodeURIComponent(code)}` : "/login",
          );
        } else {
          setError(errorMessage(err));
        }
      },
    );
    return () => controller.abort();
  }, [router, revision]);

  async function logout() {
    setPendingLogout(true);
    try {
      await api("/auth/logout", { method: "POST" }, false);
      toast.success("Đã đăng xuất.");
      router.replace("/login");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPendingLogout(false);
    }
  }

  if (!user) {
    return (
      <main className="grid min-h-dvh place-items-center bg-dot-paper p-6 text-foreground">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <div className="flex justify-center">
            <BrandMark />
          </div>
          <div className="mt-6">
            {error ? (
              <div className="space-y-4">
                <ErrorState
                  message={error}
                  retry={() => {
                    setError("");
                    setRevision((v) => v + 1);
                  }}
                />
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => router.replace("/login")}
                >
                  Quay lại đăng nhập
                </Button>
              </div>
            ) : (
              <LoadingState label="Đang mở không gian học tập..." />
            )}
          </div>
        </div>
      </main>
    );
  }

  const initials = user.full_name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const { homeHref, suffix, rootBreadcrumb, groups } = getRoleNavConfig(user.role);
  const isReadingRoom = pathname.startsWith("/documents/");
  const allItems = groups.flatMap((g) => g.items);

  const activeHref =
    allItems.find(
      (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
    )?.href ??
    (pathname.startsWith("/documents/")
      ? "/courses"
      : pathname.startsWith("/attempts/")
        ? "/quizzes"
        : undefined);

  const currentPageLabel =
    allItems.find((i) => i.href === activeHref)?.label ??
    (pathname === "/profile"
      ? "Hồ sơ & bảo mật"
      : pathname.startsWith("/documents/")
        ? "Phòng đọc PDF & AI"
        : pathname.startsWith("/attempts/")
          ? "Kết quả bài làm"
          : rootBreadcrumb);

  const renderSidebarNav = (collapsed: boolean) => (
    <nav
      aria-label="Điều hướng chính"
      className={cn(
        "flex-1 overflow-y-auto py-4",
        collapsed ? "space-y-3 px-2" : "space-y-6 px-3",
      )}
    >
      {groups.map((group) => (
        <div key={group.label}>
          {!collapsed && (
            <div className="mb-1.5 px-3 text-xs font-semibold text-ink-3">
              {group.label}
            </div>
          )}
          <div className="space-y-1">
            {group.items.map(({ href, label, icon: Icon }) => {
              const active = activeHref === href;
              return (
                <Link
                  key={href}
                  href={href}
                  title={collapsed ? label : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={cn(
                    "flex items-center rounded-lg text-sm font-medium transition-colors",
                    collapsed
                      ? "justify-center p-2.5"
                      : "gap-3 px-3 py-2.5",
                    active
                      ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                      : "text-ink-2 hover:bg-secondary hover:text-foreground",
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </Link>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  const renderSidebarFooter = (collapsed: boolean) => (
    <div className={cn("space-y-2 border-t border-border", collapsed ? "p-2" : "p-3")}>
      <Link
        href="/profile"
        title={collapsed ? `${user.full_name} (${user.email})` : undefined}
        onClick={() => setMenuOpen(false)}
        className={cn(
          "flex items-center rounded-lg border transition-colors",
          collapsed ? "justify-center p-1.5" : "gap-3 p-2.5",
          pathname === "/profile"
            ? "border-primary bg-accent/60"
            : "border-border bg-secondary/40 hover:border-foreground/40",
        )}
      >
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
          {initials || "U"}
        </span>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground">
              {user.full_name}
            </div>
            <div className="truncate text-xs text-ink-3">{user.email}</div>
          </div>
        )}
      </Link>
      <Button
        variant="ghost"
        size={collapsed ? "icon-sm" : "sm"}
        title="Đăng xuất"
        className={cn(
          "text-ink-2 hover:bg-destructive/10 hover:text-destructive",
          collapsed ? "mx-auto flex w-full" : "w-full justify-start",
        )}
        disabled={pendingLogout}
        onClick={logout}
      >
        <LogOut className="size-4" />
        {!collapsed && (pendingLogout ? "Đang đăng xuất..." : "Đăng xuất")}
      </Button>
    </div>
  );

  const effectiveCollapsed = isReadingRoom ? !readingRoomExpanded : sidebarCollapsed;

  return (
    <UserContext.Provider value={{ user, updateUser: setUser }}>
      <div
        className={cn(
          "grid bg-background text-foreground transition-[grid-template-columns] duration-200",
          isReadingRoom ? "h-dvh overflow-hidden" : "min-h-dvh",
          effectiveCollapsed
            ? "lg:grid-cols-[72px_minmax(0,1fr)]"
            : "lg:grid-cols-[264px_minmax(0,1fr)]",
        )}
      >
        {/* Desktop Left Sidebar (auto-collapsed to 72px icon rail on Reading Room) */}
        <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card lg:flex">
          <div
            className={cn(
              "flex h-[60px] shrink-0 items-center border-b border-border",
              effectiveCollapsed ? "justify-center px-2" : "px-5",
            )}
          >
            <Link href={homeHref} title="StudyFlow">
              {effectiveCollapsed ? (
                <BrandLogoIcon className="size-8" />
              ) : (
                <BrandMark suffix={suffix} />
              )}
            </Link>
          </div>
          {renderSidebarNav(effectiveCollapsed)}
          {renderSidebarFooter(effectiveCollapsed)}
        </aside>

        {/* Main Column */}
        <div
          className={cn(
            "flex min-w-0 flex-col",
            isReadingRoom && "min-h-0 flex-1 overflow-hidden",
          )}
        >
          <header className="sticky top-0 z-30 flex h-[60px] shrink-0 items-center justify-between gap-4 border-b border-border bg-card px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
                <SheetTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon-sm"
                      className="lg:hidden"
                      aria-label="Mở menu điều hướng"
                    />
                  }
                >
                  <Menu className="size-4" />
                </SheetTrigger>
                <SheetContent side="left" className="flex w-[280px] flex-col bg-card p-0">
                  <SheetHeader className="border-b border-border px-5 py-4 text-left">
                    <SheetTitle>
                      <BrandMark suffix={suffix} />
                    </SheetTitle>
                    <SheetDescription>
                      {user.full_name} · {roleLabel[user.role]}
                    </SheetDescription>
                  </SheetHeader>
                  {renderSidebarNav(false)}
                  {renderSidebarFooter(false)}
                </SheetContent>
              </Sheet>

              <Button
                variant="ghost"
                size="icon-sm"
                onClick={toggleSidebar}
                className="hidden text-ink-2 hover:text-foreground lg:inline-flex"
                title={effectiveCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
                aria-label={effectiveCollapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
              >
                {effectiveCollapsed ? (
                  <PanelLeftOpen className="size-4" />
                ) : (
                  <PanelLeftClose className="size-4" />
                )}
              </Button>

              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="hidden text-ink-3 sm:inline">{rootBreadcrumb}</span>
                <span className="hidden text-ink-3 sm:inline">/</span>
                <span className="truncate font-semibold text-foreground">
                  {currentPageLabel}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={toggleTheme}
                title={
                  theme === "dark"
                    ? "Chuyển sang giao diện sáng"
                    : "Chuyển sang giao diện tối"
                }
                aria-label={
                  theme === "dark"
                    ? "Chuyển sang giao diện sáng"
                    : "Chuyển sang giao diện tối"
                }
              >
                {theme === "dark" ? (
                  <Sun className="size-4" />
                ) : (
                  <Moon className="size-4" />
                )}
              </Button>

              <Link
                href="/profile"
                title="Hồ sơ cá nhân"
                className="inline-flex h-8 items-center gap-2 rounded-lg border border-border bg-secondary/40 px-2.5 text-sm font-medium text-foreground transition-colors hover:border-foreground/40 sm:px-3"
              >
                <UserRound className="size-3.5 text-ink-3" />
                <span className="hidden max-w-[140px] truncate sm:inline">
                  {user.full_name}
                </span>
              </Link>
            </div>
          </header>

          <main
            key={pathname}
            id="main-content"
            className={cn(
              "animate-page-enter flex-1 min-w-0",
              isReadingRoom
                ? "flex min-h-0 flex-col overflow-hidden"
                : "w-full p-5 sm:p-8",
            )}
          >
            {children}
          </main>

          {!isReadingRoom && user.role !== "admin" && <SiteFooter />}
        </div>
      </div>
    </UserContext.Provider>
  );
}
