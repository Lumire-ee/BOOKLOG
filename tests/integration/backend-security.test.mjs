import test from "node:test";
import assert from "node:assert/strict";
import {
  createRouteTestServer,
  withEnv,
  withMockedFetch,
} from "../helpers/backendHarness.mjs";
import { requireAdmin } from "../../apps/backend/middleware/requireAdmin.js";
import {
  clearHiresThumbCache,
  thumbRoute,
} from "../../apps/backend/thumbRoute.js";
import {
  clearNearbyCache,
  nearbyLibraryRoute,
} from "../../apps/backend/nearbyLibraryRoute.js";
import {
  AUTH_COOKIE_NAME,
  authCookieRoute,
  decryptRefreshToken,
  encryptRefreshToken,
} from "../../apps/backend/authCookieRoute.js";
import { adminRoute } from "../../apps/backend/adminRoute.js";
import {
  clearDiscoverCache,
  discoverRoute,
} from "../../apps/backend/discoverRoute.js";
import { clearPageCountCache } from "../../apps/backend/pageCountLookup.js";

test("requireAdmin middleware", async (t) => {
  let currentUser = null;
  const server = await createRouteTestServer((app) => {
    app.use((req, _res, next) => {
      req.user = currentUser;
      next();
    });
    app.get("/admin/ping", requireAdmin, (_req, res) => {
      res.json({ ok: true });
    });
  });

  t.after(async () => {
    await server.close();
  });

  await t.test("일반 유저는 403 admin_required를 반환한다", async () => {
    await withEnv({ ADMIN_EMAILS: "owner@booklog.dev" }, async () => {
      currentUser = {
        id: "user-1",
        email: "reader@booklog.dev",
        app_metadata: {},
      };
      const res = await server.request("/admin/ping");
      assert.equal(res.status, 403);
      assert.equal(res.json?.code, "admin_required");
    });
  });

  await t.test("app_metadata.role === 'admin'이면 200을 반환한다", async () => {
    await withEnv({ ADMIN_EMAILS: undefined }, async () => {
      currentUser = {
        id: "admin-1",
        email: "role-admin@booklog.dev",
        app_metadata: { role: "admin" },
      };
      const res = await server.request("/admin/ping");
      assert.equal(res.status, 200);
      assert.deepEqual(res.json, { ok: true });
    });
  });

  await t.test(
    "ADMIN_EMAILS 대소문자와 공백을 무시하고 매칭해 200을 반환한다",
    async () => {
      await withEnv(
        { ADMIN_EMAILS: "  First@Example.com ,  ADMIN@BookLog.DEV  " },
        async () => {
          currentUser = {
            id: "admin-2",
            email: "  admin@booklog.dev ",
            app_metadata: {},
          };
          const res = await server.request("/admin/ping");
          assert.equal(res.status, 200);
          assert.deepEqual(res.json, { ok: true });
        },
      );
    },
  );
});

