"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Minus,
  Plus,
} from "lucide-react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Button } from "@/components/ui/button";
import type { PDFSelection } from "@/lib/study-materials";
import "pdfjs-dist/web/pdf_viewer.css";

function PdfPageItem({
  pdf,
  pageNumber,
  zoom,
  targetWidth,
  isVisible,
  registerRef,
  onSelectPage,
}: {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  zoom: number;
  targetWidth: number;
  isVisible: boolean;
  registerRef: (pageNum: number, el: HTMLDivElement | null) => void;
  onSelectPage: (pageNum: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const [renderedSize, setRenderedSize] = useState<{ w: number; h: number }>({
    w: Math.max(320, targetWidth * zoom),
    h: Math.round(Math.max(320, targetWidth * zoom) * 1.414),
  });

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | undefined;

    async function renderPage() {
      const canvas = canvasRef.current;
      const textLayer = textLayerRef.current;
      if (!canvas || !textLayer) return;

      const pdfPage = await pdf.getPage(pageNumber);
      if (cancelled) return;

      const unscaled = pdfPage.getViewport({ scale: 1 });
      const scale = (targetWidth / unscaled.width) * zoom;
      const viewport = pdfPage.getViewport({ scale });

      setRenderedSize({
        w: Math.floor(viewport.width),
        h: Math.floor(viewport.height),
      });

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      renderTask = pdfPage.render({ canvas, canvasContext: ctx, viewport });
      try {
        await renderTask.promise;
      } catch {
        return;
      }
      if (cancelled) return;

      textLayer.innerHTML = "";
      textLayer.style.width = `${viewport.width}px`;
      textLayer.style.height = `${viewport.height}px`;
      textLayer.style.setProperty("--scale-factor", String(scale));

      const pdfjs = await import("pdfjs-dist");
      if (cancelled) return;
      const textContent = await pdfPage.getTextContent();
      if (cancelled) return;

      const layer = new pdfjs.TextLayer({
        textContentSource: textContent,
        container: textLayer,
        viewport,
      });
      await layer.render();
    }

    void renderPage();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdf, pageNumber, zoom, targetWidth, isVisible]);

  return (
    <div
      ref={(el) => registerRef(pageNumber, el)}
      data-page-number={pageNumber}
      onMouseUp={() => onSelectPage(pageNumber)}
      className="mx-auto flex flex-col items-center gap-1.5"
    >
      <div
        className="relative overflow-hidden rounded border border-border bg-white shadow-sm"
        style={{
          minWidth: `${renderedSize.w}px`,
          minHeight: `${renderedSize.h}px`,
        }}
      >
        {isVisible ? (
          <>
            <canvas ref={canvasRef} className="block" />
            <div ref={textLayerRef} className="textLayer absolute inset-0" />
          </>
        ) : (
          <div className="grid h-full min-h-[480px] w-full place-items-center text-xs text-ink-3">
            Trang {pageNumber}
          </div>
        )}
      </div>
      <span className="text-[11px] font-medium text-ink-3 tabular-nums">
        Trang {pageNumber}
      </span>
    </div>
  );
}

