import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

/**
 * Normalize path relative to project root with forward slashes.
 */
function toRelPath(absPath) {
  return path.relative(ROOT_DIR, absPath).split(path.sep).join("/");
}

/**
 * Recursively collect files matching a predicate.
 */
function collectFiles(dir, predicate, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (
        entry.name === "node_modules" ||
        entry.name === "dist" ||
        entry.name === ".git"
      ) {
        continue;
      }
      collectFiles(fullPath, predicate, results);
    } else if (entry.isFile() && predicate(fullPath, entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

/**
 * Convert character offset in source string to 1-based line number.
 */
function offsetToLine(source, offset) {
  let line = 1;
  for (let i = 0; i < offset && i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

/**
 * Strip JS/TS single-line and multi-line comments while preserving newlines and character offsets.
 * String literals ('...', "...", `...`) are kept intact so '//' inside URLs is not treated as a comment.
 */
function stripCommentsPreserveLines(source) {
  const out = new Array(source.length);
  let i = 0;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    const next = source[i + 1];

    // Single-line comment
    if (ch === "/" && next === "/") {
      while (i < len && source[i] !== "\n") {
        out[i] = " ";
        i += 1;
      }
      continue;
    }

    // Block comment
    if (ch === "/" && next === "*") {
      out[i] = " ";
      out[i + 1] = " ";
      i += 2;
      while (i < len && !(source[i] === "*" && source[i + 1] === "/")) {
        out[i] = source[i] === "\n" ? "\n" : " ";
        i += 1;
      }
      if (i < len) {
        out[i] = " ";
        out[i + 1] = " ";
        i += 2;
      }
      continue;
    }

    // String / template literals
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      out[i] = ch;
      i += 1;
      while (i < len) {
        const c = source[i];
        out[i] = c;
        if (c === "\\" && i + 1 < len) {
          out[i + 1] = source[i + 1];
          i += 2;
          continue;
        }
        if (c === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }

    out[i] = ch;
    i += 1;
  }

  return out.join("");
}

/**
 * Extract balanced parenthesized slice starting at openParenIndex.
 */
function extractBalancedParens(source, openParenIndex) {
  let depth = 0;
  let i = openParenIndex;
  const len = source.length;

  while (i < len) {
    const ch = source[i];
    if (ch === "'" || ch === '"' || ch === "`") {
      const quote = ch;
      i += 1;
      while (i < len) {
        if (source[i] === "\\" && i + 1 < len) {
          i += 2;
          continue;
        }
        if (source[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }

    if (ch === "(") {
      depth += 1;
    } else if (ch === ")") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(openParenIndex, i + 1);
      }
    }
    i += 1;
  }

  return source.slice(openParenIndex);
}

/**
 * Rule 1: [external-fetch-timeout]
 * Every fetch(...) call in backend/*Route.js must include AbortSignal.timeout or signal option.
 */
function checkExternalFetchTimeout(violations, scannedFiles) {
  const backendDir = path.join(ROOT_DIR, "apps", "backend");
  const routeFiles = collectFiles(
    backendDir,
    (fullPath, name) =>
      path.dirname(fullPath) === backendDir && /Route\.js$/.test(name),
  );

  for (const filePath of routeFiles) {
    scannedFiles.add(filePath);
    const raw = fs.readFileSync(filePath, "utf8");
    const stripped = stripCommentsPreserveLines(raw);
    const relPath = toRelPath(filePath);

    const fetchRegex = /(?<![\w.$])fetch\s*\(/g;
    let match;
    while ((match = fetchRegex.exec(stripped)) !== null) {
      const openParenIndex = stripped.indexOf("(", match.index);
      const callArgs = extractBalancedParens(stripped, openParenIndex);

      const hasTimeoutSignal =
        /AbortSignal\.timeout\s*\(/.test(callArgs) ||
        /\bsignal\b/.test(callArgs);

      if (!hasTimeoutSignal) {
        const line = offsetToLine(stripped, match.index);
        violations.push({
          file: relPath,
          line,
          rule: "external-fetch-timeout",
          message:
            "fetch() 호출에 AbortSignal.timeout 또는 signal 옵션이 누락되었습니다.",
        });
      }
    }
  }
}

/**
 * Rule 2: [admin-no-notes-md]
 * Privacy invariant: backend/adminRoute.js and files under src/features/admin must never query or reference notes_md.
 * Comments and plain JSX explanatory text (e.g. <code>notes_md</code>) are excluded.
 */
function checkAdminNoNotesMd(violations, scannedFiles) {
  const adminRoutePath = path.join(
    ROOT_DIR,
    "apps",
    "backend",
    "adminRoute.js",
  );
  if (fs.existsSync(adminRoutePath)) {
    scannedFiles.add(adminRoutePath);
    const raw = fs.readFileSync(adminRoutePath, "utf8");
    const stripped = stripCommentsPreserveLines(raw);
    const relPath = toRelPath(adminRoutePath);

    const tokenRegex = /\bnotes_md\b/g;
    let match;
    while ((match = tokenRegex.exec(stripped)) !== null) {
      const line = offsetToLine(stripped, match.index);
      violations.push({
        file: relPath,
        line,
        rule: "admin-no-notes-md",
        message:
          "어드민 백엔드에서 개인 독서 메모 컬럼(notes_md)을 조회하거나 참조할 수 없습니다.",
      });
    }
  }

  const adminFeatureDir = path.join(
    ROOT_DIR,
    "apps",
    "web",
    "src",
    "features",
    "admin",
  );
  const adminFeatureFiles = collectFiles(adminFeatureDir, (_fullPath, name) =>
    /\.(ts|tsx|js|jsx|mjs)$/.test(name),
  );

  // Strict code/query context patterns for frontend admin files:
  // 1) Query builder calls (.select/.from/.insert/.update/.upsert/.eq/.order) containing notes_md
  // 2) Property access (.notes_md, ["notes_md"], ['notes_md'])
  // 3) Object/type key declaration (notes_md: or notes_md?:)
  // 4) String literal containing notes_md (e.g. "id, notes_md", 'notes_md')
  const codeContextPatterns = [
    /\.(?:select|from|insert|update|upsert|eq|neq|order)\s*\([^)]*\bnotes_md\b[^)]*\)/g,
    /\.\s*notes_md\b/g,
    /\[\s*['"`]notes_md['"`]\s*\]/g,
    /\bnotes_md\s*\??\s*:/g,
    /['"`][^'"`\n]*\bnotes_md\b[^'"`\n]*['"`]/g,
  ];

  for (const filePath of adminFeatureFiles) {
    scannedFiles.add(filePath);
    const raw = fs.readFileSync(filePath, "utf8");
    const stripped = stripCommentsPreserveLines(raw);
    const relPath = toRelPath(filePath);
    const reportedLines = new Set();

    for (const pattern of codeContextPatterns) {
      pattern.lastIndex = 0;
      let match;
      while ((match = pattern.exec(stripped)) !== null) {
        const line = offsetToLine(stripped, match.index);
        if (reportedLines.has(line)) continue;
        reportedLines.add(line);
        violations.push({
          file: relPath,
          line,
          rule: "admin-no-notes-md",
          message:
            "어드민 프론트엔드 코드/쿼리에서 개인 독서 메모 컬럼(notes_md)을 참조할 수 없습니다.",
        });
      }
    }
  }
}

/**
 * Rule 3: [admin-route-guard]
 * backend/adminRoute.js must globally apply requireAuth and requireAdmin via adminRoute.use(...)
 * before any route handler registration.
 */
function checkAdminRouteGuard(violations, scannedFiles) {
  const adminRoutePath = path.join(
    ROOT_DIR,
    "apps",
    "backend",
    "adminRoute.js",
  );
  if (!fs.existsSync(adminRoutePath)) {
    violations.push({
      file: "backend/adminRoute.js",
      line: 1,
      rule: "admin-route-guard",
      message: "backend/adminRoute.js 파일을 찾을 수 없습니다.",
    });
    return;
  }

  scannedFiles.add(adminRoutePath);
  const raw = fs.readFileSync(adminRoutePath, "utf8");
  const stripped = stripCommentsPreserveLines(raw);
  const relPath = toRelPath(adminRoutePath);

  const firstRouteMatch =
    /\badminRoute\.(?:get|post|put|patch|delete|all)\s*\(/.exec(stripped);
  const firstRouteIndex = firstRouteMatch
    ? firstRouteMatch.index
    : stripped.length;

  let authGuardPos = -1;
  let adminGuardPos = -1;

  const useRegex = /\badminRoute\.use\s*\(/g;
  let match;
  while ((match = useRegex.exec(stripped)) !== null) {
    if (match.index >= firstRouteIndex) break;
    const openParenIndex = stripped.indexOf("(", match.index);
    const args = extractBalancedParens(stripped, openParenIndex);

    const authMatch = /\brequireAuth\b/.exec(args);
    const adminMatch = /\brequireAdmin\b/.exec(args);

    if (authMatch && authGuardPos === -1) {
      authGuardPos = openParenIndex + authMatch.index;
    }
    if (adminMatch && adminGuardPos === -1) {
      adminGuardPos = openParenIndex + adminMatch.index;
    }
  }

  if (authGuardPos === -1 || adminGuardPos === -1) {
    violations.push({
      file: relPath,
      line: firstRouteMatch ? offsetToLine(stripped, firstRouteMatch.index) : 1,
      rule: "admin-route-guard",
      message:
        "adminRoute.use(...)에 requireAuth와 requireAdmin 전역 가드가 모두 적용되어 있어야 합니다.",
    });
  } else if (authGuardPos > adminGuardPos) {
    violations.push({
      file: relPath,
      line: offsetToLine(stripped, adminGuardPos),
      rule: "admin-route-guard",
      message:
        "adminRoute.use(...)에서 requireAuth가 requireAdmin보다 먼저 적용되어야 합니다.",
    });
  }
}

/**
 * Rule 4: [no-empty-img-src]
 * TSX files under src/ must not hardcode empty src="" on <img> tags.
 */
function checkNoEmptyImgSrc(violations, scannedFiles) {
  const srcDir = path.join(ROOT_DIR, "apps", "web", "src");
  const tsxFiles = collectFiles(srcDir, (_fullPath, name) =>
    name.endsWith(".tsx"),
  );

  const imgTagRegex = /<img\b[\s\S]*?>/g;
  const emptySrcRegex = /(?<![\w-])src\s*=\s*(?:""|''|\{\s*(?:""|''|``)\s*\})/;

  for (const filePath of tsxFiles) {
    scannedFiles.add(filePath);
    const raw = fs.readFileSync(filePath, "utf8");
    const stripped = stripCommentsPreserveLines(raw);
    const relPath = toRelPath(filePath);

    let match;
    while ((match = imgTagRegex.exec(stripped)) !== null) {
      const emptyMatch = emptySrcRegex.exec(match[0]);
      if (emptyMatch) {
        const line = offsetToLine(stripped, match.index + emptyMatch.index);
        violations.push({
          file: relPath,
          line,
          rule: "no-empty-img-src",
          message: '<img 태그에 빈 문자열 src="" 하드코딩이 금지되어 있습니다.',
        });
      }
    }
  }
}

function main() {
  const violations = [];
  const scannedFiles = new Set();

  checkExternalFetchTimeout(violations, scannedFiles);
  checkAdminNoNotesMd(violations, scannedFiles);
  checkAdminRouteGuard(violations, scannedFiles);
  checkNoEmptyImgSrc(violations, scannedFiles);

  if (violations.length > 0) {
    for (const v of violations) {
      console.error(`${v.file}:${v.line} [${v.rule}] ${v.message}`);
    }
    console.error(
      `\nlint-patterns: FAILED (${violations.length} violation${violations.length === 1 ? "" : "s"} across ${scannedFiles.size} files)`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `lint-patterns: OK (4 rules, ${scannedFiles.size} files scanned, 0 violations)`,
  );
}

main();
