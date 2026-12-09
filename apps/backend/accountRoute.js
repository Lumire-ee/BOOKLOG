import express from "express";
import { getSupabaseAdmin } from "./supabaseAdmin.js";
import { requireAuth } from "./middleware/requireAuth.js";

export const accountRoute = express.Router();

const REAUTH_WINDOW_MS = 5 * 60 * 1000;

function isWithinReauthWindow(lastSignInAt) {
  if (typeof lastSignInAt !== "string") return false;

  const lastSignInTime = new Date(lastSignInAt).getTime();
  if (!Number.isFinite(lastSignInTime)) return false;

  const elapsed = Date.now() - lastSignInTime;
  return elapsed >= 0 && elapsed <= REAUTH_WINDOW_MS;
}

accountRoute.delete("/account", requireAuth, async (req, res) => {
  const user = req.user;

  if (!isWithinReauthWindow(user.last_sign_in_at)) {
    res.status(401).json({
      code: "reauthentication_needed",
      error: "Recent reauthentication is required",
    });
    return;
  }

  const supabaseAdmin = getSupabaseAdmin();

  const { error: deleteFoldersError } = await supabaseAdmin
    .from("library_folders")
    .delete()
    .eq("user_id", user.id);
  if (deleteFoldersError) {
    console.error(
      "[accountRoute] delete library_folders failed:",
      deleteFoldersError,
    );
    res.status(500).json({
      code: "delete_data_failed",
      error: "Failed to delete user data",
    });
    return;
  }

  const { error: deleteBooksError } = await supabaseAdmin
    .from("user_books")
    .delete()
    .eq("user_id", user.id);
  if (deleteBooksError) {
    console.error("[accountRoute] delete user_books failed:", deleteBooksError);
    res.status(500).json({
      code: "delete_data_failed",
      error: "Failed to delete user data",
    });
    return;
  }

  const { error: deleteProfileError } = await supabaseAdmin
    .from("profiles")
    .delete()
    .eq("user_id", user.id);
  if (deleteProfileError) {
    console.error("[accountRoute] delete profiles failed:", deleteProfileError);
    res.status(500).json({
      code: "delete_data_failed",
      error: "Failed to delete user data",
    });
    return;
  }

  const { error: deleteUserError } = await supabaseAdmin.auth.admin.deleteUser(
    user.id,
  );
  if (deleteUserError) {
    console.error("[accountRoute] deleteUser failed:", deleteUserError);
    res.status(500).json({
      code: "delete_account_failed",
      error: "Failed to delete account",
    });
    return;
  }

  res.status(204).send();
});
