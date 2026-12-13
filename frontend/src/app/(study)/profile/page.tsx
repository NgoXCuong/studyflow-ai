"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CalendarDays,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/app-shell";
import { ErrorState } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, formatDate, jsonBody, roleLabel, type User } from "@/lib/api";
import { STUDY_PHOTOS } from "@/lib/photos";

export default function ProfilePage() {
  const router = useRouter();
  const { user, updateUser } = useUser();

  const [fullName, setFullName] = useState(user.full_name);
  const [nameError, setNameError] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwError, setPwError] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const [loggingOutAll, setLoggingOutAll] = useState(false);

  const initials = user.full_name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setNameError("");
    setSavingName(true);
    try {
      const updated = await api<User>("/users/me", {
        method: "PATCH",
        body: JSON.stringify({ full_name: fullName.trim() }),
      });
      updateUser(updated);
      toast.success("Đã lưu thay đổi hồ sơ.");
    } catch (err) {
      setNameError(errorMessage(err));
    } finally {
      setSavingName(false);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwError("");
    setSavingPw(true);
    try {
      await api(
        "/auth/change-password",
        jsonBody({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      );
      toast.success("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
      router.replace("/login");
    } catch (err) {
      setPwError(errorMessage(err));
    } finally {
      setSavingPw(false);
    }
  }

  async function logoutAll() {
    setLoggingOutAll(true);
    try {
      await api("/auth/logout-all", { method: "POST" }, false);
      toast.success("Đã đăng xuất tất cả phiên.");
      router.replace("/login");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoggingOutAll(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">Hồ sơ &amp; bảo mật</h1>
          <p className="mt-1 text-sm text-ink-2">
            Quản lý thông tin tài khoản, mật khẩu và các phiên đăng nhập của bạn.
          </p>
        </div>
        <Badge variant="secondary" className="px-3 py-1 text-xs">
          {roleLabel[user.role]}
        </Badge>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
        {/* Left Identity & Session Card */}
        <div className="space-y-5">
          <section className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="relative h-28 overflow-hidden">
              <img
                src={STUDY_PHOTOS.swissLibrary}
                alt="Không gian học tập"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            </div>
            <div className="px-6 pb-6">
              <div className="-mt-9 mb-3 flex items-end justify-between">
                <span className="grid size-16 place-items-center rounded-2xl border-4 border-card bg-primary text-xl font-bold text-primary-foreground shadow-sm">
                  {initials || "U"}
                </span>
                <Badge variant="outline" className="bg-accent/50 text-primary">
                  <ShieldCheck className="mr-1 size-3.5" />
                  Đang hoạt động
                </Badge>
              </div>

              <h2 className="font-editorial text-xl font-semibold text-foreground">
                {user.full_name}
              </h2>

              <div className="mt-4 space-y-2.5 border-t border-border pt-4 text-sm text-ink-2">
                <div className="flex items-center gap-2.5">
                  <Mail className="size-4 shrink-0 text-ink-3" />
                  <span className="truncate">{user.email}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <UserRound className="size-4 shrink-0 text-ink-3" />
                  <span>Vai trò: {roleLabel[user.role]}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CalendarDays className="size-4 shrink-0 text-ink-3" />
                  <span>Tham gia: {formatDate(user.created_at)}</span>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 font-semibold text-foreground">
              <LogOut className="size-4 text-destructive" />
              Phiên đăng nhập
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-2">
              Thu hồi toàn bộ phiên đăng nhập trên tất cả trình duyệt và thiết bị nếu bạn nghi ngờ có truy cập lạ.
            </p>
            <Button
              variant="destructive"
              size="sm"
              className="mt-4 w-full"
              onClick={logoutAll}
              disabled={loggingOutAll}
            >
              {loggingOutAll ? "Đang xử lý..." : "Đăng xuất tất cả phiên"}
            </Button>
          </section>
        </div>

        {/* Right Forms Grid */}
        <div className="grid gap-6 xl:grid-cols-2">
          {/* Thông tin cá nhân */}
          <section className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-lg bg-accent text-primary">
                <UserRound className="size-4" />
              </span>
              <div>
                <h2 className="font-editorial text-xl font-semibold">Thông tin cá nhân</h2>
                <p className="text-xs text-ink-3">Tên hiển thị trong lớp học và báo cáo</p>
              </div>
            </div>

            <form onSubmit={saveProfile} className="mt-5 space-y-4">
              {nameError && <ErrorState message={nameError} />}
              <div className="space-y-1.5">
                <Label htmlFor="profile_email">Email đăng nhập</Label>
                <Input id="profile_email" value={user.email} disabled />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="full_name">Họ và tên</Label>
                <Input
                  id="full_name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div className="pt-1">
                <Button type="submit" disabled={savingName}>
                  {savingName ? "Đang lưu..." : "Lưu thay đổi"}
                </Button>
              </div>
            </form>
          </section>

          {/* Đổi mật khẩu */}
          <section className="rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-lg bg-accent text-primary">
                <KeyRound className="size-4" />
              </span>
              <div>
                <h2 className="font-editorial text-xl font-semibold">Đổi mật khẩu</h2>
                <p className="text-xs text-ink-3">Tất cả phiên cũ sẽ tự đăng xuất sau khi đổi</p>
              </div>
            </div>

            <form onSubmit={changePassword} className="mt-5 space-y-4">
              {pwError && <ErrorState message={pwError} />}
              <div className="space-y-1.5">
                <Label htmlFor="current_password">Mật khẩu hiện tại</Label>
                <Input
                  id="current_password"
                  type="password"
                  required
                  placeholder="Nhập mật khẩu hiện tại"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="new_password">Mật khẩu mới</Label>
                <Input
                  id="new_password"
                  type="password"
                  required
                  minLength={8}
                  placeholder="Ít nhất 8 ký tự"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div className="pt-1">
                <Button type="submit" disabled={savingPw}>
                  {savingPw ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
                </Button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
