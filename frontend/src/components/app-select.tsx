"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

const EMPTY_VALUE = "__empty__";

export type SelectOption = {
  value: string;
  label: string;
};

export function AppSelect({
  value,
  onValueChange,
  options,
  placeholder = "Chọn...",
  size = "default",
  className,
  ariaLabel,
  id,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  size?: "sm" | "default";
  className?: string;
  ariaLabel?: string;
  id?: string;
}) {
  const normalizedValue = value === "" ? EMPTY_VALUE : value;
  const activeOption = options.find((opt) => opt.value === value);

  return (
    <Select
      value={normalizedValue}
      onValueChange={(next) => {
        if (next === null) return;
        onValueChange(next === EMPTY_VALUE ? "" : String(next));
      }}
    >
      <SelectTrigger
        id={id}
        size={size}
        aria-label={ariaLabel}
        className={cn("min-w-[140px]", className)}
      >
        <SelectValue placeholder={placeholder}>
          {activeOption?.label ?? placeholder}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem
            key={opt.value === "" ? EMPTY_VALUE : opt.value}
            value={opt.value === "" ? EMPTY_VALUE : opt.value}
          >
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
