function parseAdminEmails() {
  const raw = process.env.ADMIN_EMAILS?.trim();
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAdminUser(user) {
  if (!user || typeof user !== "object") return false;
  if (user.app_metadata?.role === "admin") {
    return true;
  }
  const email =
    typeof user.email === "string" ? user.email.trim().toLowerCase() : "";
  if (!email) return false;
  return parseAdminEmails().has(email);
}

export function requireAdmin(req, res, next) {
  if (isAdminUser(req.user)) {
    next();
    return;
  }

  res.status(403).json({
    code: "admin_required",
    error: "관리자 권한이 필요합니다.",
  });
}
