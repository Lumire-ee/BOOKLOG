import express from "express";
import { getSupabaseAdmin } from "./supabaseAdmin.js";
import { decryptNote, encryptNote } from "./notesCrypto.js";
import { requireAuth } from "./middleware/requireAuth.js";

export const userBookRoute = express.Router();

const ALLOWED_STATUSES = new Set(["to_read", "reading", "completed", "quit"]);
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function withDecryptedNote(row) {
  if (!row) return row;
  return {
    ...row,
    notes_md: decryptNote(row.notes_md),
  };
}

function sendSupabaseError(res, error, context) {
  if (error.code === "PGRST116") {
    res.status(404).json({ code: "not_found", error: "User book not found" });
    return;
  }
  console.error(`[userBookRoute] ${context}:`, error);
  res
    .status(500)
    .json({ code: "database_error", error: "Database operation failed" });
}

function validateAndSanitizePatch(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a JSON object" };
  }

  const sanitized = {};

  if (Object.prototype.hasOwnProperty.call(body, "status")) {
    if (typeof body.status !== "string" || !ALLOWED_STATUSES.has(body.status)) {
      return { error: "Invalid status value" };
    }
    sanitized.status = body.status;
  }

  for (const dateField of ["start_date", "end_date"]) {
    if (Object.prototype.hasOwnProperty.call(body, dateField)) {
      const value = body[dateField];
      if (
        value !== null &&
        (typeof value !== "string" || !DATE_PATTERN.test(value))
      ) {
        return { error: `${dateField} must be YYYY-MM-DD or null` };
      }
      sanitized[dateField] = value;
    }
  }

  if (Object.prototype.hasOwnProperty.call(body, "current_page")) {
    const value = body.current_page;
    if (
      value !== null &&
      (typeof value !== "number" || !Number.isInteger(value) || value < 0)
    ) {
      return { error: "current_page must be a non-negative integer or null" };
    }
    sanitized.current_page = value;
  }

  if (Object.prototype.hasOwnProperty.call(body, "page_count_override")) {
    const value = body.page_count_override;
    if (
      value !== null &&
      (typeof value !== "number" || !Number.isInteger(value) || value < 1)
    ) {
      return {
        error: "page_count_override must be a positive integer or null",
      };
    }
    sanitized.page_count_override = value;
  }

  if (Object.prototype.hasOwnProperty.call(body, "rating")) {
    const value = body.rating;
    if (
      value !== null &&
      (typeof value !== "number" ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 5)
    ) {
      return { error: "rating must be an integer between 1 and 5, or null" };
    }
    sanitized.rating = value;
  }

  if (Object.prototype.hasOwnProperty.call(body, "notes_md")) {
    const value = body.notes_md;
    if (value === null) {
      sanitized.notes_md = null;
    } else if (typeof value === "string") {
      sanitized.notes_md = encryptNote(value);
    } else {
      return { error: "notes_md must be string or null" };
    }
  }

  if (Object.keys(sanitized).length === 0) {
    return { error: "No valid updatable fields provided" };
  }

  return { data: sanitized };
}

userBookRoute.get("/user-books/:userBookId", requireAuth, async (req, res) => {
  const { userBookId } = req.params;
  const supabaseAdmin = getSupabaseAdmin();

  const { data, error } = await supabaseAdmin
    .from("user_books")
    .select("*, book:books(*)")
    .eq("id", userBookId)
    .eq("user_id", req.user.id)
    .single();

  if (error) {
    sendSupabaseError(res, error, "GET /user-books/:userBookId");
    return;
  }

  res.json(withDecryptedNote(data));
});

userBookRoute.patch(
  "/user-books/:userBookId",
  requireAuth,
  async (req, res) => {
    const { userBookId } = req.params;
    const { data: sanitizedPatch, error: validationError } =
      validateAndSanitizePatch(req.body);

    if (validationError) {
      res.status(400).json({ code: "invalid_payload", error: validationError });
      return;
    }

    const supabaseAdmin = getSupabaseAdmin();
    const { data, error } = await supabaseAdmin
      .from("user_books")
      .update(sanitizedPatch)
      .eq("id", userBookId)
      .eq("user_id", req.user.id)
      .select("*, book:books(*)")
      .single();

    if (error) {
      sendSupabaseError(res, error, "PATCH /user-books/:userBookId");
      return;
    }

    res.json(withDecryptedNote(data));
  },
);

userBookRoute.delete(
  "/user-books/:userBookId",
  requireAuth,
  async (req, res) => {
    const { userBookId } = req.params;
    const supabaseAdmin = getSupabaseAdmin();

    const { error } = await supabaseAdmin
      .from("user_books")
      .delete()
      .eq("id", userBookId)
      .eq("user_id", req.user.id);

    if (error) {
      sendSupabaseError(res, error, "DELETE /user-books/:userBookId");
      return;
    }

    res.status(204).send();
  },
);