test("thumbRoute security & backward compatibility", async (t) => {
  const server = await createRouteTestServer((app) => {
    app.use("/api", thumbRoute);
  });

  t.after(async () => {
    await server.close();
  });

  await t.test("src 누락 시 400을 반환한다", async () => {
    const res = await server.request("/api/thumb");
    assert.equal(res.status, 400);
    assert.equal(res.json?.code, "invalid_src");
  });

  await t.test("허용 외 호스트(SSRF)는 400으로 차단한다", async () => {
    const src = encodeURIComponent("https://evil.example.com/a.jpg");
    const res = await server.request(`/api/thumb?src=${src}`);
    assert.equal(res.status, 400);
    assert.equal(res.json?.code, "invalid_src");
  });

  await t.test("포트가 포함된 URL은 400으로 차단한다", async () => {
    const src = encodeURIComponent("https://kakaocdn.net:8443/a.jpg");
    const res = await server.request(`/api/thumb?src=${src}`);
    assert.equal(res.status, 400);
    assert.equal(res.json?.code, "invalid_src");
  });

  await t.test(
    "자체 SUPABASE_URL 공개 Storage URL은 302 리다이렉트로 통과한다",
    async () => {
      const ownSupabaseUrl = "https://demo-project.supabase.co";
      const storagePublicUrl = `${ownSupabaseUrl}/storage/v1/object/public/thumbnails/thumb/abc123`;

      await withEnv({ SUPABASE_URL: ownSupabaseUrl }, async () => {
        const res = await server.request(
          `/api/thumb?src=${encodeURIComponent(storagePublicUrl)}`,
          { redirect: "manual" },
        );
        assert.equal(res.status, 302);
        assert.equal(res.headers.get("location"), storagePublicUrl);
      });
    },
  );

  await t.test(
    "GET /api/thumb/hires는 잘못된 ISBN에 400 invalid_isbn을 반환한다",
    async () => {
      const res = await server.request("/api/thumb/hires?isbn=1234");
      assert.equal(res.status, 400);
      assert.equal(res.json?.code, "invalid_isbn");
    },
  );

  await t.test(
    "GET /api/thumb/hires는 KAKAO_REST_API_KEY 미설정 시 { image: null }을 반환한다",
    async () => {
      clearHiresThumbCache();
      await withEnv({ KAKAO_REST_API_KEY: undefined }, async () => {
        const res = await server.request("/api/thumb/hires?isbn=9788934972464");
        assert.equal(res.status, 200);
        assert.deepEqual(res.json, { image: null });
      });
    },
  );

  await t.test(
    "GET /api/thumb/hires는 Kakao API 썸네일을 R480x720.q90으로 업그레이드하고 캐시한다",
    async () => {
      clearHiresThumbCache();
      let fetchCalls = 0;

      await withEnv({ KAKAO_REST_API_KEY: "test-kakao-key" }, async () => {
        await withMockedFetch(
          async (url, init) => {
            fetchCalls += 1;
            assert.match(url, /dapi\.kakao\.com\/v3\/search\/book/);
            assert.ok(init?.signal, "AbortSignal.timeout must be provided");
            return new Response(
              JSON.stringify({
                documents: [
                  {
                    thumbnail:
                      "https://search1.kakaocdn.net/thumb/R120x174.q85/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F999",
                  },
                ],
              }),
              {
                status: 200,
                headers: { "content-type": "application/json" },
              },
            );
          },
          async () => {
            const first = await server.request(
              "/api/thumb/hires?isbn=9788934972464",
            );
            assert.equal(first.status, 200);
            assert.equal(
              first.json?.image,
              "https://search1.kakaocdn.net/thumb/R480x720.q90/?fname=http%3A%2F%2Ft1.daumcdn.net%2Flbook%2Fimage%2F999",
            );

            const second = await server.request(
              "/api/thumb/hires?isbn=9788934972464",
            );
            assert.equal(second.status, 200);
            assert.equal(second.json?.image, first.json?.image);
            assert.equal(fetchCalls, 1);
          },
        );
      });
    },
  );
});

