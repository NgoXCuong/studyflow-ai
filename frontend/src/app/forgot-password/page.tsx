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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      await api("/auth/forgot-password", jsonBody({ email: email.trim() }), false);
      setDone(true);
      toast.success("Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Quên mật khẩu"
      subtitle="Nhập email tài khoản để nhận hướng dẫn đặt lại mật khẩu mới."
    >
      {done ? (
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-ink-2">
            Kiểm tra hộp thư của <strong>{email}</strong> và mở liên kết đặt lại mật khẩu.
          </p>
          <div className="flex gap-2">
            <Link href="/reset-password">
              <Button>Nhập mã đặt lại</Button>
            </Link>
            <Link href="/login">
              <Button variant="outline">Đăng nhập</Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <ErrorState message={error} />}
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              placeholder="sinhvien@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={pending}>
            {pending ? "Đang gửi yêu cầu..." : "Gửi liên kết đặt lại"}
          </Button>
          <p className="pt-2 text-center text-xs text-ink-2">
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Quay lại đăng nhập
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
