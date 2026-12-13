"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth-layout";
import { ErrorState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, jsonBody, type User } from "@/lib/api";
import { classroomCodeFromHash } from "@/lib/classroom-invites";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      const data = await api<User | { user: User }>(
        "/auth/login",
        jsonBody({ email: email.trim(), password }),
        false,
      );
      const loggedInUser = "user" in data && data.user ? data.user : (data as User);
      toast.success("Đăng nhập thành công.");
      const joinCode = classroomCodeFromHash(window.location.hash);
      if (joinCode) {
        router.replace(`/classrooms#join-code=${encodeURIComponent(joinCode)}`);
        return;
      }
      const role = loggedInUser.role;
      router.replace(
        role === "student"
          ? "/overview"
          : role === "admin"
            ? "/admin/users"
            : "/courses",
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Đăng nhập"
      subtitle="Mở lại tủ giáo trình, lịch ôn tập và các lượt luyện tập của bạn."
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error && <ErrorState message={error} />}

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            required
            autoComplete="email"
            placeholder="sinhvien@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Mật khẩu</Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-primary hover:underline"
            >
              Quên mật khẩu?
            </Link>
          </div>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              required
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              className="pr-10"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-3 hover:text-foreground"
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
        </div>

        <Button type="submit" className="w-full" size="lg" disabled={pending}>
          {pending ? "Đang đăng nhập..." : "Đăng nhập"}
        </Button>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-ink-2">
          <span>
            Chưa có tài khoản?{" "}
            <Link href="/register" className="font-semibold text-primary hover:underline">
              Đăng ký ngay
            </Link>
          </span>
          <Link href="/resend-verification" className="hover:underline">
            Gửi lại email xác minh
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