test("nearbyLibraryRoute validation, demo mode & error propagation", async (t) => {
  const server = await createRouteTestServer((app) => {
    app.use("/api", nearbyLibraryRoute);
  });

  t.after(async () => {
    clearNearbyCache();
    await server.close();
  });

  await t.test("잘못된 ISBN은 400 invalid_isbn을 반환한다", async () => {
    const res = await server.request(
      "/api/libraries/nearby?isbn=12345&lat=37.5665&lng=126.978",
    );
    assert.equal(res.status, 400);
    assert.equal(res.json?.code, "invalid_isbn");
  });

  await t.test("잘못된 좌표는 400 invalid_coordinates를 반환한다", async () => {
    const res = await server.request(
      "/api/libraries/nearby?isbn=9788936434120&lat=95&lng=126.978",
    );
    assert.equal(res.status, 400);
    assert.equal(res.json?.code, "invalid_coordinates");
  });

  await t.test(
    "DATA4LIBRARY_API_KEY 미설정 시 demo 모드와 radiusKm=1 반경 필터가 동작한다",
    async () => {
      clearNearbyCache();
      await withEnv(
        { DATA4LIBRARY_API_KEY: undefined, KAKAO_REST_API_KEY: undefined },
        async () => {
          const res = await server.request(
            "/api/libraries/nearby?isbn=9788936434120&lat=37.5665&lng=126.978&radiusKm=1",
          );
          assert.equal(res.status, 200);
          assert.equal(res.json?.mode, "demo");
          assert.ok(Array.isArray(res.json?.libraries));
          assert.ok(
            res.json.libraries.length > 0 && res.json.libraries.length < 5,
            `expected radiusKm=1 to filter demo libraries, got ${res.json.libraries.length}`,
          );
          for (const lib of res.json.libraries) {
            assert.ok(
              lib.distanceMeters <= 1000,
              `expected distanceMeters <= 1000, got ${lib.distanceMeters}`,
            );
          }
        },
      );
    },
  );

  await t.test(
    "DATA4LIBRARY_API_KEY 설정 + 정보나루 vitalizationErr 응답 시 502와 에러 메시지를 전파한다",
    async () => {
      clearNearbyCache();
      const upstreamErrMsg = "인증키가 활성화되지 않았습니다.";

      await withEnv(
        {
          DATA4LIBRARY_API_KEY: "test-auth-key",
          KAKAO_REST_API_KEY: undefined,
        },
        async () => {
          await withMockedFetch(
            async (url) => {
              assert.match(url, /data4library\.kr\/api\/libSrchByBook/);
              return new Response(
                JSON.stringify({
                  response: {
                    error: upstreamErrMsg,
                    errCode: "vitalizationErr",
                  },
                }),
                {
                  status: 200,
                  headers: { "content-type": "application/json" },
                },
              );
            },
            async () => {
              const res = await server.request(
                "/api/libraries/nearby?isbn=9788936434120&lat=37.5665&lng=126.978",
              );
              assert.equal(res.status, 502);
              assert.equal(res.json?.code, "vitalizationErr");
              assert.ok(
                typeof res.json?.error === "string" &&
                  res.json.error.includes(upstreamErrMsg),
                `expected error message to include upstream detail, got: ${res.json?.error}`,
              );
            },
          );
        },
      );
    },
  );
});

