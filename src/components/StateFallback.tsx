import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type StateFallbackVariant = "card" | "dashed" | "plain" | "compact";
type StateFallbackTone = "default" | "danger";

type StateFallbackProps = {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  variant?: StateFallbackVariant;
  tone?: StateFallbackTone;
  role?: "alert" | "status";
  className?: string;
};

export default function StateFallback({
  icon: Icon,
  title,
  description,
  action,
  variant = "plain",
  tone = "default",
  role,
  className,
}: StateFallbackProps) {
  const isCompact = variant === "compact";

  return (
    <div
      role={role}
      className={cn(
        "flex w-full flex-col items-center justify-center text-center",
        variant === "card" &&
          "border-border-default bg-bg-surface rounded-xl border px-6 py-10",
        variant === "dashed" &&
          "border-border-default rounded-xl border border-dashed px-6 py-9",
        variant === "plain" && "px-4 py-12",
        variant === "compact" && "px-3 py-4",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          "flex items-center justify-center rounded-full",
          isCompact ? "mb-2 size-8" : "mb-3 size-11",
          tone === "danger"
            ? "bg-status-danger/10 text-status-danger"
            : "bg-bg-surface-hover text-text-secondary",
        )}
      >
        <Icon
          className={cn(isCompact ? "size-4" : "size-5", "stroke-[1.75]")}
        />
      </div>

      <p
        className={cn(
          "whitespace-pre-line break-keep",
          isCompact ? "typo-caption" : "typo-body-sm font-medium",
          tone === "danger" ? "text-status-danger" : "text-text-primary",
        )}
      >
        {title}
      </p>

      {description ? (
        <p
          className={cn(
            "typo-caption text-text-secondary mt-1 max-w-md whitespace-pre-line break-keep",
          )}
        >
          {description}
        </p>
      ) : null}

      {action ? (
        <div
          className={cn(
            "flex flex-wrap items-center justify-center gap-2",
            isCompact ? "mt-2.5" : "mt-4",
          )}
        >
          {action}
        </div>
      ) : null}
    </div>
  );
}
