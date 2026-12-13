"use client";

import type { CSSProperties } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  XCircle,
} from "lucide-react";
import { Toaster as Sonner } from "sonner";
import { useTheme } from "@/components/theme-provider";

export function Toaster() {
  const { theme } = useTheme();

  return (
    <Sonner
      theme={theme}
      position="top-right"
      duration={4500}
      visibleToasts={4}
      closeButton
      offset={{ top: 72, right: 24 }}
      mobileOffset={{ top: 68, right: 16, left: 16 }}
      containerAriaLabel="Thông báo"
      icons={{
        success: (
          <CheckCircle2 className="size-5 shrink-0 text-[#15803D] dark:text-[#4ADE80]" />
        ),
        error: (
          <XCircle className="size-5 shrink-0 text-[#B42318] dark:text-[#F87171]" />
        ),
        warning: (
          <AlertTriangle className="size-5 shrink-0 text-[#B45309] dark:text-[#FBBF24]" />
        ),
        info: (
          <Info className="size-5 shrink-0 text-[#1D4ED8] dark:text-[#60A5FA]" />
        ),
        loading: (
          <Loader2 className="size-5 shrink-0 animate-spin text-primary" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--surface)",
          "--normal-text": "var(--ink)",
          "--normal-border": "var(--border)",
          "--border-radius": "12px",
          "--width": "390px",
          zIndex: 100,
        } as CSSProperties
      }
      toastOptions={{
        classNames: {
          toast:
            "!font-sans !border !shadow-xl !rounded-xl !px-4 !py-3.5 !text-[15px] !gap-3 !items-center !min-h-[60px]",
          title: "!font-semibold !leading-snug",
          description: "!text-xs !opacity-85",
          closeButton:
            "!bg-card !border-border !text-ink-2 hover:!text-foreground hover:!bg-secondary !size-6",
          success:
            "!bg-[#ECFDF3] dark:!bg-[#0F291E] !border-[#15803D]/35 !border-l-[5px] !border-l-[#15803D] !text-[#14532D] dark:!text-[#DCFCE7]",
          error:
            "!bg-[#FEF2F2] dark:!bg-[#2B1214] !border-[#B42318]/35 !border-l-[5px] !border-l-[#B42318] !text-[#7F1D1D] dark:!text-[#FEE2E2]",
          warning:
            "!bg-[#FFFBEB] dark:!bg-[#2A200E] !border-[#B45309]/35 !border-l-[5px] !border-l-[#B45309] !text-[#78350F] dark:!text-[#FEF3C7]",
          info:
            "!bg-[#EFF6FF] dark:!bg-[#111E2E] !border-[#1D4ED8]/35 !border-l-[5px] !border-l-[#1D4ED8] !text-[#1E3A8A] dark:!text-[#DBEAFE]",
        },
      }}
    />
  );
}
