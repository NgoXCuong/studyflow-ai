"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Clipboard,
  ClipboardList,
  Clock,
  Layers,
  Share2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { SharedShell } from "@/components/shared-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { STUDY_PHOTOS } from "@/lib/photos";

const RECENT_KEY = "studyflow-recent-share-codes";

export default function SharedEntryPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [recentCodes, setRecentCodes] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setRecentCodes(parsed.slice(0, 6));
      }
    } catch {
      // ignore
    }
  }, []);

  function openCode(rawCode: string) {
    const cleaned = rawCode.trim().toUpperCase();
    if (!cleaned) return;
    const next = [cleaned, ...recentCodes.filter((c) => c !== cleaned)].slice(0, 6);
    setRecentCodes(next);
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    router.push(`/shared/${encodeURIComponent(cleaned)}`);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    openCode(code);
  }

  async function pasteFromClipboard() {
    try {
      const text = (await navigator.clipboard.readText()).trim().toUpperCase();
      if (text) {
        setCode(text);
        toast.success("Đã dán mã từ bộ nhớ tạm.");
      } else {
        toast.warning("Bộ nhớ tạm đang trống.");
      }
    } catch {
      toast.info("Trình duyệt không cho đọc clipboard tự động — bạn nhấn Ctrl+V vào ô nhập nhé.");
    }
  }

  return (
    <SharedShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-3xl font-semibold">
              Mở học liệu bằng mã chia sẻ
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              Dán mã <span className="font-mono text-foreground">SF-XXXXXX</span> do bạn học hoặc giảng viên gửi để xem và ôn tập ngay lập tức.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="size-4" />
            Quay lại
          </Button>
        </div>

        <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Interactive Code Entry Card with Cover */}
          <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
            <div className="relative h-44 overflow-hidden">
              <img
                src={STUDY_PHOTOS.notebookDesk}
                alt="Chia sẻ học liệu ôn tập"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/80 via-black/35 to-transparent p-6 text-white">
                <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-[#FDE68A] backdrop-blur-xs">
                  <Share2 className="size-3.5" />
                  Truy cập tức thì · Không cần file PDF gốc
                </span>
                <h2 className="font-editorial mt-2 text-2xl font-semibold">
                  Nhập mã chia sẻ để bắt đầu ôn tập
                </h2>
              </div>
            </div>

            <div className="space-y-5 p-6">
              <form onSubmit={handleSubmit} className="space-y-3">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Input
                      required
                      autoFocus
                      placeholder="VD: SF-3EV56P"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                      className="h-12 pr-24 font-mono text-base uppercase tracking-wider"
                    />
                    <button
                      type="button"
                      onClick={() => void pasteFromClipboard()}
                      className="absolute right-2 top-1/2 inline-flex -translate-y-1/2 items-center gap-1 rounded-md border border-border bg-secondary px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:text-foreground"
                    >
                      <Clipboard className="size-3.5" />
                      Dán mã
                    </button>
                  </div>
                  <Button type="submit" size="lg" className="h-12 shrink-0 px-6">
                    Mở học liệu
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
                <p className="text-xs text-ink-3">
                  Hỗ trợ tự động nhận diện loại học liệu: Flashcard 3D, Sơ đồ tư duy tương tác hoặc Bộ Quiz tự chấm.
                </p>
              </form>

              {recentCodes.length > 0 && (
                <div className="space-y-2 border-t border-border pt-4">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-ink-2">
                    <Clock className="size-3.5 text-ink-3" />
                    Mã bạn vừa mở gần đây
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentCodes.map((c) => (
                      <Link
                        key={c}
                        href={`/shared/${encodeURIComponent(c)}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-3 py-1.5 font-mono text-xs font-semibold text-foreground transition-colors hover:border-primary hover:text-primary"
                      >
                        {c}
                        <ArrowRight className="size-3" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right: What's Inside & Quick Guide */}
          <div className="space-y-5">
            <section className="rounded-2xl border border-border bg-card p-6">
              <h3 className="font-editorial text-xl font-semibold">
                Bạn có thể mở những gì bằng mã?
              </h3>
              <div className="mt-4 space-y-3">
                <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/35 p-3.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                    <Layers className="size-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Bộ Flashcard lật 3D
                    </div>
                    <p className="mt-0.5 text-xs text-ink-2">
                      Lật từng thẻ câu hỏi – đáp án kèm số trang tài liệu tham chiếu.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/35 p-3.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                    <BookOpen className="size-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Sơ đồ tư duy tương tác
                    </div>
                    <p className="mt-0.5 text-xs text-ink-2">
                      Kéo thả tự do các nhánh, đóng/mở cây con và đọc ghi chú chi tiết.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/35 p-3.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-primary">
                    <ClipboardList className="size-4" />
                  </span>
                  <div>
                    <div className="text-sm font-semibold text-foreground">
                      Bộ Quiz trắc nghiệm tự chấm
                    </div>
                    <p className="mt-0.5 text-xs text-ink-2">
                      Làm bài trực tiếp, chấm điểm ngay và xem giải thích cho từng câu hỏi.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-accent/35 p-5 text-xs leading-relaxed text-ink-2">
              <div className="flex items-center gap-1.5 font-semibold text-primary">
                <Sparkles className="size-3.5" />
                Mẹo hay cho nhóm học
              </div>
              <p className="mt-1.5">
                Nếu bạn đã có sẵn tài liệu PDF trong <strong>Môn học</strong>, hãy mở Phòng đọc PDF và bấm nút <strong>Nhập mã</strong> ngay trong tab Flashcard / Sơ đồ / Quiz để lưu bản sao về tài khoản và chỉnh sửa tiếp.
              </p>
            </section>
          </div>
        </div>
      </div>
    </SharedShell>
  );
}
