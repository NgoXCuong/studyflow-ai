"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, RefreshCw, ShieldAlert, ShieldCheck, Unlock, UserCheck, Users } from "lucide-react";
import { toast } from "sonner";
import { AppSelect } from "@/components/app-select";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { DataTable, type DataTableColumn } from "@/components/data-table";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api, errorMessage, formatDate, roleLabel, type User } from "@/lib/api";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmPending, setConfirmPending] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setUsers(await api<User[]>("/admin/users"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void loadUsers(), 0);
    return () => clearTimeout(t);
  }, [loadUsers]);

  function updateUser(
    target: User,
    patch: Partial<Pick<User, "role" | "status">>,
  ) {
    const isLock = patch.status === "locked";
    setConfirmState({
      title: isLock ? "Khóa tài khoản?" : "Cập nhật tài khoản?",
      description: `Xác nhận cập nhật thay đổi cho tài khoản ${target.email}.`,
      confirmLabel: isLock ? "Khóa tài khoản" : "Xác nhận",
      destructive: isLock,
      action: async () => {
        try {
          const updated = await api<User>(`/admin/users/${target.id}`, {
            method: "PATCH",
            body: JSON.stringify(patch),
          });
          setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
          toast.success("Đã cập nhật tài khoản.");
        } catch (err) {
          toast.error(errorMessage(err));
        }
      },
    });
  }

  function bulkUpdateStatus(
    selectedRows: User[],
    status: "active" | "locked",
    clearSelection: () => void,
  ) {
    setConfirmState({
      title:
        status === "locked"
          ? `Khóa ${selectedRows.length} tài khoản?`
          : `Mở khóa ${selectedRows.length} tài khoản?`,
      description: `Hệ thống sẽ cập nhật trạng thái cho ${selectedRows.length} tài khoản đã chọn.`,
      confirmLabel: status === "locked" ? "Khóa hàng loạt" : "Mở khóa hàng loạt",
      destructive: status === "locked",
      action: async () => {
        let okCount = 0;
        for (const target of selectedRows) {
          if (target.status === status) continue;
          try {
            const updated = await api<User>(`/admin/users/${target.id}`, {
              method: "PATCH",
              body: JSON.stringify({ status }),
            });
            setUsers((prev) => prev.map((u) => (u.id === target.id ? updated : u)));
            okCount++;
          } catch {
            // tiếp tục các tài khoản khác
          }
        }
        clearSelection();
        toast.success(`Đã cập nhật ${okCount} tài khoản.`);
      },
    });
  }

  const filtered = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (statusFilter && u.status !== statusFilter) return false;
    return true;
  });

  const activeCount = users.filter((u) => u.status === "active").length;
  const teacherCount = users.filter((u) => u.role === "teacher").length;
  const lockedCount = users.filter((u) => u.status === "locked").length;

  const columns: DataTableColumn<User>[] = [
    {
      id: "user",
      header: "Người dùng",
      sortValue: (u) => u.full_name,
      cell: (u) => (
        <div className="flex items-center gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold">
            {u.full_name.slice(0, 2).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="truncate font-semibold text-foreground">
              {u.full_name}
            </div>
            <div className="truncate text-xs text-ink-3">{u.email}</div>
          </div>
        </div>
      ),
    },
    {
      id: "role",
      header: "Vai trò",
      sortValue: (u) => u.role,
      cell: (u) => (
        <AppSelect
          ariaLabel={`Đổi vai trò cho ${u.email}`}
          size="sm"
          className="min-w-[140px]"
          value={u.role}
          onValueChange={(val) =>
            updateUser(u, { role: val as User["role"] })
          }
          options={[
            { value: "student", label: roleLabel.student },
            { value: "teacher", label: roleLabel.teacher },
            { value: "admin", label: roleLabel.admin },
          ]}
        />
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      sortValue: (u) => u.status,
      cell: (u) => (
        <Badge variant={u.status === "active" ? "secondary" : "destructive"}>
          {u.status === "active" ? "Hoạt động" : "Đang khóa"}
        </Badge>
      ),
    },
    {
      id: "verified",
      header: "Xác minh email",
      sortValue: (u) => (u.email_verified_at ? 1 : 0),
      cell: (u) => (
        <Badge variant={u.email_verified_at ? "outline" : "destructive"}>
          {u.email_verified_at ? "Đã xác minh" : "Chưa xác minh"}
        </Badge>
      ),
    },
    {
      id: "created_at",
      header: "Ngày tạo",
      sortValue: (u) => new Date(u.created_at).getTime(),
      cell: (u) => (
        <span className="text-xs text-ink-2 tabular-nums">
          {formatDate(u.created_at)}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Thao tác",
      align: "right",
      cell: (u) => (
        <Button
          size="icon-sm"
          variant="outline"
          title={u.status === "active" ? "Khóa tài khoản" : "Mở khóa tài khoản"}
          aria-label={u.status === "active" ? "Khóa tài khoản" : "Mở khóa tài khoản"}
          className={
            u.status === "active"
              ? "border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
              : "border-[var(--ok)]/40 text-status-ok hover:bg-[var(--ok)]/10 hover:text-status-ok"
          }
          onClick={() =>
            updateUser(u, {
              status: u.status === "active" ? "locked" : "active",
            })
          }
        >
          {u.status === "active" ? (
            <Lock className="size-4" />
          ) : (
            <Unlock className="size-4" />
          )}
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-semibold">
            Quản lý tài khoản
          </h1>
          <p className="mt-1 text-sm text-ink-2">
            Quản trị người dùng, phân quyền sinh viên / giảng viên và kiểm soát trạng thái truy cập.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={loadUsers}>
          <RefreshCw className="size-4" />
          Làm mới dữ liệu
        </Button>
      </div>

      {/* CRM KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">
              Tổng tài khoản
            </CardTitle>
            <Users className="size-4 text-ink-3" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{users.length}</div>
            <p className="mt-1 text-xs text-ink-3">Tất cả vai trò trong hệ thống</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">
              Đang hoạt động
            </CardTitle>
            <UserCheck className="size-4 text-status-ok" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-status-ok tabular-nums">
              {activeCount}
            </div>
            <p className="mt-1 text-xs text-ink-3">Được phép đăng nhập &amp; học tập</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">
              Giảng viên
            </CardTitle>
            <ShieldCheck className="size-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold tabular-nums">{teacherCount}</div>
            <p className="mt-1 text-xs text-ink-3">Quản lý lớp học và giao quiz</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-1">
            <CardTitle className="text-xs font-medium text-ink-3">
              Đang bị khóa
            </CardTitle>
            <ShieldAlert className="size-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive tabular-nums">
              {lockedCount}
            </div>
            <p className="mt-1 text-xs text-ink-3">Tạm ngưng truy cập hệ thống</p>
          </CardContent>
        </Card>
      </div>

      {/* DataTable inside Card */}
      <Card>
        <CardContent className="pt-2">
          {loading ? (
            <LoadingState label="Đang tải danh sách tài khoản..." />
          ) : error ? (
            <ErrorState message={error} retry={loadUsers} />
          ) : (
            <DataTable
              data={filtered}
              columns={columns}
              rowKey={(u) => u.id}
              exportFileName="danh-sach-tai-khoan"
              searchPlaceholder="Tìm theo tên hoặc email..."
              searchText={(u) => `${u.full_name} ${u.email}`}
              bulkActions={(rows, clear) => (
                <>
                  <Button
                    size="xs"
                    variant="destructive"
                    onClick={() => bulkUpdateStatus(rows, "locked", clear)}
                  >
                    Khóa ({rows.length})
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => bulkUpdateStatus(rows, "active", clear)}
                  >
                    Mở khóa ({rows.length})
                  </Button>
                </>
              )}
              toolbarExtra={
                <>
                  <AppSelect
                    ariaLabel="Lọc vai trò"
                    value={roleFilter}
                    onValueChange={setRoleFilter}
                    options={[
                      { value: "", label: "Tất cả vai trò" },
                      { value: "student", label: "Sinh viên" },
                      { value: "teacher", label: "Giảng viên" },
                      { value: "admin", label: "Quản trị viên" },
                    ]}
                  />
                  <AppSelect
                    ariaLabel="Lọc trạng thái"
                    value={statusFilter}
                    onValueChange={setStatusFilter}
                    options={[
                      { value: "", label: "Tất cả trạng thái" },
                      { value: "active", label: "Hoạt động" },
                      { value: "locked", label: "Đang khóa" },
                    ]}
                  />
                </>
              }
            />
          )}
        </CardContent>
      </Card>
      <ConfirmDialog
        open={Boolean(confirmState)}
        onOpenChange={(open) => {
          if (!open) setConfirmState(null);
        }}
        title={confirmState?.title ?? ""}
        description={confirmState?.description ?? ""}
        confirmLabel={confirmState?.confirmLabel}
        destructive={confirmState?.destructive}
        pending={confirmPending}
        onConfirm={async () => {
          if (!confirmState) return;
          setConfirmPending(true);
          try {
            await confirmState.action();
            setConfirmState(null);
          } finally {
            setConfirmPending(false);
          }
        }}
      />
    </div>
  );
}
