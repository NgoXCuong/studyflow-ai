"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock, LoaderCircle, RefreshCw } from "lucide-react";
import { AppSelect } from "@/components/app-select";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage, formatDate } from "@/lib/api";
import {
  processingStatusLabel,
  type ProcessingItem,
  type ProcessingOverview,
} from "@/lib/operations";

export default function AdminProcessingPage() {
  const [data, setData] = useState<ProcessingOverview | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api<ProcessingOverview>("/admin/processing"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadData(), 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const items = (data?.items ?? []).filter((item) =>
    statusFilter ? item.status === statusFilter : true,
  );

  const columns: DataTableColumn<ProcessingItem>[] = [
    {
      id: "document",
      header: "Tên file / Tài liệu",
      sortValue: (r) => r.document_title || r.original_filename || r.document_id,
      cell: (r) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-foreground">
            {r.document_title || r.original_filename || r.document_id}
          </div>
          <div className="truncate text-xs text-ink-3">
            {r.original_filename || r.document_id}
          </div>
        </div>
      ),
    },
    {
      id: "uploader",
      header: "Người tải lên",
      sortValue: (r) => r.uploader_name || r.uploader_email || r.owner_id,
      cell: (r) => (
        <div className="min-w-0">
          <div className="truncate font-medium text-foreground">
            {r.uploader_name || "Không rõ"}
          </div>
          {r.uploader_email && (
            <div className="truncate text-xs text-ink-3">{r.uploader_email}</div>
          )}
        </div>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      sortValue: (r) => r.status,
      cell: (r) => (
        <Badge
          variant={
            r.status === "ready"
              ? "secondary"
              : r.status === "failed"
                ? "destructive"
                : "outline"
          }
        >
          {processingStatusLabel[r.status] ?? r.status}
        </Badge>
      ),
    },
    {
      id: "attempt_count",
      header: "Số lần thử",
      sortValue: (r) => r.attempt_count,
      cell: (r) => <span className="tabular-nums">{r.attempt_count}</span>,
    },
    {
      id: "error_code",
      header: "Mã lỗi",
      sortValue: (r) => r.error_code ?? "",
      cell: (r) =>
        r.error_code ? (
          <Badge variant="destructive">{r.error_code}</Badge>
        ) : (
          <span className="text-ink-3">—</span>
        ),
    },
    {
      id: "updated_at",
      header: "Cập nhật",
      align: "right",
      sortValue: (r) => new Date(r.updated_at).getTime(),
      cell: (r) => (
        <span className="text-xs text-ink-2 tabular-nums">
          {formatDate(r.updated_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">
            Hàng đợi xử lý tài liệu PDF
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Giám sát tiến trình trích xuất văn bản, OCR và lập chỉ mục vector trên worker.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadData}>
          <RefreshCw className="size-4" />
          Làm mới
        </Button>
      </div>

      {data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-ink-3">Chờ xử lý</CardTitle>
              <Clock className="size-4 text-ink-3" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">{data.counts.queued ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-ink-3">Đang xử lý</CardTitle>
              <LoaderCircle className="size-4 text-status-warn" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-status-warn tabular-nums">
                {data.counts.processing ?? 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-ink-3">Sẵn sàng</CardTitle>
              <CheckCircle2 className="size-4 text-status-ok" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-status-ok tabular-nums">
                {data.counts.ready ?? 0}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-ink-3">Thất bại</CardTitle>
              <AlertTriangle className="size-4 text-destructive" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-destructive tabular-nums">
                {data.counts.failed ?? 0}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="pt-2">
          {loading ? (
            <LoadingState label="Đang tải danh sách xử lý PDF..." />
          ) : error ? (
            <ErrorState message={error} retry={loadData} />
          ) : (
            <DataTable
              data={items}
              columns={columns}
              rowKey={(r) => r.document_id}
              searchPlaceholder="Tìm tên file, người tải lên, mã lỗi..."
              searchText={(r) =>
                `${r.document_title ?? ""} ${r.original_filename ?? ""} ${r.uploader_name ?? ""} ${r.uploader_email ?? ""} ${r.document_id} ${r.error_code ?? ""}`
              }
              toolbarExtra={
                <AppSelect
                  ariaLabel="Lọc trạng thái xử lý"
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  options={[
                    { value: "", label: "Tất cả trạng thái" },
                    { value: "queued", label: "Chờ xử lý" },
                    { value: "processing", label: "Đang xử lý" },
                    { value: "ready", label: "Sẵn sàng" },
                    { value: "failed", label: "Thất bại" },
                  ]}
                />
              }
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
