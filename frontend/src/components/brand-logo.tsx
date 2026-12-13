import { cn } from "@/lib/utils";

export function BrandLogoIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn(
        "size-8 shrink-0 transition-transform duration-300 ease-out group-hover/brand:scale-105 group-hover/brand:-rotate-2",
        className,
      )}
    >
      {/* Rounded editorial badge */}
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="15"
        className="fill-primary transition-colors duration-300"
      />
      <rect
        x="3.5"
        y="3.5"
        width="57"
        height="57"
        rx="13.5"
        stroke="currentColor"
        strokeOpacity="0.16"
        strokeWidth="1.5"
        className="text-primary-foreground"
      />

      {/* Open book left page */}
      <path
        d="M14 23.5C14 21.8 15.3 20.5 17 20.5H23.5C27.5 20.5 30.8 22.8 32 26V47C30.4 44.5 27.4 43 23.8 43H17C15.3 43 14 41.7 14 40V23.5Z"
        className="fill-[#F8F7F3] dark:fill-[#131518]"
      />

      {/* Open book right page */}
      <path
        d="M50 23.5C50 21.8 48.7 20.5 47 20.5H40.5C36.5 20.5 33.2 22.8 32 26V47C33.6 44.5 36.6 43 40.2 43H47C48.7 43 50 41.7 50 40V23.5Z"
        className="fill-[#ECE9DE] dark:fill-[#1C2026]"
      />

      {/* Center spine crease */}
      <path
        d="M32 25.5V47"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="2"
        strokeLinecap="round"
        className="text-primary"
      />

      {/* Flowing reading lines */}
      <path
        d="M19 29C22.5 27.6 25.5 28.4 28 30.4"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="text-primary"
      />
      <path
        d="M19 35.2C22.5 33.8 25.5 34.6 28 36.6"
        stroke="currentColor"
        strokeOpacity="0.65"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="text-primary"
      />
      <path
        d="M36 30.4C38.5 28.4 41.5 27.6 45 29"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="text-primary"
      />
      <path
        d="M36 36.6C38.5 34.6 41.5 33.8 45 35.2"
        stroke="currentColor"
        strokeOpacity="0.65"
        strokeWidth="2.4"
        strokeLinecap="round"
        className="text-primary"
      />

      {/* Gold citation bookmark ribbon */}
      <path
        d="M41.5 14H46.5V26.5L44 24.4L41.5 26.5V14Z"
        className="fill-[#FDE68A] transition-transform duration-300 ease-out group-hover/brand:translate-y-0.5 dark:fill-[#FEF3C7]"
      />

      {/* Subtle AI spark */}
      <path
        d="M21 11.5L22.1 14.4L25 15.5L22.1 16.6L21 19.5L19.9 16.6L17 15.5L19.9 14.4L21 11.5Z"
        className="origin-[21px_15.5px] fill-[#FDE68A] transition-transform duration-500 ease-out group-hover/brand:rotate-45 group-hover/brand:scale-110 dark:fill-[#131518]"
      />
    </svg>
  );
}

export function BrandMark({
  suffix,
  size = "default",
}: {
  suffix?: string;
  size?: "default" | "lg";
}) {
  return (
    <span className="group/brand inline-flex items-center gap-2.5 select-none">
      <BrandLogoIcon className={size === "lg" ? "size-9" : "size-8"} />
      <span
        className={cn(
          "font-editorial font-semibold tracking-tight text-foreground transition-colors duration-200 group-hover/brand:text-primary",
          size === "lg" ? "text-[23px]" : "text-[21px]",
        )}
      >
        StudyFlow
      </span>
      {suffix && (
        <span className="rounded bg-accent px-1.5 py-0.5 text-[11px] font-semibold text-accent-foreground">
          {suffix}
        </span>
      )}
    </span>
  );
}
