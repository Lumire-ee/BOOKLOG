import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

const [, , inputHtmlArg, outputPdfArg] = process.argv;
if (!inputHtmlArg || !outputPdfArg) {
  console.error("Usage: node scripts/generate-research-pdf.mjs <input.html> <output.pdf>");
  process.exit(1);
}

const inputHtmlPath = path.resolve(inputHtmlArg);
const outputPdfPath = path.resolve(outputPdfArg);

if (!fs.existsSync(inputHtmlPath)) {
  console.error(`Input HTML not found: ${inputHtmlPath}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(outputPdfPath), { recursive: true });

const htmlContent = fs.readFileSync(inputHtmlPath, "utf8");
const browser = await chromium.launch({
  executablePath: CHROME_PATH,
  headless: true,
});

try {
  const page = await browser.newPage();
  await page.setContent(htmlContent, { waitUntil: "networkidle" });
  await page.pdf({
    path: outputPdfPath,
    format: "A4",
    printBackground: true,
    margin: {
      top: "16mm",
      right: "14mm",
      bottom: "16mm",
      left: "14mm",
    },
  });
  const stats = fs.statSync(outputPdfPath);
  console.log(`PDF generated: ${outputPdfPath} (${stats.size} bytes)`);
} finally {
  await browser.close();
}
