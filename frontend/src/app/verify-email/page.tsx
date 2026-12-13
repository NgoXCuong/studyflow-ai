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

export default function VerifyEmailPage() {
  const [token, setToken] = useState(() => {
    if (typeof window === "undefined") return "";
    const match = window.location.hash.match(/token=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  });
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      await api("/auth/verify-email", jsonBody({ token: token.trim() }), false);
      setDone(true);
      toast.success("Email đã được xác minh.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <AuthLayout
      title="Xác minh email"
      subtitle="Xác nhận mã từ liên kết trong email để kích hoạt tài khoản."
    >
      {done ? (
        <div className="space-y-4 rounded-xl border border-border bg-card p-5">
          <p className="text-sm text-ink-2">
            Tài khoản của bạn đã sẵn sàng sử dụng.
          </p>
          <Link href="/login">
            <Button>Đăng nhập ngay</Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          {error && <ErrorState message={error} />}
          <div className="space-y-1.5">
            <Label htmlFor="token">Mã xác minh</Label>
            <Input
              id="token"
              required
              placeholder="Dán mã xác minh từ email"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>
          <Button type="submit" className="w-full" size="lg" disabled={pending}>
            {pending ? "Đang xác minh..." : "Xác minh email"}
          </Button>
          <div className="flex justify-between pt-2 text-xs text-ink-2">
            <Link href="/resend-verification" className="hover:underline">
              Gửi lại mã
            </Link>
            <Link href="/login" className="font-semibold text-primary hover:underline">
              Quay lại đăng nhập
            </Link>
          </div>
        </form>
      )}
    </AuthLayout>
  );
}