export function PdfReader({
  url,
  title,
  page,
  onPageChange,
  onSelection,
}: {
  url: string;
  title: string;
  page: number;
  onPageChange: (p: number) => void;
  onSelection: (sel: PDFSelection | null) => void;
}) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [zoom, setZoom] = useState(1);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [visiblePages, setVisiblePages] = useState<Set<number>>(
    () => new Set([1, 2, 3]),
  );
  const [containerWidth, setContainerWidth] = useState(680);

  const containerRef = useRef<HTMLDivElement>(null);
  const pageElsRef = useRef<Map<number, HTMLDivElement>>(new Map());
  const programmaticScrollRef = useRef(false);
  const lastReportedPageRef = useRef(page);

  const registerPageRef = useCallback(
    (pageNum: number, el: HTMLDivElement | null) => {
      if (el) {
        pageElsRef.current.set(pageNum, el);
      } else {
        pageElsRef.current.delete(pageNum);
      }
    },
    [],
  );

  // Load PDF document
  useEffect(() => {
    let cancelled = false;
    let loadingTask:
      | ReturnType<typeof import("pdfjs-dist")["getDocument"]>
      | undefined;

    async function loadDoc() {
      setLoading(true);
      setError("");
      try {
        const pdfjs = await import("pdfjs-dist");
        if (cancelled) return;
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        loadingTask = pdfjs.getDocument({ url });
        const doc = await loadingTask.promise;
        if (!cancelled) {
          setPdf(doc);
          setVisiblePages(new Set([1, 2, 3, page].filter((n) => n >= 1 && n <= doc.numPages)));
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError(
            "Không thể hiển thị trực tiếp PDF. Bạn có thể mở file gốc ở tab mới.",
          );
          setLoading(false);
        }
      }
    }
    void loadDoc();
    return () => {
      cancelled = true;
      void loadingTask?.destroy();
    };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track container width smoothly when user resizes the splitter
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const w = Math.max(300, Math.min(760, el.clientWidth - 48));
      setContainerWidth(w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Lazy-render pages near viewport via IntersectionObserver
  useEffect(() => {
    const root = containerRef.current;
    if (!pdf || !root) return;

    const io = new IntersectionObserver(
      (entries) => {
        setVisiblePages((prev) => {
          let changed = false;
          const next = new Set(prev);
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const p = Number(
                (entry.target as HTMLElement).dataset.pageNumber,
              );
              if (p && !next.has(p)) {
                next.add(p);
                changed = true;
              }
            }
          }
          return changed ? next : prev;
        });
      },
      { root, rootMargin: "600px 0px", threshold: 0.01 },
    );

    pageElsRef.current.forEach((node) => io.observe(node));
    return () => io.disconnect();
  }, [pdf]);

  // Update active page number as user scrolls
  function handleScroll() {
    if (programmaticScrollRef.current || !containerRef.current || !pdf) return;
    const root = containerRef.current;
    const rootTop = root.getBoundingClientRect().top;
    const midY = rootTop + root.clientHeight * 0.35;

    let closestPage = lastReportedPageRef.current;
    let minDist = Infinity;

    pageElsRef.current.forEach((el, num) => {
      const rect = el.getBoundingClientRect();
      const dist = Math.abs(rect.top - midY);
      if (rect.top <= midY && rect.bottom >= midY) {
        closestPage = num;
        minDist = 0;
      } else if (dist < minDist) {
        minDist = dist;
        closestPage = num;
      }
    });

    if (closestPage !== lastReportedPageRef.current) {
      lastReportedPageRef.current = closestPage;
      onPageChange(closestPage);
    }
  }

  // Scroll smoothly when parent changes `page` (e.g. clicking a citation or Prev/Next)
  useEffect(() => {
    if (!pdf) return;
    const safePage = Math.max(1, Math.min(page, pdf.numPages));
    if (safePage === lastReportedPageRef.current) return;
    lastReportedPageRef.current = safePage;

    const target = pageElsRef.current.get(safePage);
    if (!target) return;

    const container = containerRef.current;
    if (!container) return;

    setVisiblePages((prev) => {
      if (prev.has(safePage)) return prev;
      const next = new Set(prev);
      next.add(safePage);
      return next;
    });

    programmaticScrollRef.current = true;
    const targetTop =
      target.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      20;
    container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
    const timer = window.setTimeout(() => {
      programmaticScrollRef.current = false;
    }, 450);
    return () => window.clearTimeout(timer);
  }, [page, pdf]);

  function jumpToPage(nextPage: number) {
    if (!pdf) return;
    const safe = Math.max(1, Math.min(nextPage, pdf.numPages));
    lastReportedPageRef.current = -1; // force scroll effect
    onPageChange(safe);
  }

  function handleSelectPage(pageNum: number) {
    const sel = window.getSelection()?.toString().trim() ?? "";
    if (sel.length >= 10 && sel.length <= 2000) {
      onSelection({ page_number: pageNum, text: sel });
    }
  }

  const pageNumbers = pdf
    ? Array.from({ length: pdf.numPages }, (_, i) => i + 1)
    : [];

  return (
    <div className="flex h-full min-h-0 flex-col bg-dot-paper">
      {/* Toolbar */}
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-card px-4 text-xs">
        <span className="truncate font-semibold">{title}</span>

        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            size="icon-xs"
            variant="outline"
            disabled={page <= 1}
            onClick={() => jumpToPage(page - 1)}
            aria-label="Trang trước"
          >
            <ChevronLeft className="size-3.5" />
          </Button>
          <span className="min-w-[68px] text-center font-medium tabular-nums">
            {page} / {pdf?.numPages ?? "—"}
          </span>
          <Button
            size="icon-xs"
            variant="outline"
            disabled={!pdf || page >= pdf.numPages}
            onClick={() => jumpToPage(page + 1)}
            aria-label="Trang sau"
          >
            <ChevronRight className="size-3.5" />
          </Button>

          <span className="mx-1 h-4 w-px bg-border" />

          <Button
            size="icon-xs"
            variant="outline"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
            aria-label="Thu nhỏ"
          >
            <Minus className="size-3.5" />
          </Button>
          <span className="w-10 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <Button
            size="icon-xs"
            variant="outline"
            onClick={() => setZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
            aria-label="Phóng to"
          >
            <Plus className="size-3.5" />
          </Button>

          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 inline-flex h-6 items-center gap-1 rounded border border-border bg-card px-2 hover:border-foreground/40"
            title="Mở PDF ở tab mới"
          >
            <ExternalLink className="size-3" />
          </a>
          <a
            href={url}
            download={`${title}.pdf`}
            className="inline-flex h-6 items-center gap-1 rounded border border-border bg-card px-2 hover:border-foreground/40"
            title="Tải xuống PDF"
          >
            <Download className="size-3" />
          </a>
        </div>
      </div>

      {/* Continuous Scrollable PDF Stage */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="relative min-h-0 flex-1 overflow-y-auto overflow-x-auto p-6"
      >
        {loading ? (
          <LoadingState label="Đang hiển thị trang giáo trình..." />
        ) : error ? (
          <div className="mx-auto max-w-lg">
            <ErrorState message={error} />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 pb-8">
            {pageNumbers.map((num) => (
              <PdfPageItem
                key={num}
                pdf={pdf!}
                pageNumber={num}
                zoom={zoom}
                targetWidth={containerWidth}
                isVisible={visiblePages.has(num)}
                registerRef={registerPageRef}
                onSelectPage={handleSelectPage}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
