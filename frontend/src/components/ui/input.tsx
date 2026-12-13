import * as React from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const isFile = type === "file";
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "w-full min-w-0 rounded-lg border-[1.5px] border-input bg-card text-foreground transition-colors outline-none placeholder:text-ink-3 hover:border-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/25 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-secondary disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20",
        isFile
          ? "h-auto cursor-pointer px-3 py-2 text-sm text-ink-2 file:mr-3 file:inline-flex file:cursor-pointer file:items-center file:rounded-md file:border-0 file:bg-primary file:px-3.5 file:py-1.5 file:text-xs file:font-semibold file:text-primary-foreground hover:file:bg-primary/90"
          : "h-11 px-3.5 py-2 text-[15px]",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
