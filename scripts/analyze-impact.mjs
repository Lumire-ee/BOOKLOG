/**
 * 변경된 파일 목록을 기반으로 BookLog 영향도(IMPACT_MAP 규칙)와
 * 조건부 회귀 테스트(test:modal) 필요 여부를 자동 분석합니다.
 *
 * 사용법:
 *   node scripts/analyze-impact.mjs [baseRef] [headRef]
 */
import { execSync } from "node:child_process";
import fs from "node:fs";

const IMPACT_RULES = [
  {
    id: "book-detail-modal",
    title: "도서 상세 모달 · 토스트 · URL 상태",
    runModalTest: true,
    patterns: [
      /^apps\/web\/src\/features\/books\/detail\//,
      /^apps\/web\/src\/components\/ui\/(dialog|sonner|select|popover|calendar|progress|input|button)\.tsx$/,
      /^apps\/web\/src\/App\.tsx$/,
      /^apps\/web\/src\/shared\/types\/db\.ts$/,
      /^packages\/shared\//,
      /^tests\/book-detail-modal\.spec\.mjs$/,
    ],
    impacts: [
      "모든 페이지의 ?bookId=... 도서 상세 모달 (PC 중앙 모달 / 모바일 전체화면)",
      "완독·중단 원클릭 Undo 토스트 및 자동저장 PATCH",
    ],
    checks: [
      "`npm run test:modal` 자동 실행 (PC·AOS·iOS 정렬·경계·드롭다운·달력·자동저장·닫기)",
      "긴 제목·null 메타데이터에서 가로 넘침 및 콘솔 에러 0건 확인",
    ],
  },
  {
    id: "thumbnail-proxy",
    title: "표지 이미지 프록시 & Storage CDN",
    runModalTest: true,
    patterns: [
      /^apps\/backend\/thumbRoute\.js$/,
      /^apps\/web\/src\/features\/books\/lib\/thumbnailProxy\.ts$/,
    ],
    impacts: [
      "홈 서재(ReadingBookCard, BookListRow, LibraryFolderCard)",
      "검색(SearchResultRow, SearchResultPreview, SearchPage), 추천(DiscoverPage), 상세 모달",
    ],
    checks: [
      "외부 URL과 Supabase Storage URL 모두 표지 정상 로드 확인",
      "검색 결과 직접 CDN 로드 실패 시 /api/thumb 1회 폴백 확인",
    ],
  },
  {
    id: "user-books-query",
    title: "도서 목록 쿼리 & 캐시 키",
    runModalTest: false,
    patterns: [
      /^apps\/web\/src\/hooks\/useUserBooks\.ts$/,
      /^apps\/web\/src\/features\/books\/detail\/api\/userBookApi\.ts$/,
    ],
    impacts: [
      "HomePage (나의 독서, 나의 서재, 필터·무한스크롤)",
      "StatsPage (평점·월별·장르 통계)",
    ],
    checks: [
      "책 등록·상태 변경·삭제 후 /home 및 /stats 캐시 즉시 동기화",
      "books.kdc_code/genre 컬럼 미생성 DB에서도 폴백 쿼리 정상 동작",
    ],
  },
  {
    id: "auth-routing",
    title: "인증 · 라우팅 · 가드",
    runModalTest: false,
    patterns: [
      /^apps\/web\/src\/features\/auth\//,
      /^apps\/web\/src\/(AuthGuard|GuestGuard|router)\.tsx$/,
      /^apps\/web\/src\/pages\/LandingPage\.tsx$/,
    ],
    impacts: [
      "비로그인 랜딩(/) 초기 페인트(LCP) 및 로그인 리다이렉트",
      "보호 라우트(/home, /search, /discover, /stats, /admin)",
    ],
    checks: [
      "비로그인 `/` 즉시 페인트 및 로그인 상태 `/` 깜빡임 없는 `/home` 이동",
      "로그아웃 시 React Query 캐시 초기화 확인",
    ],
  },
  {
    id: "header-layout",
    title: "공통 상단 헤더 · 레이아웃 · 디자인 토큰",
    runModalTest: false,
    patterns: [
      /^apps\/web\/src\/features\/home\/components\/HomeHeader\.tsx$/,
      /^apps\/web\/src\/layouts\//,
      /^apps\/web\/src\/index\.css$/,
    ],
    impacts: [
      "HomePage, DiscoverPage, StatsPage, AdminPage 상단 네비게이션",
      "라이트/다크 테마 전환 및 모바일 375px 레이아웃",
    ],
    checks: [
      "375px 모바일 폭에서 로고·3탭·프로필 버튼 겹침 및 가로 스크롤 0건",
      "라이트/다크 모드 대비 및 보더 일관성 확인",
    ],
  },
  {
    id: "search-nearby-library",
    title: "도서 검색 · 디바운스 · 근처 도서관",
    runModalTest: false,
    patterns: [
      /^apps\/web\/src\/features\/books\/search\//,
      /^apps\/web\/src\/pages\/SearchPage\.tsx$/,
      /^apps\/backend\/(bookSearchRoute|nearbyLibraryRoute)\.js$/,
    ],
    impacts: [
      "데스크톱 SearchWidget 인라인 드롭다운 / 모바일 /search 전용 페이지",
      "하이브리드 디바운스, 티어드 정렬, 근처 도서관 토글·패널",
    ],
    checks: [
      "한글 조합 중 깨진 자동 검색 미발생, Enter 0ms 즉시 검색",
      "`1984`, `듄4`, `해리포터` 검색 정렬 및 토글 OFF 시 위치 권한 미요청",
    ],
  },
  {
    id: "discover-genre",
    title: "추천·인기 도서 & KDC 장르",
    runModalTest: false,
    patterns: [
      /^apps\/backend\/discoverRoute\.js$/,
      /^apps\/web\/src\/features\/discover\//,
      /^apps\/web\/src\/pages\/DiscoverPage\.tsx$/,
      /^apps\/web\/src\/shared\/constants\/kdcGenres\.ts$/,
      /^apps\/web\/src\/features\/stats\/components\/GenreDistributionSection\.tsx$/,
    ],
    impacts: [
      "상단 추천 탭(/discover) 및 통계 장르 분포(/stats)",
      "책 등록 후 메타데이터 보강(POST /api/books/enrich)",
    ],
    checks: [
      "정보나루 미승인 시 샘플 폴백, 승인 시 실데이터 자동 전환",
      "/discover에서 서재 추가 시 홈·통계 반영 확인",
    ],
  },
  {
    id: "admin-ops",
    title: "어드민 대시보드 · 권한 · 운영 로그",
    runModalTest: false,
    patterns: [
      /^apps\/backend\/(adminRoute|opsLogStore)\.js$/,
      /^apps\/backend\/middleware\/requireAdmin\.js$/,
      /^apps\/web\/src\/features\/admin\//,
      /^apps\/web\/src\/pages\/AdminPage\.tsx$/,
    ],
    impacts: [
      "/admin 5개 탭 대시보드 및 /api/admin/* 권한 경계",
      "백엔드 5xx/429 자동 에러 로깅",
    ],
    checks: [
      "일반 계정 `/admin` 접근 시 403 차단 화면 확인",
      "사용자 목록에서 개인 메모(`notes_md`) 미노출 확인",
    ],
  },
  {
    id: "backend-config-build",
    title: "백엔드 공통 설정 · 빌드 · SEO",
    runModalTest: false,
    patterns: [
      /^apps\/backend\/server\.js$/,
      /^apps\/web\/vite\.config\.ts$/,
      /^apps\/web\/index\.html$/,
      /^apps\/web\/public\/robots\.txt$/,
      /^package\.json$/,
      /^pnpm-workspace\.yaml$/,
    ],
    impacts: [
      "배포 도메인(daily-booklog.cloud, vercel.app) CORS 및 전체 API 통신",
      "프로덕션 번들, preconnect 태그, SEO 메타",
    ],
    checks: [
      "CORS 프리플라이트(GET/POST/PATCH/DELETE/OPTIONS) 통과 확인",
      "`npm run build` 후 `dist/index.html` preconnect 및 robots.txt 확인",
    ],
  },
];

