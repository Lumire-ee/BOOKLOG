import { cn } from "@/lib/utils";
import { Layers, MapPin, RefreshCw } from "lucide-react";
import type { GeolocationStatus } from "../hooks/useNearbyLibraryPreference";

interface NearbyLibraryToggleProps {
  enabled: boolean;
  onToggle: () => void;
  geoStatus: GeolocationStatus;
  geoError: string | null;
  onRefreshLocation: () => void;
  includeVariants?: boolean;
  onToggleVariants?: () => void;
}

export default function NearbyLibraryToggle({
  enabled,
  onToggle,
  geoStatus,
  geoError,
  onRefreshLocation,
  includeVariants = false,
  onToggleVariants,
}: NearbyLibraryToggleProps) {
  const isErrorState =
    enabled &&
    (geoStatus === "denied" ||
      geoStatus === "unsupported" ||
      geoStatus === "error");

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1">
      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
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
                "bg-bg-elevated border-border-default inline-block size-4 rounded-full border transition-transform",
                enabled ? "translate-x-4.5" : "translate-x-0.5",
              )}
            />
          </span>
          <span className="typo-label-sm text-text-secondary group-hover:text-text-primary inline-flex items-center gap-1 select-none">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            근처 도서관 소장 확인
          </span>
        </button>

        {onToggleVariants ? (
          <button
            type="button"
            role="switch"
            aria-checked={includeVariants}
            onClick={onToggleVariants}
            className="group inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full px-1 text-left focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <span
              aria-hidden="true"
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
                includeVariants ? "bg-accent-indigo" : "bg-border-default",
              )}
            >
              <span
                className={cn(
                  "bg-bg-elevated border-border-default inline-block size-4 rounded-full border transition-transform",
                  includeVariants ? "translate-x-4.5" : "translate-x-0.5",
                )}
              />
            </span>
            <span className="typo-label-sm text-text-secondary group-hover:text-text-primary inline-flex items-center gap-1 select-none">
              <Layers className="size-3.5 shrink-0" aria-hidden="true" />
              판본·해외판 포함
            </span>
          </button>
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