test("authCookieRoute HttpOnly 세션 쿠키 보안 및 복원", async (t) => {
  const server = await createRouteTestServer((app) => {
    app.use("/api", authCookieRoute);
  });

  t.after(async () => {
    await server.close();
  });

  await t.test(
    "CSRF 헤더(X-BookLog-Auth-Request: 1) 누락 시 403 csrf_header_required로 차단한다",
    async () => {
      for (const path of [
        "/api/auth/session",
        "/api/auth/refresh",
        "/api/auth/logout",
      ]) {
        const res = await server.request(path, { method: "POST" });
        assert.equal(res.status, 403);
        assert.equal(res.json?.code, "csrf_header_required");
        assert.equal(res.headers.get("cache-control"), "no-store");
      }
    },
  );

  await t.test(
    "POST /api/auth/session은 Bearer 토큰 없이 호출 시 401을 반환한다",
    async () => {
      const res = await server.request("/api/auth/session", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-BookLog-Auth-Request": "1",
        },
        body: JSON.stringify({ refreshToken: "dummy-rt" }),
      });
      assert.equal(res.status, 401);
      assert.equal(res.json?.code, "missing_bearer_token");
    },
  );

  await t.test(
    "암호화된 HttpOnly 쿠키로 POST /api/auth/refresh 호출 시 새 토큰을 반환하고 쿠키를 회전한다",
    async () => {
      await withEnv(
        {
          AUTH_COOKIE_SECRET: "test-cookie-secret-key-for-unit-test",
          SUPABASE_URL: "https://example.supabase.co",
          SUPABASE_ANON_KEY: "test-anon-key",
        },
        async () => {
          const encrypted = encryptRefreshToken("initial-refresh-token");
          assert.equal(decryptRefreshToken(encrypted), "initial-refresh-token");
          assert.equal(decryptRefreshToken(`${encrypted}tampered`), null);

          await withMockedFetch(
            async (url, init) => {
              assert.equal(
                url,
                "https://example.supabase.co/auth/v1/token?grant_type=refresh_token",
              );
              const body = JSON.parse(String(init?.body ?? "{}"));
              assert.equal(body.refresh_token, "initial-refresh-token");
              return new Response(
                JSON.stringify({
                  access_token: "new-access-token",
                  refresh_token: "rotated-refresh-token",
                }),
                {
                  status: 200,
                  headers: { "content-type": "application/json" },
                },
              );
            },
            async () => {
              const res = await server.request("/api/auth/refresh", {
                method: "POST",
                headers: {
                  "X-BookLog-Auth-Request": "1",
                  Cookie: `${AUTH_COOKIE_NAME}=${encodeURIComponent(encrypted)}`,
                },
              });
              assert.equal(res.status, 200);
              assert.equal(res.json?.access_token, "new-access-token");
              assert.equal(res.json?.refresh_token, "rotated-refresh-token");
              const setCookie = res.headers.get("set-cookie") ?? "";
              assert.match(setCookie, /booklog_rt=/);
              assert.match(setCookie, /HttpOnly/);
              assert.match(setCookie, /Path=\/api\/auth/);
              assert.match(setCookie, /SameSite=Lax/);
            },
          );
        },
      );
    },
  );

  await t.test(
    "POST /api/auth/logout은 Max-Age=0으로 세션 쿠키를 즉시 삭제한다",
    async () => {
      const res = await server.request("/api/auth/logout", {
        method: "POST",
        headers: {
          "X-BookLog-Auth-Request": "1",
        },
      });
      assert.equal(res.status, 204);
      const setCookie = res.headers.get("set-cookie") ?? "";
      assert.match(setCookie, /booklog_rt=;/);
      assert.match(setCookie, /Max-Age=0/);
      assert.match(setCookie, /HttpOnly/);
    },
  );
});

