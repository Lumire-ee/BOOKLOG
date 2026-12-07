// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import {
  GUEST_BOOK_LIMIT,
  GUEST_STORAGE_KEY,
  addGuestBook,
  clearGuestData,
  createGuestFolder,
  deleteGuestBook,
  deleteGuestFolder,
  getGuestBookCount,
  getGuestBookDetail,
  getGuestBooks,
  getGuestFolders,
  hasGuestData,
  isGuestBookId,
  isGuestBookLimitError,
  isGuestFolderId,
  moveGuestBooks,
  renameGuestFolder,
  updateGuestBook,
} from "../../src/features/guest/lib/guestStorage";
import type { SearchBook } from "../../src/features/books/search/lib/types";

function makeSearchBook(index: number): SearchBook {
  return {
    title: `테스트 도서 ${index}`,
    author: `저자 ${index}`,
    image: `https://example.com/book-${index}.png`,
    publisher: "테스트출판사",
    isbn: `978890000000${index}`,
    pageCount: 200 + index * 10,
    source: "kakao",
  };
}

describe("guestStorage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("책을 추가·조회·수정·삭제하고 게스트 ID 접두사를 부여한다", () => {
    expect(hasGuestData()).toBe(false);
    expect(getGuestBookCount()).toBe(0);

    const added = addGuestBook(makeSearchBook(1));
    expect(added.isNew).toBe(true);
    expect(isGuestBookId(added.userBookId)).toBe(true);
    expect(hasGuestData()).toBe(true);
    expect(getGuestBookCount()).toBe(1);

    const detail = getGuestBookDetail(added.userBookId);
    expect(detail?.status).toBe("to_read");
    expect(detail?.book.title).toBe("테스트 도서 1");

    const updated = updateGuestBook(added.userBookId, {
      status: "reading",
      current_page: 80,
      rating: 4.5,
      notes_md: "인상 깊은 구절",
    });
    expect(updated.status).toBe("reading");
    expect(updated.current_page).toBe(80);
    expect(updated.rating).toBe(4.5);
    expect(updated.notes_md).toBe("인상 깊은 구절");

    deleteGuestBook(added.userBookId);
    expect(getGuestBookCount()).toBe(0);
    expect(getGuestBookDetail(added.userBookId)).toBeNull();
  });

  it("동일한 ISBN 또는 제목·저자의 책은 중복 추가하지 않고 한도를 소모하지 않는다", () => {
    const first = addGuestBook(makeSearchBook(1));
    const duplicate = addGuestBook(makeSearchBook(1));

    expect(duplicate.isNew).toBe(false);
    expect(duplicate.userBookId).toBe(first.userBookId);
    expect(getGuestBookCount()).toBe(1);
  });

  it(`최대 ${GUEST_BOOK_LIMIT}권 초과 등록 시 GuestBookLimitError를 발생시키고, 삭제 후 다시 등록할 수 있다`, () => {
    const ids: string[] = [];
    for (let i = 1; i <= GUEST_BOOK_LIMIT; i += 1) {
      ids.push(addGuestBook(makeSearchBook(i)).userBookId);
    }
    expect(getGuestBookCount()).toBe(GUEST_BOOK_LIMIT);

    let caught: unknown = null;
    try {
      addGuestBook(makeSearchBook(GUEST_BOOK_LIMIT + 1));
    } catch (error) {
      caught = error;
    }

    expect(isGuestBookLimitError(caught)).toBe(true);
    expect(getGuestBookCount()).toBe(GUEST_BOOK_LIMIT);

    deleteGuestBook(ids[0]);
    const next = addGuestBook(makeSearchBook(GUEST_BOOK_LIMIT + 1));
    expect(next.isNew).toBe(true);
    expect(getGuestBookCount()).toBe(GUEST_BOOK_LIMIT);
  });

  it("게스트 폴더 생성·이동·이름변경·삭제 및 전체 초기화를 지원한다", () => {
    const b1 = addGuestBook(makeSearchBook(1)).userBookId;
    const b2 = addGuestBook(makeSearchBook(2)).userBookId;

    const folderId = createGuestFolder({
      name: "SF 소설",
      userBookIds: [b1],
      coverUserBookId: b1,
    });
    expect(isGuestFolderId(folderId)).toBe(true);
    expect(getGuestFolders()).toHaveLength(1);
    expect(getGuestBookDetail(b1)?.folder_id).toBe(folderId);

    const moved = moveGuestBooks({
      userBookIds: [b2],
      targetFolderId: folderId,
    });
    expect(moved).toBe(1);
    expect(getGuestBookDetail(b2)?.folder_id).toBe(folderId);

    renameGuestFolder({ folderId, name: "아끼는 책" });
    expect(getGuestFolders()[0]?.name).toBe("아끼는 책");

    deleteGuestFolder({ folderId, deleteBooks: false });
    expect(getGuestFolders()).toHaveLength(0);
    expect(getGuestBooks()).toHaveLength(2);
    expect(getGuestBookDetail(b1)?.folder_id).toBeNull();

    clearGuestData();
    expect(window.localStorage.getItem(GUEST_STORAGE_KEY)).toBeNull();
    expect(hasGuestData()).toBe(false);
  });
});
