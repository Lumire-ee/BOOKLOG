export const KDC_GENRES = [
  { code: "0", label: "총류" },
  { code: "1", label: "철학" },
  { code: "2", label: "종교" },
  { code: "3", label: "사회과학" },
  { code: "4", label: "자연과학" },
  { code: "5", label: "기술과학" },
  { code: "6", label: "예술" },
  { code: "7", label: "언어" },
  { code: "8", label: "문학" },
  { code: "9", label: "역사" },
] as const;

export type KdcGenre = (typeof KDC_GENRES)[number];
export type KdcCode = KdcGenre["code"];

const KDC_GENRE_MAP = new Map<string, string>(
  KDC_GENRES.map((genre) => [genre.code, genre.label]),
);

export function normalizeKdcMajorCode(code?: string | null): KdcCode | "" {
  if (!code) return "";
  const trimmed = code.trim();
  if (!trimmed) return "";
  const firstDigit = trimmed.match(/\d/)?.[0] ?? "";
  return KDC_GENRE_MAP.has(firstDigit) ? (firstDigit as KdcCode) : "";
}

export function getKdcGenreLabel(code?: string | null): string {
  const majorCode = normalizeKdcMajorCode(code);
  if (!majorCode) return "기타";
  return KDC_GENRE_MAP.get(majorCode) ?? "기타";
}

type FallbackRule = {
  kdcCode: KdcCode;
  genre: string;
  keywords: readonly string[];
};

const TITLE_FALLBACK_RULES: readonly FallbackRule[] = [
  {
    kdcCode: "5",
    genre: "기술과학",
    keywords: [
      "개발",
      "프로그래밍",
      "코딩",
      "알고리즘",
      "컴퓨터",
      "소프트웨어",
      "아키텍처",
      "클린 코드",
      "리팩터링",
      "리팩토링",
      "자바",
      "파이썬",
      "리액트",
      "타입스크립트",
      "인공지능",
      "머신러닝",
      "딥러닝",
      "데이터",
      "클라우드",
      "쿠버네티스",
      "도커",
      "리눅스",
      "네트워크",
      "보안",
      "웹",
      "엔지니어",
      "공학",
      "건축",
      "요리",
      "레시피",
      "의학",
      "건강",
      "운동",
      "다이어트",
      "it",
      "ai",
      "sql",
      "llm",
    ],
  },
  {
    kdcCode: "4",
    genre: "자연과학",
    keywords: [
      "과학",
      "물리",
      "화학",
      "생물",
      "우주",
      "천문",
      "코스모스",
      "진화",
      "유전자",
      "수학",
      "뇌과학",
      "생태",
      "기후",
      "지구",
      "양자",
      "상대성",
      "자연",
      "동물",
      "식물",
    ],
  },
  {
    kdcCode: "3",
    genre: "사회과학",
    keywords: [
      "경제",
      "경영",
      "투자",
      "주식",
      "부동산",
      "금융",
      "마케팅",
      "브랜딩",
      "리더십",
      "자본",
      "돈",
      "부자",
      "재테크",
      "정치",
      "사회",
      "교육",
      "스타트업",
      "비즈니스",
      "트렌드",
      "협상",
      "조직",
      "회계",
      "세금",
      "법학",
      "헌법",
      "민주주의",
      "행동경제",
    ],
  },
  {
    kdcCode: "1",
    genre: "철학",
    keywords: [
      "철학",
      "심리",
      "명상",
      "사유",
      "논리",
      "윤리",
      "니체",
      "쇼펜하우어",
      "칸트",
      "스토아",
      "마음",
      "자존감",
      "감정",
      "습관",
      "자기계발",
      "불안",
      "위로",
      "치유",
      "인문학",
      "지혜",
      "존재",
      "실존",
    ],
  },
  {
    kdcCode: "9",
    genre: "역사",
    keywords: [
      "역사",
      "한국사",
      "세계사",
      "조선",
      "삼국",
      "전쟁",
      "제국",
      "혁명",
      "문명",
      "고대",
      "중세",
      "근대",
      "현대사",
      "지리",
      "여행",
      "기행",
      "평전",
      "인물전",
      "사기",
      "유럽사",
    ],
  },
  {
    kdcCode: "6",
    genre: "예술",
    keywords: [
      "예술",
      "미술",
      "음악",
      "영화",
      "사진",
      "디자인",
      "클래식",
      "전시",
      "화가",
      "색채",
      "타이포그래피",
      "오페라",
      "연극",
      "ui",
      "ux",
    ],
  },
  {
    kdcCode: "7",
    genre: "언어",
    keywords: [
      "영어",
      "일본어",
      "중국어",
      "한국어",
      "문법",
      "회화",
      "단어",
      "어휘",
      "글쓰기",
      "문장",
      "번역",
      "언어",
      "토익",
      "작문",
    ],
  },
  {
    kdcCode: "2",
    genre: "종교",
    keywords: [
      "종교",
      "불교",
      "기독교",
      "성경",
      "신화",
      "신학",
      "기도",
      "선종",
      "가톨릭",
      "이슬람",
    ],
  },
  {
    kdcCode: "0",
    genre: "총류",
    keywords: [
      "백과",
      "도서관",
      "독서법",
      "독서",
      "기록법",
      "메모",
      "정리법",
      "사전",
    ],
  },
  {
    kdcCode: "8",
    genre: "문학",
    keywords: [
      "소설",
      "시집",
      "에세이",
      "산문",
      "동화",
      "희곡",
      "단편",
      "장편",
      "문학",
      "이야기",
    ],
  },
];

export function inferFallbackGenreFromTitle(title: string): {
  kdcCode: string;
  genre: string;
} {
  const normalized = title.trim().toLowerCase();
  if (!normalized) {
    return { kdcCode: "", genre: "기타" };
  }

  for (const rule of TITLE_FALLBACK_RULES) {
    if (rule.keywords.some((keyword) => normalized.includes(keyword))) {
      return { kdcCode: rule.kdcCode, genre: rule.genre };
    }
  }

  return { kdcCode: "8", genre: "문학" };
}
