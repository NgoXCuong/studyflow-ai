"use client";

import Link from "next/link";
import { BookOpen, BrainCircuit, CalendarCheck2, Moon, Sun } from "lucide-react";
import { BrandMark } from "@/components/app-shell";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { STUDY_PHOTOS } from "@/lib/photos";

export function AuthLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="grid min-h-dvh bg-dot-paper text-foreground lg:grid-cols-[1.08fr_0.92fr]">
      {/* Left Photography Column */}
      <div className="relative hidden overflow-hidden border-r border-border lg:block">
        <img
          src={theme === "dark" ? STUDY_PHOTOS.heroNight : STUDY_PHOTOS.authDesk}
          alt="Sinh viên học tập và ghi chú từ giáo trình"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-t from-black/85 via-black/35 to-black/20 p-10 text-white">
          <Link
            href="/"
            className="w-fit rounded-md bg-card/95 px-3.5 py-2 shadow-sm backdrop-blur-sm"
          >
            <BrandMark />
          </Link>

          <div className="space-y-5 animate-fade-up">
            <div className="max-w-lg space-y-2.5">
              <p className="font-editorial text-3xl font-semibold leading-snug">
                Mọi câu trả lời đều bắt nguồn từ trang giáo trình của bạn.
              </p>
              <p className="text-sm text-white/85">
                Không gian đọc PDF, hỏi đáp RAG có trích dẫn số trang, tạo Flashcard, Sơ đồ tư duy và tự động xếp lịch ôn thi.
              </p>
            </div>

            <div className="grid max-w-lg grid-cols-3 gap-3 pt-2">
              <div className="rounded-lg border border-white/20 bg-black/45 p-3 backdrop-blur-sm">
                <BookOpen className="size-4 text-[#FDE68A]" />
                <div className="mt-2 text-xs font-semibold">Đọc &amp; Trích dẫn</div>
                <div className="mt-0.5 text-[11px] text-white/75">Nhảy thẳng trang PDF</div>
              </div>
              <div className="rounded-lg border border-white/20 bg-black/45 p-3 backdrop-blur-sm">
                <BrainCircuit className="size-4 text-[#FDE68A]" />
                <div className="mt-2 text-xs font-semibold">Trợ lý AI</div>
                <div className="mt-0.5 text-[11px] text-white/75">Hỏi đáp, Quiz, Card</div>
              </div>
              <div className="rounded-lg border border-white/20 bg-black/45 p-3 backdrop-blur-sm">
                <CalendarCheck2 className="size-4 text-[#FDE68A]" />
                <div className="mt-2 text-xs font-semibold">Lộ trình ôn thi</div>
                <div className="mt-0.5 text-[11px] text-white/75">Theo chủ đề yếu</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Right Form Column with Contained Card */}
      <div className="flex flex-col justify-between p-5 sm:p-8">
        <div className="flex items-center justify-between">
          <Link href="/" className="lg:hidden">
            <BrandMark />
          </Link>
          <div className="ml-auto">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={toggleTheme}
              title={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
              aria-label={theme === "dark" ? "Giao diện sáng" : "Giao diện tối"}
            >
              {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
          </div>
        </div>

        <div className="mx-auto w-full max-w-[480px] py-6">
          <div className="animate-scale-in rounded-2xl border-[1.5px] border-border bg-card p-8 shadow-sm sm:p-10">
            <h1 className="font-editorial text-3xl font-semibold tracking-tight sm:text-[34px]">
              {title}
            </h1>
            <p className="mt-2 text-[15px] text-ink-2">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </div>
        </div>

        <div className="text-center text-xs text-ink-3">
          StudyFlow AI · Không gian học tập theo tài liệu PDF
        </div>
      </div>
    </div>
  );
}
