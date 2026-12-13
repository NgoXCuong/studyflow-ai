"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { AppSelect } from "@/components/app-select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export type DataTableColumn<T> = {
  id: string;
  header: string;
  cell: (row: T) => React.ReactNode;
  sortValue?: (row: T) => string | number;
  exportValue?: (row: T) => string | number;
  align?: "left" | "right";
  defaultHidden?: boolean;
};

export function DataTable<T>({
  data,
  columns,
  rowKey,
  searchPlaceholder = "Tìm kiếm...",
  searchText,
  selectable = true,
  toolbarExtra,
  bulkActions,
  exportFileName,
  emptyMessage = "Không có dữ liệu phù hợp.",
}: {
  data: T[];
  columns: DataTableColumn<T>[];
  rowKey: (row: T) => string;
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  selectable?: boolean;
  toolbarExtra?: React.ReactNode;
  bulkActions?: (selectedRows: T[], clearSelection: () => void) => React.ReactNode;
  exportFileName?: string;
  emptyMessage?: string;
}) {
  const [query, setQuery] = useState("");
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [pageSize, setPageSize] = useState(10);
  const [pageIndex, setPageIndex] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(
    () => new Set(columns.filter((c) => c.defaultHidden).map((c) => c.id)),
  );

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols.has(c.id)),
    [columns, hiddenCols],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !searchText) return data;
    return data.filter((row) => searchText(row).toLowerCase().includes(q));
  }, [data, query, searchText]);

  const sorted = useMemo(() => {
    if (!sortCol) return filtered;
    const col = columns.find((c) => c.id === sortCol);
    if (!col?.sortValue) return filtered;
    const getVal = col.sortValue;
    return [...filtered].sort((a, b) => {
      const av = getVal(a);
      const bv = getVal(b);
      if (av === bv) return 0;
      const cmp =
        typeof av === "number" && typeof bv === "number"
          ? av - bv
          : String(av).localeCompare(String(bv), "vi");
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [filtered, sortCol, sortDir, columns]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePageIndex = Math.min(pageIndex, pageCount - 1);
  const pageRows = sorted.slice(
    safePageIndex * pageSize,
    safePageIndex * pageSize + pageSize,
  );

  const pageKeys = pageRows.map(rowKey);
  const allPageSelected =
    pageKeys.length > 0 && pageKeys.every((k) => selected.has(k));

  const selectedRows = useMemo(
    () => data.filter((row) => selected.has(rowKey(row))),
    [data, selected, rowKey],
  );

  function clearSelection() {
    setSelected(new Set());
  }

  function exportSelectedCsv() {
    const rowsToExport = selectedRows.length > 0 ? selectedRows : sorted;
    const exportCols = visibleColumns.filter((c) => c.exportValue || c.sortValue);
    if (exportCols.length === 0 || rowsToExport.length === 0) return;
    const escape = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = exportCols.map((c) => escape(c.header)).join(",");
    const lines = rowsToExport.map((row) =>
      exportCols
        .map((c) => escape(c.exportValue ? c.exportValue(row) : c.sortValue?.(row)))
        .join(","),
    );
    const csv = "\uFEFF" + [header, ...lines].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportFileName || "du-lieu"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleSort(id: string) {
    if (sortCol !== id) {
      setSortCol(id);
      setSortDir("asc");
    } else if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortCol(null);
    }
  }

  function toggleAllPage(checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const k of pageKeys) {
        if (checked) next.add(k);
        else next.delete(k);
      }
      return next;
    });
  }

  function toggleOne(key: string, checked: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  function toggleColumn(id: string) {
    setHiddenCols((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (visibleColumns.length > 1) next.add(id);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          {searchText && (
            <div className="relative w-full max-w-xs">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
              <Input
                placeholder={searchPlaceholder}
                className="h-10 pl-9 text-sm"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPageIndex(0);
                }}
              />
            </div>
          )}
          {toolbarExtra}
        </div>

        {/* Columns Visibility Popover */}
        <div className="relative">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setColMenuOpen((v) => !v)}
          >
            <SlidersHorizontal className="size-3.5" />
            Hiển thị cột
          </Button>
          {colMenuOpen && (
            <div className="absolute right-0 z-30 mt-2 w-52 rounded-lg border border-border bg-card p-2 shadow-lg">
              <div className="px-2 py-1.5 text-xs font-semibold text-ink-3">
                Chọn cột hiển thị
              </div>
              <div className="space-y-1">
                {columns.map((col) => {
                  const isVisible = !hiddenCols.has(col.id);
                  return (
                    <label
                      key={col.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded px-2 py-1.5 text-sm hover:bg-secondary"
                    >
                      <Checkbox
                        checked={isVisible}
                        onCheckedChange={() => toggleColumn(col.id)}
                      />
                      <span className="truncate">{col.header}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bulk Action Bar when rows are selected */}
      {selectable && selectedRows.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-accent px-4 py-2.5 text-sm">
          <div className="flex items-center gap-2 font-medium text-accent-foreground">
            <span>Đã chọn {selectedRows.length} mục</span>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs hover:bg-black/10"
            >
              <X className="size-3.5" />
              Bỏ chọn
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions?.(selectedRows, clearSelection)}
            <Button size="xs" variant="outline" onClick={exportSelectedCsv}>
              <Download className="size-3.5" />
              Xuất CSV ({selectedRows.length})
            </Button>
          </div>
        </div>
      )}

      {/* Table Container */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        <Table>
          <TableHeader className="bg-secondary/60">
            <TableRow className="hover:bg-transparent">
              {selectable && (
                <TableHead className="w-11 pl-4">
                  <Checkbox
                    aria-label="Chọn tất cả dòng trên trang"
                    checked={allPageSelected}
                    onCheckedChange={(v) => toggleAllPage(Boolean(v))}
                  />
                </TableHead>
              )}
              {visibleColumns.map((col) => (
                <TableHead
                  key={col.id}
                  className={cn(
                    "py-3 text-xs font-semibold text-ink-2",
                    col.align === "right" && "text-right",
                  )}
                >
                  {col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.id)}
                      className={cn(
                        "inline-flex items-center gap-1.5 hover:text-foreground",
                        col.align === "right" && "ml-auto",
                      )}
                    >
                      <span>{col.header}</span>
                      {sortCol === col.id ? (
                        sortDir === "asc" ? (
                          <ArrowUp className="size-3.5 text-primary" />
                        ) : (
                          <ArrowDown className="size-3.5 text-primary" />
                        )
                      ) : (
                        <ArrowUpDown className="size-3.5 opacity-50" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          <TableBody>
            {pageRows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={visibleColumns.length + (selectable ? 1 : 0)}
                  className="h-28 text-center text-sm text-ink-3"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              pageRows.map((row) => {
                const key = rowKey(row);
                const isSelected = selected.has(key);
                return (
                  <TableRow
                    key={key}
                    data-state={isSelected ? "selected" : undefined}
                  >
                    {selectable && (
                      <TableCell className="w-11 pl-4">
                        <Checkbox
                          aria-label="Chọn dòng"
                          checked={isSelected}
                          onCheckedChange={(v) => toggleOne(key, Boolean(v))}
                        />
                      </TableCell>
                    )}
                    {visibleColumns.map((col) => (
                      <TableCell
                        key={col.id}
                        className={cn(
                          "py-3.5",
                          col.align === "right" && "text-right",
                        )}
                      >
                        {col.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-wrap items-center justify-between gap-4 text-sm text-ink-2">
        <div>
          {selectable
            ? `Đã chọn ${selected.size} / ${sorted.length} dòng.`
            : `Tổng cộng ${sorted.length} bản ghi.`}
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="flex items-center gap-2">
            <span className="text-xs text-ink-3">Số dòng / trang</span>
            <AppSelect
              ariaLabel="Số dòng mỗi trang"
              size="sm"
              className="min-w-[84px]"
              value={String(pageSize)}
              onValueChange={(val) => {
                setPageSize(Number(val));
                setPageIndex(0);
              }}
              options={[
                { value: "10", label: "10" },
                { value: "20", label: "20" },
                { value: "50", label: "50" },
              ]}
            />
          </div>

          <div className="text-xs font-medium tabular-nums">
            Trang {safePageIndex + 1} / {pageCount}
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon-sm"
              disabled={safePageIndex === 0}
              onClick={() => setPageIndex(0)}
              aria-label="Trang đầu"
            >
              <ChevronsLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={safePageIndex === 0}
              onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              aria-label="Trang trước"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={safePageIndex >= pageCount - 1}
              onClick={() => setPageIndex((p) => Math.min(pageCount - 1, p + 1))}
              aria-label="Trang sau"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              variant="outline"
              size="icon-sm"
              disabled={safePageIndex >= pageCount - 1}
              onClick={() => setPageIndex(pageCount - 1)}
              aria-label="Trang cuối"
            >
              <ChevronsRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
