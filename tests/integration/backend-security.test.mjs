import test from "node:test";
import assert from "node:assert/strict";
import {
  createRouteTestServer,
  withEnv,
  withMockedFetch,
} from "../helpers/backendHarness.mjs";
import { requireAdmin } from "../../backend/middleware/requireAdmin.js";
import { thumbRoute } from "../../backend/thumbRoute.js";
import {
  clearNearbyCache,
  nearbyLibraryRoute,
} from "../../backend/nearbyLibraryRoute.js";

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
