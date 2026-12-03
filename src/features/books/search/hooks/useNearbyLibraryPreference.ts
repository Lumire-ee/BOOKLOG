import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "booklog:nearby-library-enabled";

export interface UserCoordinates {
  lat: number;
  lng: number;
}

export type GeolocationStatus =
  | "idle"
  | "locating"
  | "ready"
  | "denied"
  | "unsupported"
  | "error";

function readInitialEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

export function useNearbyLibraryPreference() {
  const [enabled, setEnabled] = useState<boolean>(readInitialEnabled);
  const [coords, setCoords] = useState<UserCoordinates | null>(null);
  const [geoStatus, setGeoStatus] = useState<GeolocationStatus>(() => {
    if (!readInitialEnabled()) return "idle";
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return "unsupported";
    }
    return "locating";
  });
  const [geoError, setGeoError] = useState<string | null>(() => {
    if (!readInitialEnabled()) return null;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return "이 브라우저는 위치 정보를 지원하지 않습니다.";
    }
    return null;
  });

  const requestLocation = useCallback(() => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      setGeoStatus("unsupported");
      setGeoError("이 브라우저는 위치 정보를 지원하지 않습니다.");
      return;
    }

    setGeoStatus("locating");
    setGeoError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setGeoStatus("ready");
        setGeoError(null);
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setGeoStatus("denied");
          setGeoError("위치 권한이 거부되어 근처 도서관을 조회할 수 없습니다.");
        } else {
          setGeoStatus("error");
          setGeoError("현재 위치를 가져오지 못했습니다. 다시 시도해주세요.");
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 8_000,
        maximumAge: 5 * 60 * 1000,
      },
    );
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, String(enabled));
    } catch {
      // ignore storage errors
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled || coords || geoStatus !== "locating") return;
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      return;
    }

    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled) return;
        setCoords({
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        });
        setGeoStatus("ready");
        setGeoError(null);
      },
      (error) => {
        if (cancelled) return;
        if (error.code === error.PERMISSION_DENIED) {
          setGeoStatus("denied");
          setGeoError("위치 권한이 거부되어 근처 도서관을 조회할 수 없습니다.");
        } else {
          setGeoStatus("error");
          setGeoError("현재 위치를 가져오지 못했습니다. 다시 시도해주세요.");
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 8_000,
        maximumAge: 5 * 60 * 1000,
      },
    );

    return () => {
      cancelled = true;
    };
  }, [coords, enabled, geoStatus]);

  const toggle = useCallback(() => {
    setEnabled((prev) => {
      const next = !prev;
      if (next && !coords) {
        requestLocation();
      }
      return next;
    });
  }, [coords, requestLocation]);

  return {
    enabled,
    toggle,
    coords,
    geoStatus,
    geoError,
    refreshLocation: requestLocation,
  };
}
