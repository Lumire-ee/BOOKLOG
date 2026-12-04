import type { Page } from "@playwright/test";

const MOCK_PNG_BUFFER = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

export const MOCK_USER_ID = "00000000-0000-0000-0000-000000000001";

export type MockUserBookRecord = {
  id: string;
  user_id: string;
  book_id: string;
  folder_id: string | null;
  status: "to_read" | "reading" | "completed" | "quit";
  start_date: string | null;
  end_date: string | null;
  current_page: number | null;
  page_count_override: number | null;
  rating: number | null;
  notes_md: string | null;
  created_at: string;
  updated_at: string;
  book: {
    id: string;
    isbn: string;
    title: string;
    author: string;
    thumbnail: string;
    publisher: string;
    page_count: number | null;
    kdc_code: string | null;
    genre: string | null;
    created_at: string;
  };
};

export function createSampleUserBook(
  overrides: Partial<MockUserBookRecord> = {},
): MockUserBookRecord {
  return {
    id: "00000000-0000-0000-0000-000000000099",
    user_id: MOCK_USER_ID,
    book_id: "00000000-0000-0000-0000-000000000199",
    folder_id: null,
    status: "reading",
    start_date: "2026-11-01",
    end_date: null,
    current_page: 120,
    page_count_override: null,
    rating: 4,
    notes_md: "기존 메모입니다.",
    created_at: "2026-11-01T00:00:00.000Z",
    updated_at: "2026-11-01T00:00:00.000Z",
    book: {
      id: "00000000-0000-0000-0000-000000000199",
      isbn: "9788937460777",
      title: "1984",
      author: "조지 오웰",
      thumbnail: "https://example.com/1984.png",
      publisher: "민음사",
      page_count: 320,
      kdc_code: "843",
      genre: "문학",
      created_at: "2026-11-01T00:00:00.000Z",
    },
    ...overrides,
  };
}

