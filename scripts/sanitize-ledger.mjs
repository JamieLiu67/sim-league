import { readFileSync, writeFileSync, renameSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const dest = resolve("public/data/ledger.json");
const input = process.argv[2];
if (!input) {
  console.error("用法: node scripts/sanitize-ledger.mjs <完整账本.json>");
  console.error("会写成 public/data/ledger.json，并去掉内部路径和编号。");
  process.exit(1);
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DROP_KEYS = new Set([
  "holdings_page",
  "bottom_ledger",
  "profile_research",
  "clean_slate",
  "google_drive",
  "folder_id",
  "folder_url",
  "canonical_json",
  "workspace_mirror",
  "archive_workspace",
  "holdings_page_canvas_id",
  "holdings_page_url",
  "canvas_id",
]);

function scrub(value) {
  if (Array.isArray(value)) return value.map(scrub);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, child] of Object.entries(value)) {
      if (DROP_KEYS.has(key)) continue;
      if (key === "id" && typeof child === "string" && UUID.test(child)) continue;
      out[key] = scrub(child);
    }
    return out;
  }
  return value;
}

const ledger = scrub(JSON.parse(readFileSync(resolve(input), "utf8")));
const text = `${JSON.stringify(ledger, null, 2)}\n`;
const forbidden = ["/cursor/", "drive.google.com", "cursor.com/canvas", "store-", "google_drive", "folder_id"];
for (const needle of forbidden) {
  if (text.includes(needle)) {
    console.error(`清理后仍含有内部字段：${needle}`);
    process.exit(1);
  }
}

mkdirSync(dirname(dest), { recursive: true });
const tmp = `${dest}.tmp`;
writeFileSync(tmp, text);
renameSync(tmp, dest);
console.log(`已写入 ${dest}`);
