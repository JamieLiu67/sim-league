import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { formatShanghai } from "../src/format.ts";
import { buildView, classifyMark } from "../src/model.ts";
import type { Ledger, PriceMark } from "../src/types.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const ledger = JSON.parse(readFileSync(join(root, "public/data/ledger.json"), "utf8")) as Ledger;
const vm = buildView(ledger);

assert.equal(formatShanghai("2026-11-30T15:26:00+08:00"), "2026-11-30 15:26");
assert.equal(formatShanghai("2026-11-30T07:26:00Z"), "2026-11-30 15:26");
assert.equal(formatShanghai("2026-11-30T15:26"), "2026-11-30 15:26");
assert.equal(formatShanghai("2026-11-06T23:55:59+08:00"), "2026-11-06 23:55");

assert.equal(classifyMark({ nav_type: "estimated", note: "债基下午沿用2026-11-27官方单位净值 1.0529。" }).kind, "carried-official");
assert.equal(classifyMark({ nav_type: "estimated", note: "债基下午沿用2026-11-27官方单位净值 1.0529。" }).carriedFrom, "2026-11-27");
assert.equal(classifyMark({ nav_type: "estimated", note: "临时估算 1.7058（+10.02%；相关ETF" }).kind, "estimated");
assert.equal(classifyMark({ nav_type: "estimated", note: "临时估算 1.7058（+10.02%；相关ETF" }).dayMovePct, 10.02);
assert.equal(classifyMark({ nav_type: "estimated", note: "临时估算 1.9092（0.00%；" }).dayMovePct, 0);
assert.equal(classifyMark({ nav_type: "estimated", note: "临时估算 1.69（-0.48%；" }).dayMovePct, -0.48);
assert.equal(classifyMark({ nav_type: "official", note: "官方单位净值" }).kind, "official");

const marks = new Map<string, PriceMark>();
for (const mark of ledger.price_marks ?? []) marks.set(`${mark.code}|${mark.date}`, mark);

for (const player of vm.players) {
  const raw = ledger.players[player.name];
  assert.ok(raw, player.name);
  assert.equal(player.nav, raw.nav);
  assert.equal(player.cash, raw.cash);
  assert.equal(player.holdings.length, raw.holdings?.length ?? 0);
  assert.equal(player.allCash, (raw.holdings?.length ?? 0) === 0);
  for (const holding of player.holdings) {
    const source = raw.holdings?.find((item) => item.code === holding.code);
    assert.ok(source, `${player.name} ${holding.code}`);
    assert.equal(holding.value, source.value);
    assert.equal(holding.shares, source.shares);
    assert.equal(holding.cost, source.cost);
    assert.equal(holding.unitNav, source.nav);
    assert.equal(Math.round(holding.pnl * 100) / 100, Math.round((source.value - source.cost) * 100) / 100);
    const classified = classifyMark(marks.get(`${holding.code}|${holding.asOf}`));
    assert.equal(holding.navKind, classified.kind);
    assert.equal(holding.dayMovePct, classified.dayMovePct);
  }
}

for (let index = 1; index < vm.players.length; index += 1) {
  assert.ok(vm.players[index - 1].nav >= vm.players[index].nav);
  assert.equal(vm.players[index].rank, index + 1);
}
assert.equal(vm.players[0]?.rank, 1);

if (ledger.last_settlement?.nav_type === "estimated" || ledger.last_settlement?.awaiting_official_nav === true) {
  assert.equal(vm.valuation, "estimated");
}
if (ledger.last_settlement?.nav_type === "official" && ledger.last_settlement.awaiting_official_nav !== true) {
  assert.equal(vm.valuation, "official");
}

if (vm.previous) {
  for (const player of vm.players) {
    const prev = vm.previous.ranking.find((row) => row.player === player.name);
    if (!prev) continue;
    assert.equal(player.pnlVsPrev, Math.round((player.nav - prev.nav) * 100) / 100);
    assert.equal(player.rankDelta, prev.rank - player.rank);
  }
}

const official = structuredClone(ledger);
if (official.last_settlement) {
  official.last_settlement.nav_type = "official";
  official.last_settlement.awaiting_official_nav = false;
}
assert.equal(buildView(official).valuation, "official");

const unspecified = structuredClone(ledger);
if (unspecified.last_settlement) {
  delete unspecified.last_settlement.nav_type;
  delete unspecified.last_settlement.awaiting_official_nav;
}
const lastDay = unspecified.daily?.at(-1);
if (lastDay) {
  delete lastDay.nav_type;
  delete lastDay.awaiting_official_nav;
}
assert.equal(buildView(unspecified).valuation, "unspecified");

const names = vm.players.map((player) => `${player.rank}.${player.name} ${player.nav} 现金${player.cash} 盈亏${player.pnl} 上期${player.pnlVsPrev} 名次${player.rankDelta}`).join("\n");
console.log(names);
console.log(`估值 ${vm.valuation} 估值日 ${vm.asOf} 结算 ${vm.settledAt} 合计 ${vm.leagueNav}`);
console.log("页面数字与账本一致");
