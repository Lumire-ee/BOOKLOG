import { getSupabaseAdmin } from "../supabaseAdmin.js";

export async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      code: "missing_bearer_token",
      error: "Missing bearer token",
    });
    return;
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({
      code: "missing_access_token",
      error: "Missing access token",
    });
    return;
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    res.status(401).json({
      code: "invalid_access_token",
      error: "Invalid access token",
    });
    return;
  }

  req.user = data.user;
  next();
}
