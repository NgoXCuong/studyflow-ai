"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, CheckCircle2, Cpu, Gauge, RefreshCw } from "lucide-react";
import { AppSelect } from "@/components/app-select";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage, formatDate } from "@/lib/api";
import {
  operationLabel,
  type UsageItem,
  type UsageOverview,
} from "@/lib/operations";

export default function AdminAiUsagePage() {
  const [data, setData] = useState<UsageOverview | null>(null);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await api<UsageOverview>("/admin/ai-usage"));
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

  const columns: DataTableColumn<UsageItem>[] = [
    {
      id: "operation",
      header: "Hoạt động",
      sortValue: (r) => r.operation,
      cell: (r) => (
        <span className="font-medium">
          {operationLabel[r.operation] ?? r.operation}
        </span>
      ),
    },
    {
      id: "model",
      header: "Provider / Model",
      sortValue: (r) => `${r.provider}/${r.model}`,
      cell: (r) => (
        <Badge variant="outline">
          {r.provider} · {r.model}
        </Badge>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      sortValue: (r) => r.status,
      cell: (r) => (
        <Badge variant={r.status === "success" ? "secondary" : "destructive"}>
          {r.status === "success" ? "Thành công" : "Thất bại"}
        </Badge>
      ),
    },
    {
      id: "total_tokens",
      header: "Token",
      sortValue: (r) => r.total_tokens ?? 0,
      cell: (r) => (
        <span className="tabular-nums text-xs">
          {r.total_tokens !== null ? r.total_tokens.toLocaleString("vi-VN") : "—"}
        </span>
      ),
    },
    {
      id: "duration_ms",
      header: "Thời gian",
      sortValue: (r) => r.duration_ms,
      cell: (r) => (
        <span className="tabular-nums text-xs">{r.duration_ms} ms</span>
      ),
    },
    {
      id: "created_at",
      header: "Ngày tạo",
      align: "right",
      sortValue: (r) => new Date(r.created_at).getTime(),
      cell: (r) => (
        <span className="text-xs text-ink-2 tabular-nums">
          {formatDate(r.created_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">
            Giám sát sử dụng AI
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Theo dõi lượt gọi mô hình, số token ghi nhận và hiệu năng phản hồi trên hệ thống.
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
              <CardTitle className="text-xs font-medium text-ink-3">Tổng lượt gọi</CardTitle>
              <Activity className="size-4 text-ink-3" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">{data.total}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-ink-3">Thành công / Lỗi</CardTitle>
              <CheckCircle2 className="size-4 text-status-ok" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {data.success_count} / {data.failed_count}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-ink-3">Token đã ghi nhận</CardTitle>
              <Cpu className="size-4 text-primary" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {data.recorded_tokens?.toLocaleString("vi-VN") ?? "—"}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-1">
              <CardTitle className="text-xs font-medium text-ink-3">Thời gian TB</CardTitle>
              <Gauge className="size-4 text-ink-3" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold tabular-nums">
                {data.average_duration_ms !== null
                  ? `${Math.round(data.average_duration_ms)} ms`
                  : "—"}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardContent className="pt-2">
          {loading ? (
            <LoadingState label="Đang tải nhật ký sử dụng AI..." />
          ) : error ? (
            <ErrorState message={error} retry={loadData} />
          ) : (
            <DataTable
              data={items}
              columns={columns}
              rowKey={(r) => r.id}
              searchPlaceholder="Tìm model, provider hoặc hoạt động..."
              searchText={(r) =>
                `${r.operation} ${operationLabel[r.operation] ?? ""} ${r.provider} ${r.model}`
              }
              toolbarExtra={
                <AppSelect
                  ariaLabel="Lọc trạng thái gọi AI"
                  value={statusFilter}
                  onValueChange={setStatusFilter}
                  options={[
                    { value: "", label: "Tất cả trạng thái" },
                    { value: "success", label: "Thành công" },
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
