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

export default function RegisterPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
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
        "/auth/register",
        jsonBody({
          full_name: fullName.trim(),
          email: email.trim(),
          password,
        }),
        false,
      );
      setDone(true);
      toast.success("Đã tạo tài khoản. Kiểm tra hộp thư để xác minh email.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Tạo tài khoản mới"
      subtitle="Tài khoản mới mặc định có vai trò Sinh viên. Xác minh email trước khi đăng nhập."
    >
      {done ? (
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <h2 className="font-editorial text-xl font-semibold">
            Kiểm tra hộp thư của bạn
          </h2>
          <p className="text-sm text-ink-2">
            Liên kết xác minh đã được gửi tới <strong>{email}</strong>. Mở email và bấm xác nhận để kích hoạt tài khoản.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link href="/login">
              <Button>Đến trang đăng nhập</Button>
            </Link>
            <Link href="/verify-email">
              <Button variant="outline">Nhập mã xác minh</Button>
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <ErrorState message={error} />}

          <div className="space-y-1.5">
            <Label htmlFor="fullName">Họ và tên</Label>
            <Input
              id="fullName"
              required
              placeholder="Nguyễn Văn Minh"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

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

          <div className="space-y-1.5">
            <Label htmlFor="password">Mật khẩu</Label>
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
            {pending ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
          </Button>

          <p className="pt-2 text-center text-xs text-ink-2">
            Đã có tài khoản?{" "}
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Đăng nhập
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
