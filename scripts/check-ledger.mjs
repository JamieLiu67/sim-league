import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const text = readFileSync(new URL("../public/data/ledger.json", import.meta.url), "utf8");
const ledger = JSON.parse(text);
const required = ["李大霄", "徐冲浪", "巴菲特", "桥水全天候", "Serenity"];

for (const name of required) {
  assert.ok(ledger.players?.[name], `缺少选手 ${name}`);
  const player = ledger.players[name];
  assert.equal(typeof player.nav, "number", `${name} 净值不是数字`);
  assert.equal(typeof player.cash, "number", `${name} 现金不是数字`);
  const holdings = player.holdings ?? [];
  const holdingsValue = holdings.reduce((sum, holding) => sum + holding.value, 0);
  const total = Math.round((player.cash + holdingsValue) * 100) / 100;
  const nav = Math.round(player.nav * 100) / 100;
  assert.ok(Math.abs(total - nav) <= 0.02, `${name} 现金+持仓 ${total} 与净值 ${nav} 不一致`);
  assert.equal(player.id, undefined, `${name} 仍带有内部编号`);
}

assert.equal(ledger.timezone, "Asia/Shanghai");
assert.equal(typeof ledger.start_cash, "number");
assert.ok(ledger.last_settlement, "缺少 last_settlement");
assert.ok(["estimated", "official"].includes(ledger.last_settlement.nav_type), "nav_type 必须是 estimated 或 official");

const forbidden = ["/cursor/", "drive.google.com", "cursor.com/canvas", "store-", "google_drive", "folder_id"];
for (const needle of forbidden) {
  assert.equal(text.includes(needle), false, `公开账本含有内部字段 ${needle}`);
}

console.log(`账本检查通过：${required.length} 位选手，估值 ${ledger.last_settlement.nav_type}，估值日 ${ledger.last_settlement.nav_as_of}`);
