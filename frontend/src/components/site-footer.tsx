import Link from "next/link";
import { BrandLogoIcon } from "@/components/brand-logo";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-card">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-6 gap-y-2.5 px-4 py-4 text-xs text-ink-3 sm:px-8">
        <div className="flex items-center gap-2">
          <BrandLogoIcon className="size-5" />
          <span className="font-semibold text-foreground">StudyFlow AI</span>
          <span aria-hidden="true">·</span>
          <span>© 2026 Đồ án tốt nghiệp</span>
        </div>

        <nav aria-label="Liên kết chân trang" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-ink-2">
          <Link href="/courses" className="hover:text-primary">
            Môn học
          </Link>
          <Link href="/classrooms" className="hover:text-primary">
            Lớp học
          </Link>
          <Link href="/quizzes" className="hover:text-primary">
            Quiz
          </Link>
          <Link href="/study-plans" className="hover:text-primary">
            Kế hoạch ôn
          </Link>
          <Link href="/profile" className="hover:text-primary">
            Hồ sơ
          </Link>
        </nav>
      </div>
    </footer>
  );
}
