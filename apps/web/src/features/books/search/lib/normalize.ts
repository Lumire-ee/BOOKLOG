export function stripHtml(value: string): string {
  return value.replace(/<[^>]+>/g, "");
}

function safeFromCodePoint(code: number, fallback: string): string {
  if (!Number.isInteger(code) || code < 0 || code > 0x10ffff) return fallback;
  try {
    return String.fromCodePoint(code);
  } catch {
    return fallback;
  }
}

/** 책 소개 텍스트의 HTML 태그/엔티티를 정리한다. 줄바꿈은 보존한다. */
export function cleanDescriptionText(value?: string | null): string {
  if (!value) return "";
  return value
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div)>/gi, "\n")
    .replace(
      /<\/?(?:br|p|div|span|b|strong|i|em|u|s|sub|sup|ul|ol|li|h[1-6]|a|hr|font|blockquote|pre|code|img|table|tr|td|th|thead|tbody|section|article)\b[^>]*>/gi,
      "",
    )
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (m, code) => safeFromCodePoint(Number(code), m))
    .replace(/&#x([0-9a-fA-F]+);/g, (m, code) =>
      safeFromCodePoint(parseInt(code, 16), m),
    )
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(
      /<\/?(?:br|p|div|span|b|strong|i|em|u|s|sub|sup|ul|ol|li|h[1-6]|a|hr|font|blockquote|pre|code|img|table|tr|td|th|thead|tbody|section|article)\b[^>]*>/gi,
      "",
    )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function normalizeText(value: string | undefined | null): string {
  if (!value) return "";
  return stripHtml(value)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function normalizeCompactText(value: string | undefined | null): string {
  return normalizeText(value).replace(/\s+/g, "");
}
