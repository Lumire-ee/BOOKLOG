import { test as setup } from "@playwright/test";
import { resetTestAccountData } from "../helpers/testAccount";

setup("테스트 시작 전 테스트 계정 소유 도서·폴더 데이터 초기화", async () => {
  const didReset = await resetTestAccountData();
  if (didReset) {
    console.log(
      "✔ [setup-reset] 테스트 계정(user_books, library_folders) 초기화 완료",
    );
  } else {
    console.log(
      "ℹ [setup-reset] 실제 테스트 계정 환경변수 미설정 — Mock 모드로 진행",
    );
  }
});
