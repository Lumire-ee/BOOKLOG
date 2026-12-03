import { http, HttpResponse } from "msw";

export const defaultHandlers = [
  http.get("*/api/libraries/nearby", ({ request }) => {
    const url = new URL(request.url);
    const isbn = url.searchParams.get("isbn") ?? "";

    return HttpResponse.json({
      mode: "live",
      isbn,
      regionLabel: "서울특별시 강남구",
      libraries: [
        {
          libCode: "111001",
          libName: "강남구립도서관",
          address: "서울특별시 강남구 테스트로 1",
          tel: "02-1234-5678",
          homepage: "https://example.com/lib1",
          closed: "매주 월요일",
          operatingTime: "09:00~22:00",
          latitude: 37.5,
          longitude: 127.03,
          distanceKm: 0.8,
          hasBook: true,
          loanAvailable: true,
          callNumber: "813.7-ㄱ12",
          shelfName: "종합자료실",
        },
        {
          libCode: "111002",
          libName: "역삼도서관",
          address: "서울특별시 강남구 테스트로 2",
          tel: "02-9876-5432",
          homepage: "https://example.com/lib2",
          closed: "매주 화요일",
          operatingTime: "09:00~20:00",
          latitude: 37.501,
          longitude: 127.035,
          distanceKm: 1.4,
          hasBook: true,
          loanAvailable: false,
          callNumber: null,
          shelfName: null,
        },
      ],
    });
  }),

  http.get("*/api/books/popular", ({ request }) => {
    const url = new URL(request.url);
    const kdc = url.searchParams.get("kdc") ?? "";

    return HttpResponse.json({
      mode: "live",
      kdc,
      items: [
        {
          title: "1984",
          author: "조지 오웰",
          publisher: "민음사",
          isbn: "9788937460777",
          thumbnail: "https://example.com/1984.jpg",
          kdcCode: kdc || "8",
          genre: "문학",
          loanCount: 320,
          rank: 1,
        },
      ],
    });
  }),
];
