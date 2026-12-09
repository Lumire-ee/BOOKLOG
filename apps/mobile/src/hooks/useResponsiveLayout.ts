import { useMemo } from "react";
import { useWindowDimensions } from "react-native";

export type DeviceBreakpoint = "phone" | "tablet" | "largeTablet";

export interface ResponsiveLayout {
  width: number;
  height: number;
  breakpoint: DeviceBreakpoint;
  isPhone: boolean;
  isTablet: boolean;
  isLargeTablet: boolean;
  isLandscape: boolean;
  /** 홈 서재 그리드 열 수 */
  libraryColumns: number;
  /** 검색/상세 등에서 2단 스플릿 뷰 사용 여부 */
  useSplitView: boolean;
  /** 중앙 정렬 콘텐츠 최대 폭 */
  contentMaxWidth: number;
  /** 화면 좌우 기본 여백 */
  horizontalPadding: number;
}

export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();

  return useMemo(() => {
    const breakpoint: DeviceBreakpoint =
      width >= 1024 ? "largeTablet" : width >= 768 ? "tablet" : "phone";
    const isPhone = breakpoint === "phone";
    const isTablet = breakpoint !== "phone";
    const isLargeTablet = breakpoint === "largeTablet";
    const isLandscape = width > height;

    const libraryColumns =
      breakpoint === "largeTablet" ? 4 : breakpoint === "tablet" ? 3 : 2;

    return {
      width,
      height,
      breakpoint,
      isPhone,
      isTablet,
      isLargeTablet,
      isLandscape,
      libraryColumns,
      useSplitView: isTablet,
      contentMaxWidth: isLargeTablet ? 1120 : isTablet ? 860 : width,
      horizontalPadding: isTablet ? 24 : 16,
    };
  }, [width, height]);
}