test("discoverRoute POST /api/books/enrich page_count 자동 보강", async (t) => {
  const server = await createRouteTestServer((app) => {
    app.use("/api", discoverRoute);
  });

  t.after(async () => {
    clearDiscoverCache();
    clearPageCountCache();
    await server.close();
  });

  await t.test(
    "books.page_count가 null이면 외부 API로 쪽수를 조회해 채운다",
    async () => {
      clearDiscoverCache();
      clearPageCountCache();
      let patchedBody = null;
      let externalLookupCount = 0;

      await withEnv(
        {
          SUPABASE_URL: "https://mock-supabase.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "mock-service-role-key",
          NL_SEOJI_API_KEY: "test-nl-key",
        },
        async () => {
          await withMockedFetch(
            async (url, init) => {
              if (url.includes("/auth/v1/user")) {
                return new Response(
                  JSON.stringify({
                    id: "user-enrich-1",
                    email: "reader@booklog.dev",
                    app_metadata: {},
                  }),
                  {
                    status: 200,
                    headers: { "content-type": "application/json" },
                  },
                );
              }
              if (url.includes("/rest/v1/user_books")) {
                return new Response(
                  JSON.stringify({
                    book_id: "book-null-page",
                    book: {
                      id: "book-null-page",
                      isbn: "9788937460777",
                      page_count: null,
                    },
                  }),
                  {
                    status: 200,
                    headers: { "content-type": "application/json" },
                  },
                );
              }
              if (
                url.includes("/rest/v1/books") &&
                init?.method?.toUpperCase() === "PATCH"
              ) {
                patchedBody = JSON.parse(String(init.body ?? "{}"));
                assert.match(url, /page_count=is\.null/);
                return new Response(null, { status: 204 });
              }
              if (url.includes("nl.go.kr/seoji/SearchApi.do")) {
                externalLookupCount += 1;
                return new Response(
                  JSON.stringify({ docs: [{ PAGE: "344 p." }] }),
                  {
                    status: 200,
                    headers: { "content-type": "application/json" },
                  },
                );
              }
              return new Response(JSON.stringify({}), { status: 404 });
            },
            async () => {
              const res = await server.request("/api/books/enrich", {
                method: "POST",
                headers: {
                  Authorization: "Bearer enrich-null-token",
                },
                body: {
                  userBookId: "ub-null-1",
                  isbn: "9788937460777",
                },
              });

              assert.equal(res.status, 200);
              assert.equal(res.json?.ok, true);
              assert.equal(res.json?.updated, true);
              assert.equal(res.json?.pageCount, 344);
              assert.equal(res.json?.pageCountSource, "nl_seoji");
              assert.deepEqual(patchedBody, { page_count: 344 });
              assert.equal(externalLookupCount, 1);
            },
          );
        },
      );
    },
  );

  await t.test(
    "books.page_count가 이미 있으면 외부 API를 호출하지 않고 덮어쓰지 않는다",
    async () => {
      clearDiscoverCache();
      clearPageCountCache();
      let patchCalled = false;
      let externalCalled = false;

      await withEnv(
        {
          SUPABASE_URL: "https://mock-supabase.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "mock-service-role-key",
          NL_SEOJI_API_KEY: "test-nl-key",
        },
        async () => {
          await withMockedFetch(
            async (url, init) => {
              if (url.includes("/auth/v1/user")) {
                return new Response(
                  JSON.stringify({
                    id: "user-enrich-2",
                    email: "reader2@booklog.dev",
                    app_metadata: {},
                  }),
                  {
                    status: 200,
                    headers: { "content-type": "application/json" },
                  },
                );
              }
              if (url.includes("/rest/v1/user_books")) {
                return new Response(
                  JSON.stringify({
                    book_id: "book-existing-page",
                    book: {
                      id: "book-existing-page",
                      isbn: "9788937460777",
                      page_count: 320,
                    },
                  }),
                  {
                    status: 200,
                    headers: { "content-type": "application/json" },
                  },
                );
              }
              if (
                url.includes("/rest/v1/books") &&
                init?.method?.toUpperCase() === "PATCH"
              ) {
                patchCalled = true;
                return new Response(null, { status: 204 });
              }
              if (
                url.includes("nl.go.kr") ||
                url.includes("googleapis.com") ||
                url.includes("openlibrary.org")
              ) {
                externalCalled = true;
              }
              return new Response(JSON.stringify({}), { status: 404 });
            },
            async () => {
              const res = await server.request("/api/books/enrich", {
                method: "POST",
                headers: {
                  Authorization: "Bearer enrich-existing-token",
                },
                body: {
                  userBookId: "ub-existing-1",
                  isbn: "9788937460777",
                },
              });

              assert.equal(res.status, 200);
              assert.equal(res.json?.ok, true);
              assert.equal(res.json?.updated, false);
              assert.equal(res.json?.pageCount, 320);
              assert.equal(patchCalled, false);
              assert.equal(externalCalled, false);
            },
          );
        },
      );
    },
  );
});

