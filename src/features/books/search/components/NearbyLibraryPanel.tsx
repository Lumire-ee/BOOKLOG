import { useQuery } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import {
  AlertCircle,
  BookMarked,
  BookOpen,
  Building2,
  Clock,
  ExternalLink,
  MapPin,
  MapPinOff,
  Navigation,
} from "lucide-react";
import StateFallback from "@/components/StateFallback";
import {
  buildKakaoMapUrl,
  extractIsbn13,
  fetchNearbyLibraries,
  formatDistance,
} from "../api/nearbyLibraryApi";
import { useDebouncedValue } from "../hooks/useDebouncedValue";
import type {
  GeolocationStatus,
  UserCoordinates,
} from "../hooks/useNearbyLibraryPreference";
import type { SearchBook } from "../lib/types";

interface NearbyLibraryPanelProps {
  book: SearchBook | null;
  enabled: boolean;
  coords: UserCoordinates | null;
  geoStatus: GeolocationStatus;
  geoError: string | null;
}

export default function NearbyLibraryPanel({
  book,
  enabled,
  coords,
  geoStatus,
  geoError,
}: NearbyLibraryPanelProps) {
  const isbn13 = extractIsbn13(book?.isbn);
  const debouncedIsbn13 = useDebouncedValue(isbn13, 300);
  const isDebouncingIsbn = Boolean(isbn13) && isbn13 !== debouncedIsbn13;
  const canQuery = Boolean(enabled && debouncedIsbn13 && coords);

  const { data, isFetching, isError, error } = useQuery({
    queryKey: [
      "nearbyLibraries",
      debouncedIsbn13,
      coords ? coords.lat.toFixed(2) : null,
      coords ? coords.lng.toFixed(2) : null,
    ],
    queryFn: ({ signal }) =>
      fetchNearbyLibraries({
        isbn13: debouncedIsbn13,
        lat: coords!.lat,
        lng: coords!.lng,
        limit: 5,
        signal,
      }),
    enabled: canQuery,
    staleTime: 5 * 60 * 1000,
  });

  if (!enabled || !book) return null;

  return (
    <section
      aria-label="근처 도서관 소장 정보"
      className="border-border-default bg-bg-surface mt-3 rounded-lg border p-3"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="typo-label-sm text-text-primary inline-flex items-center gap-1.5 font-semibold">
          <MapPin
            className="text-accent-indigo size-3.5 shrink-0"
            aria-hidden="true"
          />
          근처 도서관 소장 여부
        </h3>
        {data?.mode === "demo" ? (
          <Badge variant="secondary" className="text-[11px]">
            데모 데이터
          </Badge>
        ) : data?.regionLabel ? (
          <span className="typo-caption text-text-tertiary truncate">
            {data.regionLabel}
          </span>
        ) : null}
      </div>

      {!isbn13 ? (
        <StateFallback
          variant="compact"
          icon={BookOpen}
          title="ISBN-13 정보가 없어 도서관 소장 여부를 조회할 수 없습니다."
        />
      ) : geoStatus === "locating" ? (
        <div className="typo-caption text-text-secondary py-3 text-center">
          현재 위치를 확인하고 있습니다...
        </div>
      ) : geoError || !coords ? (
        <StateFallback
          variant="compact"
          tone="danger"
          role="alert"
          icon={MapPinOff}
          title={geoError ?? "위치 정보를 확인할 수 없습니다."}
        />
      ) : isFetching || isDebouncingIsbn ? (
        <div className="typo-caption text-text-secondary py-3 text-center">
          근처 도서관 소장 정보를 조회 중입니다...
        </div>
      ) : isError ? (
        <StateFallback
          variant="compact"
          tone="danger"
          role="alert"
          icon={AlertCircle}
          title={
            error instanceof Error
              ? error.message
              : "도서관 소장 정보를 불러오지 못했습니다."
          }
        />
      ) : !data || data.libraries.length === 0 ? (
        <StateFallback
          variant="compact"
          icon={Building2}
          title="근처 도서관에서 소장 정보를 찾지 못했습니다."
        />
      ) : (
        <div className="space-y-2">
          <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
            {data.libraries.map((lib) => {
              const mapUrl = buildKakaoMapUrl(
                lib.libName,
                lib.latitude,
                lib.longitude,
              );
              const hoursMeta = [
                lib.operatingTime?.trim() || null,
                lib.closed?.trim() ? `휴관 ${lib.closed.trim()}` : null,
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li
                  key={lib.libCode}
                  className="border-border-default bg-bg-elevated rounded-md border px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="typo-label-sm text-text-primary min-w-0 truncate font-medium">
                      {lib.libName}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="typo-caption text-text-secondary inline-flex items-center gap-0.5">
                        <Navigation className="size-3" aria-hidden="true" />
                        {formatDistance(lib.distanceMeters)}
                      </span>
                      {lib.loanAvailable === true ? (
                        <Badge variant="completed" className="text-[11px]">
                          대출 가능
                        </Badge>
                      ) : lib.loanAvailable === false ? (
                        <Badge variant="secondary" className="text-[11px]">
                          대출 중
                        </Badge>
                      ) : (
                        <Badge variant="reading" className="text-[11px]">
                          소장
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div className="typo-caption text-text-secondary mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5">
                      <span>
                        자료위치:{" "}
                        <strong className="text-text-primary font-medium">
                          {lib.shelfLocation ?? "도서관 문의"}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <BookMarked
                          className="size-3 shrink-0"
                          aria-hidden="true"
                        />
                        청구기호:{" "}
                        <strong className="text-text-primary font-medium">
                          {lib.callNumber ?? "미제공"}
                        </strong>
                      </span>
                    </div>

                    {mapUrl ? (
                      <a
                        href={mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`${lib.libName} 지도 보기`}
                        className="border-border-default text-accent-indigo hover:bg-bg-surface-hover inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium transition-colors"
                      >
                        지도
                        <ExternalLink className="size-3" aria-hidden="true" />
                      </a>
                    ) : null}
                  </div>

                  {hoursMeta ? (
                    <p
                      title={hoursMeta}
                      className="typo-caption text-text-tertiary mt-1 flex min-w-0 items-center gap-1 text-[11px]"
                    >
                      <Clock className="size-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{hoursMeta}</span>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>

          <p className="typo-caption text-text-tertiary text-[11px]">
            {data.asOf}
          </p>
        </div>
      )}
    </section>
  );
}
