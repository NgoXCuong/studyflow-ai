"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { AuthLayout } from "@/components/auth-layout";
import { ErrorState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api, errorMessage, jsonBody } from "@/lib/api";

export default function ResetPasswordPage() {
  const [token, setToken] = useState(() => {
    if (typeof window === "undefined") return "";
    const match = window.location.hash.match(/token=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  });
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      await api(
        "/auth/reset-password",
        jsonBody({ token: token.trim(), new_password: password }),
        false,
      );
      setDone(true);
      toast.success("Đã đặt lại mật khẩu thành công.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Đặt lại mật khẩu"
      subtitle="Nhập mã đặt lại từ email và mật khẩu mới cho tài khoản của bạn."
    >
      {done ? (
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-ink-2">
            Mật khẩu đã được cập nhật. Bạn có thể đăng nhập bằng mật khẩu mới.
          </p>
          <Link href="/login">
            <Button>Đăng nhập</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <ErrorState message={error} />}
          <div className="space-y-1.5">
            <Label htmlFor="token">Mã đặt lại</Label>
            <Input
              id="token"
              required
              placeholder="Dán mã từ email"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Mật khẩu mới</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={8}
              placeholder="Tối thiểu 8 ký tự"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={pending}>
            {pending ? "Đang cập nhật..." : "Lưu mật khẩu mới"}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
