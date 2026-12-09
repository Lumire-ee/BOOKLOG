import path from "path";
import { fileURLToPath } from "url";

import express from "express";
import cors from "cors";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, ".env") });

const DEFAULT_ALLOWED_ORIGINS = [
  "https://daily-booklog.cloud",
  "https://www.daily-booklog.cloud",
  "https://daily-booklog.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
];
const VERCEL_PREVIEW_PATTERN =
  /^https:\/\/daily-booklog-[a-z0-9-]+\.vercel\.app$/;

function parseAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS?.trim();
  if (!raw) {
    return new Set(DEFAULT_ALLOWED_ORIGINS);
  }
  return new Set(
    raw
      .split(",")
      .map((origin) => origin.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  );
}

const allowedOrigins = parseAllowedOrigins();

const app = express();
app.disable("x-powered-by");

// 기본 보안 응답 헤더
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      // 서버 간 호출·헬스체크·직접 이미지 요청(Origin 헤더 없음) 허용
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalized = origin.replace(/\/+$/, "");
      if (
        allowedOrigins.has(normalized) ||
        VERCEL_PREVIEW_PATTERN.test(normalized)
      ) {
        callback(null, true);
        return;
      }
      callback(
        Object.assign(new Error("CORS origin not allowed"), { status: 403 }),
      );
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-BookLog-Auth-Request"],
    credentials: true,
  }),
);

app.use(express.json({ limit: "256kb" }));

const { recordErrorLog } = await import("./opsLogStore.js");
const { recordRouteRequest } = await import("./apiMetricsStore.js");

// API 요청 실시간 메트릭 및 5xx / 429 응답 자동 장애 로그 기록
app.use((req, res, next) => {
  const startedAt = Date.now();
  res.on("finish", () => {
    const pathOnly = (req.originalUrl || req.url || "").split("?")[0];
    recordRouteRequest({
      method: req.method,
      path: pathOnly,
      status: res.statusCode,
      latencyMs: Date.now() - startedAt,
    });
    if (res.locals?._errorLogged) return;
    if (res.statusCode >= 500 || res.statusCode === 429) {
      recordErrorLog({
        method: req.method,
        path: pathOnly,
        status: res.statusCode,
        code: res.statusCode === 429 ? "rate_limited" : "http_error",
        message: res.statusMessage || `HTTP ${res.statusCode}`,
      });
    }
  });
  next();
});

app.get("/healthz", (_req, res) => {
  res.status(200).json({
    ok: true,
    service: "booklog-api",
    timestamp: new Date().toISOString(),
  });
});

const { thumbRoute } = await import("./thumbRoute.js");
const { userBookRoute } = await import("./userBookRoute.js");
const { accountRoute } = await import("./accountRoute.js");
const { bookSearchRoute } = await import("./bookSearchRoute.js");
const { nearbyLibraryRoute } = await import("./nearbyLibraryRoute.js");
const { discoverRoute, scheduleDiscoverWarmup } =
  await import("./discoverRoute.js");
const { adminRoute } = await import("./adminRoute.js");
const { authCookieRoute } = await import("./authCookieRoute.js");

app.use("/api", thumbRoute);
app.use("/api", userBookRoute);
app.use("/api", accountRoute);
app.use("/api", bookSearchRoute);
app.use("/api", nearbyLibraryRoute);
app.use("/api", discoverRoute);
app.use("/api", adminRoute);
app.use("/api", authCookieRoute);

app.use((_req, res) => {
  res.status(404).json({ code: "not_found", error: "Not found" });
});

// Express 5 전역 JSON 에러 핸들러
app.use((err, req, res, _next) => {
  const status = typeof err?.status === "number" ? err.status : 500;
  if (status >= 500) {
    console.error("[server] Unhandled error:", err);
  }
  if (status >= 500 || status === 429) {
    res.locals._errorLogged = true;
    recordErrorLog({
      method: req.method,
      path: (req.originalUrl || req.url || "").split("?")[0],
      status,
      code: err?.code || (status === 429 ? "rate_limited" : "unhandled_error"),
      message: err?.message || "Internal server error",
    });
  }
  const message =
    status >= 500 ? "Internal server error" : err?.message || "Request failed";
  res.status(status).json({
    code: status === 403 ? "cors_forbidden" : "request_error",
    error: message,
  });
});

const PORT = Number(process.env.PORT ?? 5000);

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`BookLog 백엔드 서버가 포트 ${PORT}에서 실행 중입니다.`);
  // 부팅 4초 후 정보나루 스로틀링 없이 전 장르 일일 캐시 백그라운드 동기화
  setTimeout(() => {
    void scheduleDiscoverWarmup();
  }, 4_000);
});
