"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { BrandMark } from "@/components/brand-logo";
import { SiteFooter } from "@/components/site-footer";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { api, type User } from "@/lib/api";

export function SharedShell({
  children,
  headerRight,
}: {
  children: React.ReactNode;
  headerRight?: React.ReactNode;
}) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [authState, setAuthState] = useState<"checking" | "user" | "guest">("checking");

  useEffect(() => {
    const controller = new AbortController();
    api<User>("/auth/me", { signal: controller.signal }, false)
      .then(() => {
        if (!controller.signal.aborted) setAuthState("user");
      })
      .catch(() => {
        if (!controller.signal.aborted) setAuthState("guest");
      });
    return () => controller.abort();
  }, []);

  if (authState === "user") {
    return (
      <AppShell>
        <div className="mx-auto max-w-[1180px] space-y-6">{children}</div>
      </AppShell>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[60px] max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => router.back()}
              title="Quay lại"
              aria-label="Quay lại"
            >
              <ArrowLeft className="size-4" />
            </Button>
            <Link href="/">
              <BrandMark />
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {headerRight}
            <Button
              variant="outline"
              size="icon-sm"
              onClick={toggleTheme}
              aria-label="Đổi giao diện sáng tối"
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
            {authState === "guest" && (
              <Link href="/login">
                <Button variant="outline" size="sm">
                  Đăng nhập
                </Button>
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1180px] flex-1 space-y-6 px-4 py-8 sm:px-8">
        {children}
      </main>

      <SiteFooter />
    </div>
  );
}
