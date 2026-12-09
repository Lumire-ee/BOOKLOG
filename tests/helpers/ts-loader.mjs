import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PROJECT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
);
const SRC_ROOT = path.join(PROJECT_ROOT, "apps", "web", "src");

const CANDIDATE_EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".mjs"];

function isExistingFile(filePath) {
  try {
    return existsSync(filePath) && statSync(filePath).isFile();
  } catch {
    return false;
  }
}

function resolveWithExtensions(basePath) {
  if (isExistingFile(basePath)) {
    return basePath;
  }

  for (const ext of CANDIDATE_EXTENSIONS) {
    const withExt = `${basePath}${ext}`;
    if (isExistingFile(withExt)) {
      return withExt;
    }
  }

  for (const ext of CANDIDATE_EXTENSIONS) {
    const indexFile = path.join(basePath, `index${ext}`);
    if (isExistingFile(indexFile)) {
      return indexFile;
    }
  }

  return null;
}

export async function resolve(specifier, context, nextResolve) {
  // 1. "@/..." 경로 별칭 -> "<project>/src/..."
  if (specifier.startsWith("@/")) {
    const targetPath = path.resolve(SRC_ROOT, specifier.slice(2));
    const resolved = resolveWithExtensions(targetPath);
    if (resolved) {
      return nextResolve(pathToFileURL(resolved).href, context);
    }
  }

  // 2. 확장자 없는 상대 경로("./normalize" -> "./normalize.ts" 등)
  if (
    (specifier.startsWith("./") || specifier.startsWith("../")) &&
    context.parentURL?.startsWith("file:")
  ) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const targetPath = path.resolve(parentDir, specifier);
    const resolved = resolveWithExtensions(targetPath);
    if (resolved) {
      return nextResolve(pathToFileURL(resolved).href, context);
    }
  }

  return nextResolve(specifier, context);
}
