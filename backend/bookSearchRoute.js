import express from "express";

export const bookSearchRoute = express.Router();

const KAKAO_TIMEOUT_MS = 5_000;
const MAX_QUERY_LENGTH = 100;

bookSearchRoute.get("/books", async (req, res) => {
  const rawQuery = req.query.query;
  if (typeof rawQuery !== "string") {
    return res.status(400).json({
      code: "invalid_query",
      error: "Query parameter is required",
    });
  }

  const query = rawQuery.trim();
  if (!query || query.length > MAX_QUERY_LENGTH) {
    return res.status(400).json({
      code: "invalid_query",
      error: `Query must be between 1 and ${MAX_QUERY_LENGTH} characters`,
    });
  }

  const kakaoApiKey = process.env.KAKAO_REST_API_KEY;
  if (!kakaoApiKey) {
    console.error("[bookSearchRoute] KAKAO_REST_API_KEY is not configured");
    return res.status(500).json({
      code: "server_config_error",
      error: "Book search service is not configured",
    });
  }

  const url = `https://dapi.kakao.com/v3/search/book?query=${encodeURIComponent(
    query,
  )}&size=30&sort=accuracy`;

  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `KakaoAK ${kakaoApiKey}`,
      },
      signal: AbortSignal.timeout(KAKAO_TIMEOUT_MS),
    });

    const contentType = response.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await response.json()
      : null;

    if (!response.ok) {
      console.error(
        `[bookSearchRoute] Kakao API error (${response.status}):`,
        data ?? "non-json response",
      );
      return res.status(502).json({
        code: "upstream_error",
        error: "Failed to fetch book search results",
      });
    }

    const mappedItems = (data?.documents || []).map((doc) => ({
      title: doc.title,
      author: (doc.authors || []).join(", "),
      image: doc.thumbnail || "",
      description: doc.contents || "",
      publisher: doc.publisher || "",
      isbn: doc.isbn || "",
    }));

    return res.json({
      items: mappedItems,
      total: data?.meta?.total_count || 0,
    });
  } catch (err) {
    if (err?.name === "TimeoutError") {
      console.error("[bookSearchRoute] Kakao API timeout");
      return res.status(504).json({
        code: "upstream_timeout",
        error: "Book search request timed out",
      });
    }
    console.error("[bookSearchRoute] Failed to fetch Kakao books:", err);
    return res.status(502).json({
      code: "upstream_error",
      error: "Failed to fetch book search results",
    });
  }
});