function getChangedFiles(baseRef, headRef) {
  try {
    const cmd =
      baseRef && headRef
        ? `git diff --name-only ${baseRef}...${headRef}`
        : "git diff --name-only HEAD";
    const out = execSync(cmd, { encoding: "utf8" }).trim();
    if (out) {
      return out.split(/\r?\n/).filter(Boolean);
    }
  } catch {
    // Fallback to last commit diff
  }

  try {
    const out = execSync("git diff --name-only HEAD~1..HEAD", {
      encoding: "utf8",
    }).trim();
    return out ? out.split(/\r?\n/).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function buildMarkdownReport(changedFiles, matchedRules, modalAffected) {
  const lines = [
    "<!-- booklog-impact-qa -->",
    "## BookLog 자동 영향도 분석 & 회귀 QA 체크리스트",
    "",
    `- **변경 파일 수**: ${changedFiles.length}개`,
    `- **도서 상세 모달 회귀 테스트 (\`npm run test:modal\`)**: ${modalAffected ? "**실행 대상 (자동 트리거)**" : "생략 (모달 관련 파일 미변경)"}`,
    "",
  ];

  if (matchedRules.length === 0) {
    lines.push(
      "핵심 공유 경계(IMPACT_MAP)에 해당하는 변경이 감지되지 않았습니다.",
    );
  } else {
    lines.push("### 감지된 영향 범위");
    lines.push("");
    for (const rule of matchedRules) {
      lines.push(`#### ${rule.title}`);
      lines.push(
        `- **변경 파일**: ${rule.files.map((f) => `\`${f}\``).join(", ")}`,
      );
      lines.push(`- **연쇄 영향**: ${rule.impacts.join(" / ")}`);
      lines.push("- **필수 회귀 QA 체크리스트**:");
      for (const check of rule.checks) {
        lines.push(`  - [ ] ${check}`);
      }
      lines.push("");
    }
  }

  return lines.join("\n");
}

function main() {
  const [, , baseRef, headRef] = process.argv;
  const changedFiles = getChangedFiles(baseRef, headRef);

  const matchedRules = [];
  for (const rule of IMPACT_RULES) {
    const files = changedFiles.filter((file) =>
      rule.patterns.some((pattern) => pattern.test(file)),
    );
    if (files.length > 0) {
      matchedRules.push({ ...rule, files });
    }
  }

  const modalAffected = matchedRules.some((r) => r.runModalTest);
  const report = buildMarkdownReport(changedFiles, matchedRules, modalAffected);

  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `modal_affected=${modalAffected ? "true" : "false"}\nchanged_count=${changedFiles.length}\n`,
    );
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report}\n`);
  }

  if (process.env.IMPACT_REPORT_FILE) {
    fs.writeFileSync(process.env.IMPACT_REPORT_FILE, report, "utf8");
  }

  console.log(report);
}

main();
