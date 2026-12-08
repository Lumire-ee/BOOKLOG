import { describe, expect, it } from "vitest";
import {
  convertIsbn10To13,
  extractIsbn13,
} from "../../src/features/books/search/api/nearbyLibraryApi";

describe("ISBN-10 → ISBN-13 자동 변환 및 추출", () => {
  it("유효한 ISBN-10을 표준 ISBN-13으로 정확히 변환한다", () => {
    // 민음사 1984: 8937460777 → 9788937460777
    expect(convertIsbn10To13("8937460777")).toBe("9788937460777");
    // X 체크디지트 포함 ISBN-10: 080442957X → 9780804429573
    expect(convertIsbn10To13("0-8044-2957-x")).toBe("9780804429573");
  });

  it("체크섬이 유효하지 않은 10자리 숫자는 변환하지 않는다", () => {
    expect(convertIsbn10To13("1234567890")).toBe("");
    expect(extractIsbn13("1234567890")).toBe("");
  });

  it("extractIsbn13은 13자리 ISBN을 우선 반환하고, 10자리만 있으면 자동 변환한다", () => {
    expect(extractIsbn13("8937460777 9788937460777")).toBe("9788937460777");
    expect(extractIsbn13("8937460777")).toBe("9788937460777");
    expect(extractIsbn13("080442957X")).toBe("9780804429573");
    expect(extractIsbn13("")).toBe("");
  });
});