export async function installBookLogMocks(
  page: Page,
  options: {
    initialBooks?: MockUserBookRecord[];
    authenticated?: boolean;
  } = {},
) {
  const { initialBooks = [], authenticated = true } = options;
  const db = new Map<string, MockUserBookRecord>();
  for (const item of initialBooks) {
    db.set(item.id, structuredClone(item));
  }

  let seq = 1;
  const patchLog: Array<{ id: string; body: Record<string, unknown> }> = [];
  const deleteLog: string[] = [];

  if (authenticated) {
    const mockSession = {
      access_token: "mock-e2e-access-token",
      token_type: "bearer",
      expires_in: 86400,
      expires_at: Math.floor(Date.now() / 1000) + 86400,
      refresh_token: "mock-e2e-refresh-token",
      user: {
        id: MOCK_USER_ID,
        aud: "authenticated",
        role: "authenticated",
        email: "e2e-tester@booklog.local",
        email_confirmed_at: "2026-01-01T00:00:00.000Z",
        app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: { full_name: "E2E테스터" },
        created_at: "2026-01-01T00:00:00.000Z",
      },
    };

    await page.addInitScript((session) => {
      const storageKey = "sb-uknebdjdvafxlpzrnlrh-auth-token";
      window.localStorage.setItem(storageKey, JSON.stringify(session));
    }, mockSession);
  }

  await page.route("**/auth/v1/user**", async (route) => {
    if (!authenticated) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ error: "unauthorized" }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: MOCK_USER_ID,
        aud: "authenticated",
        role: "authenticated",
        email: "e2e-tester@booklog.local",
        app_metadata: { provider: "email", providers: ["email"] },
        user_metadata: { full_name: "E2E테스터" },
      }),
    });
  });

  await page.route("**/rest/v1/profiles**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ nickname: "E2E테스터" }),
    });
  });

  await page.route("**/rest/v1/library_folders**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([]),
    });
  });

  await page.route("**/rest/v1/rpc/add_book_to_user**", async (route) => {
    const body = (route.request().postDataJSON() ?? {}) as Record<
      string,
      unknown
    >;
    const newId = `00000000-0000-0000-0000-00000000020${seq++}`;
    const record = createSampleUserBook({
      id: newId,
      book_id: `book-${newId}`,
      status: "to_read",
      start_date: null,
      end_date: null,
      current_page: null,
      rating: null,
      notes_md: null,
      book: {
        id: `book-${newId}`,
        isbn: String(body.p_isbn ?? "9788937460777"),
        title: String(body.p_title ?? "1984"),
        author: String(body.p_author ?? "조지 오웰"),
        thumbnail: String(body.p_thumbnail ?? "https://example.com/1984.png"),
        publisher: String(body.p_publisher ?? "민음사"),
        page_count:
          typeof body.p_page_count === "number" ? body.p_page_count : 320,
        kdc_code: "843",
        genre: "문학",
        created_at: new Date().toISOString(),
      },
    });
    db.set(newId, record);

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ userBookId: newId, isNew: true }),
    });
  });

  await page.route("**/rest/v1/user_books**", async (route) => {
    const method = route.request().method();
    const url = new URL(route.request().url());

    if (method === "DELETE") {
      const idParam = url.searchParams.get("id") ?? "";
      const targetId = idParam.replace(/^eq\./, "");
      if (targetId && db.has(targetId)) {
        db.delete(targetId);
        deleteLog.push(targetId);
      }
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(Array.from(db.values())),
    });
  });

  await page.route("**/api/user-books/*", async (route) => {
    const method = route.request().method();
    const url = new URL(route.request().url());
    const id = decodeURIComponent(url.pathname.split("/").pop() ?? "");
    const existing = db.get(id);

    if (method === "GET") {
      if (!existing) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "Not found" }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(existing),
      });
      return;
    }

    if (method === "PATCH") {
      const patch = (route.request().postDataJSON() ?? {}) as Record<
        string,
        unknown
      >;
      if (!existing) {
        await route.fulfill({ status: 404, body: "{}" });
        return;
      }
      const updated: MockUserBookRecord = {
        ...existing,
        ...patch,
        updated_at: new Date().toISOString(),
      };
      db.set(id, updated);
      patchLog.push({ id, body: patch });
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(updated),
      });
      return;
    }

    if (method === "DELETE") {
      db.delete(id);
      deleteLog.push(id);
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/books/popular**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        mode: "demo",
        items: [
          {
            title: "1984",
            author: "조지 오웰",
            publisher: "민음사",
            isbn: "9788937460777",
            thumbnail: "https://example.com/1984.png",
            kdcCode: "8",
            genre: "문학",
            loanCount: 320,
            rank: 1,
          },
        ],
      }),
    });
  });

  await page.route("**/api/books/recommended**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ mode: "demo", items: [] }),
    });
  });

  await page.route("**/api/books/genres**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ mode: "demo", genres: {} }),
    });
  });

  await page.route("**/api/books/enrich**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true }),
    });
  });

  await page.route("https://www.googleapis.com/books/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ items: [] }),
    });
  });

  await page.route("**/api/books?*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        total: 1,
        items: [
          {
            title: "1984",
            author: "조지 오웰",
            publisher: "민음사",
            isbn: "9788937460777",
            image: "https://example.com/1984.png",
            pageCount: 320,
            description: "디스토피아 고전 소설",
            source: "kakao",
            sourceRank: 1,
          },
        ],
      }),
    });
  });

  await page.route("**/api/auth/**", async (route) => {
    await route.fulfill({
      status: 204,
      body: "",
    });
  });

  await page.route("**/api/admin/**", async (route) => {
    await route.fulfill({
      status: 403,
      contentType: "application/json",
      body: JSON.stringify({
        code: "admin_required",
        error: "관리자 권한이 필요합니다.",
      }),
    });
  });

  await page.route("**/api/thumb**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      body: MOCK_PNG_BUFFER,
    });
  });

  await page.route("https://example.com/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "image/png",
      body: MOCK_PNG_BUFFER,
    });
  });

  return { db, patchLog, deleteLog };
}
