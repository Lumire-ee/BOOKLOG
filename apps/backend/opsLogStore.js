import crypto from "crypto";

const MAX_LOG_ENTRIES = 200;

/**
 * @typedef {{
 *   id: string,
 *   timestamp: string,
 *   method: string,
 *   path: string,
 *   status: number,
 *   code: string | null,
 *   message: string,
 * }} ErrorLogEntry
 */

/**
 * @typedef {{
 *   id: string,
 *   timestamp: string,
 *   actorEmail: string,
 *   action: string,
 *   target: string | null,
 *   detail: unknown,
 * }} AuditLogEntry
 */

/** @type {ErrorLogEntry[]} */
const errorLogs = [];

/** @type {AuditLogEntry[]} */
const auditLogs = [];

function pushRing(list, entry) {
  list.unshift(entry);
  if (list.length > MAX_LOG_ENTRIES) {
    list.length = MAX_LOG_ENTRIES;
  }
}

export function recordErrorLog({ method, path, status, code, message }) {
  const entry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    method: typeof method === "string" ? method.toUpperCase() : "UNKNOWN",
    path: typeof path === "string" ? path : "",
    status: Number.isFinite(Number(status)) ? Number(status) : 500,
    code: typeof code === "string" && code.trim() ? code.trim() : null,
    message: typeof message === "string" ? message.slice(0, 500) : "",
  };
  pushRing(errorLogs, entry);
  return entry;
}

export function recordAuditLog({ actorEmail, action, target, detail }) {
  const entry = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    actorEmail:
      typeof actorEmail === "string" && actorEmail.trim()
        ? actorEmail.trim()
        : "unknown",
    action: typeof action === "string" ? action : "unknown",
    target:
      target !== undefined && target !== null && String(target).trim()
        ? String(target).trim()
        : null,
    detail: detail ?? null,
  };
  pushRing(auditLogs, entry);
  return entry;
}

export function getOpsLogs(limit = 100) {
  const parsed = Number(limit);
  const safeLimit = Number.isFinite(parsed)
    ? Math.min(Math.max(Math.trunc(parsed), 1), MAX_LOG_ENTRIES)
    : 100;

  return {
    errors: errorLogs.slice(0, safeLimit),
    audits: auditLogs.slice(0, safeLimit),
  };
}
