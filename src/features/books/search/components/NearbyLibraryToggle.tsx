import { cn } from "@/lib/utils";
import { Loader2, MapPin, RefreshCw } from "lucide-react";
import type { GeolocationStatus } from "../hooks/useNearbyLibraryPreference";

interface NearbyLibraryToggleProps {
  enabled: boolean;
  onToggle: () => void;
  geoStatus: GeolocationStatus;
  geoError: string | null;
  onRefreshLocation: () => void;
}

export default function NearbyLibraryToggle({
  enabled,
  onToggle,
  geoStatus,
  geoError,
  onRefreshLocation,
}: NearbyLibraryToggleProps) {
  const isErrorState =
    enabled &&
    (geoStatus === "denied" ||
      geoStatus === "unsupported" ||
      geoStatus === "error");

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          onClick={onToggle}
          className="group inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-1 text-left focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
        >
          <span
            aria-hidden="true"
            className={cn(
              "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
              enabled ? "bg-accent-indigo" : "bg-border-default",
            )}
          >
            <span
              className={cn(
                "bg-bg-elevated inline-block size-4 rounded-full shadow-xs transition-transform",
                enabled ? "translate-x-4.5" : "translate-x-0.5",
              )}
            />
          </span>
          <span className="typo-label-sm text-text-secondary group-hover:text-text-primary inline-flex items-center gap-1 select-none">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            근처 도서관 소장 확인
          </span>
        </button>

        {enabled && geoStatus === "locating" ? (
          <span className="typo-caption text-text-tertiary inline-flex items-center gap-1">
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
            위치 확인 중
          </span>
        ) : null}
      </div>

      {isErrorState && geoError ? (
        <div className="flex items-center gap-2">
          <span className="typo-caption text-status-danger">{geoError}</span>
          {geoStatus !== "unsupported" ? (
            <button
              type="button"
              onClick={onRefreshLocation}
              className="typo-caption text-text-secondary hover:text-text-primary inline-flex cursor-pointer items-center gap-1 underline"
            >
              <RefreshCw className="size-3" aria-hidden="true" />
              다시 시도
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
