"use client";

import { useCallback, useEffect, useState } from "react";
import { ClipboardList, RefreshCw } from "lucide-react";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage, formatDate } from "@/lib/api";

type AuditLog = {
  id: string;
  actor_id: string;
  target_user_id: string | null;
  action: string;
  created_at: string;
};

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setLogs(await api<AuditLog[]>("/admin/audit-logs"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadLogs(), 0);
    return () => clearTimeout(t);
  }, [loadLogs]);

  const columns: DataTableColumn<AuditLog>[] = [
    {
      id: "action",
      header: "Hành động",
      sortValue: (r) => r.action,
      cell: (r) => <Badge variant="outline">{r.action}</Badge>,
    },
    {
      id: "actor_id",
      header: "Người thực hiện",
      sortValue: (r) => r.actor_id,
      cell: (r) => <span className="font-mono text-xs text-ink-2">{r.actor_id}</span>,
    },
    {
      id: "target_user_id",
      header: "Tài khoản bị tác động",
      sortValue: (r) => r.target_user_id ?? "",
      cell: (r) => (
        <span className="font-mono text-xs text-ink-2">
          {r.target_user_id ?? "—"}
        </span>
      ),
    },
    {
      id: "created_at",
      header: "Thời điểm",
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
            Nhật ký quản trị
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Theo dõi lịch sử thay đổi phân quyền và khóa/mở khóa tài khoản.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadLogs}>
          <RefreshCw className="size-4" />
          Làm mới
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">
              Tổng sự kiện ghi nhận
            </CardTitle>
            <ClipboardList className="size-4 text-ink-3" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{logs.length}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-2">
          {loading ? (
            <LoadingState label="Đang tải nhật ký quản trị..." />
          ) : error ? (
            <ErrorState message={error} retry={loadLogs} />
          ) : (
            <DataTable
              data={logs}
              columns={columns}
              rowKey={(r) => r.id}
              searchPlaceholder="Tìm theo hành động hoặc ID..."
              searchText={(r) =>
                `${r.action} ${r.actor_id} ${r.target_user_id ?? ""}`
              }
              emptyMessage="Chưa có nhật ký quản trị nào."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