test("adminRoute POST /api/admin/books/backfill-page-count 권한 및 배치 보강", async (t) => {
  const server = await createRouteTestServer((app) => {
    app.use("/api", adminRoute);
  });

  t.after(async () => {
    clearPageCountCache();
    await server.close();
  });

  await t.test("일반 유저 호출 시 403 admin_required를 반환한다", async () => {
    await withEnv(
      {
        SUPABASE_URL: "https://mock-supabase.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "mock-service-role-key",
        ADMIN_EMAILS: "owner@booklog.dev",
      },
      async () => {
        await withMockedFetch(
          async (url) => {
            if (url.includes("/auth/v1/user")) {
              return new Response(
                JSON.stringify({
                  id: "regular-user",
                  email: "reader@booklog.dev",
                  app_metadata: {},
                }),
                {
                  status: 200,
                  headers: { "content-type": "application/json" },
                },
              );
            }
            return new Response(JSON.stringify({}), { status: 404 });
          },
          async () => {
            const res = await server.request(
              "/api/admin/books/backfill-page-count",
              {
                method: "POST",
                headers: {
                  Authorization: "Bearer user-backfill-token",
                },
                body: { limit: 10 },
              },
            );
            assert.equal(res.status, 403);
            assert.equal(res.json?.code, "admin_required");
          },
        );
      },
    );
  });

  await t.test(
    "관리자 호출 시 page_count가 null인 도서들을 배치 조회·업데이트한다",
    async () => {
      clearPageCountCache();
      const updatedBooks = [];

      await withEnv(
        {
          SUPABASE_URL: "https://mock-supabase.supabase.co",
          SUPABASE_SERVICE_ROLE_KEY: "mock-service-role-key",
          ADMIN_EMAILS: "owner@booklog.dev",
          NL_SEOJI_API_KEY: "test-nl-key",
        },
        async () => {
          await withMockedFetch(
            async (url, init) => {
              if (url.includes("/auth/v1/user")) {
                return new Response(
                  JSON.stringify({
                    id: "admin-user",
                    email: "owner@booklog.dev",
                    app_metadata: { role: "admin" },
                  }),
                  {
                    status: 200,
                    headers: { "content-type": "application/json" },
                  },
                );
              }
              if (
                url.includes("/rest/v1/books") &&
                (!init?.method || init.method.toUpperCase() === "GET")
              ) {
                return new Response(
                  JSON.stringify([
                    {
                      id: "book-1",
                      isbn: "9788937460777",
                      title: "동물농장",
                      page_count: null,
                    },
                    {
                      id: "book-2",
                      isbn: "9780000000000",
                      title: "미확인 도서",
                      page_count: null,
                    },
                  ]),
                  {
                    status: 200,
                    headers: { "content-type": "application/json" },
                  },
                );
              }
              if (
                url.includes("/rest/v1/books") &&
                init?.method?.toUpperCase() === "PATCH"
              ) {
                updatedBooks.push({
                  url,
                  body: JSON.parse(String(init.body ?? "{}")),
                });
                return new Response(null, { status: 204 });
              }
              if (url.includes("nl.go.kr/seoji/SearchApi.do")) {
                if (url.includes("isbn=9788937460777")) {
                  return new Response(
                    JSON.stringify({ docs: [{ PAGE: "184쪽" }] }),
                    {
                      status: 200,
                      headers: { "content-type": "application/json" },
                    },
                  );
                }
                return new Response(JSON.stringify({ docs: [] }), {
                  status: 200,
                  headers: { "content-type": "application/json" },
                });
              }
              return new Response(JSON.stringify({}), { status: 404 });
            },
            async () => {
              const res = await server.request(
                "/api/admin/books/backfill-page-count",
                {
                  method: "POST",
                  headers: {
                    Authorization: "Bearer admin-backfill-token",
                  },
                  body: { limit: 10 },
                },
              );

              assert.equal(res.status, 200);
              assert.equal(res.json?.ok, true);
              assert.equal(res.json?.processed, 2);
              assert.equal(res.json?.updated, 1);
              assert.equal(res.json?.skipped, 1);
              assert.equal(updatedBooks.length, 1);
              assert.deepEqual(updatedBooks[0]?.body, { page_count: 184 });
            },
          );
        },
      );
    },
  );
});
