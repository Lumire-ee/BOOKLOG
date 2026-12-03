import express from "express";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "::1", "[::1]"]);

/**
 * Mounts only the target router(s) on an isolated Express app bound to an ephemeral localhost port.
 *
 * @param {(app: import("express").Express) => void} mountFn
 */
export async function createRouteTestServer(mountFn) {
  const app = express();
  app.use(express.json());
  mountFn(app);

  const server = await new Promise((resolve, reject) => {
    const srv = app.listen(0, "127.0.0.1", () => resolve(srv));
    srv.on("error", reject);
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(path, init = {}) {
    const headers = new Headers(init.headers ?? {});
    let body = init.body;

    if (
      body !== undefined &&
      body !== null &&
      typeof body === "object" &&
      !(body instanceof Uint8Array) &&
      !(body instanceof ArrayBuffer) &&
      !(body instanceof URLSearchParams) &&
      !(typeof FormData !== "undefined" && body instanceof FormData)
    ) {
      body = JSON.stringify(body);
      if (!headers.has("content-type")) {
        headers.set("content-type", "application/json");
      }
    }

    const url =
      path.startsWith("http://") || path.startsWith("https://")
        ? path
        : `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

    const response = await globalThis.fetch(url, {
      ...init,
      headers,
      body,
    });

    const text = await response.text();
    let json = null;
    if (text.length > 0) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }

    return {
      status: response.status,
      headers: response.headers,
      text,
      json,
      raw: response,
    };
  }

  async function close() {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }

  return {
    baseUrl,
    port,
    request,
    close,
  };
}

/**
 * Temporarily replaces globalThis.fetch for external hosts while passing local test-server requests
 * (127.0.0.1 / localhost / ::1) straight through to the original fetch. Always restores in finally.
 *
 * @param {(url: string, init: RequestInit | undefined, originalFetch: typeof fetch) => Promise<Response> | Response} handler
 * @param {() => Promise<unknown>} fn
 */
export async function withMockedFetch(handler, fn) {
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (input, init) => {
    const urlStr =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    let hostname = "";
    try {
      hostname = new URL(urlStr).hostname.toLowerCase();
    } catch {
      hostname = "";
    }

    if (LOCAL_HOSTS.has(hostname)) {
      return originalFetch(input, init);
    }

    return handler(urlStr, init, originalFetch);
  };

  try {
    return await fn();
  } finally {
    globalThis.fetch = originalFetch;
  }
}

/**
 * Temporarily overrides process.env keys and restores exact previous state (including deleted keys) in finally.
 *
 * @param {Record<string, string | undefined | null>} overrides
 * @param {() => Promise<unknown>} fn
 */
export async function withEnv(overrides, fn) {
  const previous = new Map();

  for (const [key, value] of Object.entries(overrides)) {
    const existed = Object.prototype.hasOwnProperty.call(process.env, key);
    previous.set(key, { existed, value: process.env[key] });

    if (value === undefined || value === null) {
      delete process.env[key];
    } else {
      process.env[key] = String(value);
    }
  }

  try {
    return await fn();
  } finally {
    for (const [key, entry] of previous.entries()) {
      if (entry.existed) {
        process.env[key] = entry.value;
      } else {
        delete process.env[key];
      }
    }
  }
}
