import { buildNavChart } from "./chart.ts";
import { el } from "./dom.ts";
import {
  cny,
  friendlyDate,
  friendlyDateTime,
  pct,
  pctPoints,
  round2,
  shares,
  shortDate,
  tone,
  unitNav,
  weightPct,
} from "./format.ts";
import type { HistoryDay, HoldingView, Idea, PlayerView, Slice, TradeView, ViewModel } from "./model.ts";
import { playerColor, themeColor } from "./palette.ts";
import { THEME_NOTES } from "./theme-notes.ts";
import type { Valuation } from "./types.ts";

type Route =
  | { kind: "standings" }
  | { kind: "players"; player: string | null }
  | { kind: "pnl" }
  | { kind: "themes" }
  | { kind: "ideas"; who: string | null }
  | { kind: "trades"; who: string | null }
  | { kind: "rules" }
  | { kind: "missing" };

const TABS: { kind: Route["kind"]; href: string; label: string }[] = [
  { kind: "standings", href: "#/", label: "排行" },
  { kind: "players", href: "#/players", label: "持仓" },
  { kind: "pnl", href: "#/pnl", label: "盈亏" },
  { kind: "themes", href: "#/themes", label: "行业" },
  { kind: "ideas", href: "#/ideas", label: "思路" },
  { kind: "trades", href: "#/trades", label: "成交" },
  { kind: "rules", href: "#/rules", label: "规则" },
];

export function mount(root: HTMLElement, vm: ViewModel): void {
  const draw = () => {
    const route = parseRoute();
    document.title = `${titleOf(route)} · 模拟盘联赛`;
    root.replaceChildren(renderPage(vm, route));
    if (route.kind === "players" && route.player) {
      document.getElementById(`player-${route.player}`)?.scrollIntoView({ block: "start" });
    } else {
      window.scrollTo(0, 0);
    }
  };
  window.addEventListener("hashchange", draw);
  draw();
}

function parseRoute(): Route {
  const raw = location.hash.replace(/^#/, "") || "/";
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  const queryAt = decoded.indexOf("?");
  const pathPart = queryAt === -1 ? decoded : decoded.slice(0, queryAt);
  const params = new URLSearchParams(queryAt === -1 ? "" : decoded.slice(queryAt + 1));
  const parts = pathPart.split("/").filter(Boolean);
  const head = parts[0] ?? "";
  if (head === "" || head === "standings") return { kind: "standings" };
  if (head === "players") return { kind: "players", player: parts[1] ?? null };
  if (head === "pnl") return { kind: "pnl" };
  if (head === "themes") return { kind: "themes" };
  if (head === "ideas") return { kind: "ideas", who: params.get("who") };
  if (head === "trades") return { kind: "trades", who: params.get("who") };
  if (head === "rules") return { kind: "rules" };
  return { kind: "missing" };
}

function titleOf(route: Route): string {
  switch (route.kind) {
    case "standings":
      return "排行";
    case "players":
      return "持仓";
    case "pnl":
      return "盈亏";
    case "themes":
      return "行业";
    case "ideas":
      return "思路";
    case "trades":
      return "成交";
    case "rules":
      return "规则";
    default:
      return "模拟盘联赛";
  }
}

function renderPage(vm: ViewModel, route: Route): HTMLElement {
  const page = el("div", { class: "page" }, skipLink(), mast(vm), banner(vm), sticky(vm, route));
  const main = el("main", { class: "wrap", attrs: { id: "content" } });
  main.append(view(vm, route));
  page.append(main, footer(vm));
  return page;
}

function skipLink(): HTMLElement {
  return el("a", { class: "skip", text: "跳到内容", attrs: { href: "#content" } });
}

function mast(vm: ViewModel): HTMLElement {
  const when = vm.settledAt ? `${friendlyDateTime(vm.settledAt)} · 北京时间` : "时间见账本";
  return el(
    "header",
    { class: "mast" },
    el("div", { class: "wrap mast-inner" },
      el("div", {},
        el("p", { class: "eyebrow", text: "场外基金模拟盘 · 只看不交易" }),
        el("h1", { text: "模拟盘联赛" }),
        el("p", { class: "mast-sub", text: `${vm.players.length} 人，每人从 ${cny(vm.startCash)} 现金起步` }),
      ),
      el("div", { class: "mast-side" },
        el("span", { class: "stamp", text: "模拟" }),
        el("p", { class: "mast-time", text: when }),
      ),
    ),
  );
}

function banner(vm: ViewModel): HTMLElement {
  const label = valuationLabel(vm.valuation);
  return el(
    "section",
    {
      class: `banner is-${vm.valuation}`,
      attrs: { "data-valuation": vm.valuation, "aria-label": label },
    },
    el("div", { class: "wrap banner-inner" },
      el("p", { class: "banner-kicker" }, el("strong", { text: label })),
      el("p", { class: "banner-body", text: bannerBody(vm) }),
    ),
  );
}

function bannerBody(vm: ViewModel): string {
  if (vm.valuation === "estimated") {
    const asOf = vm.asOf ? `${friendlyDate(vm.asOf)}的官方单位净值还没出来。` : "官方单位净值还没出来。";
    const official = vm.latestOfficialDate ? `最近一批官方净值是${friendlyDate(vm.latestOfficialDate)}。` : "";
    const trades =
      vm.confirmedTrades === 0 ? "这次没有新的成交。" : vm.confirmedTrades != null ? `这次确认了 ${vm.confirmedTrades} 笔成交。` : "";
    return `${asOf}${official}股票、QDII 和黄金基金按对应的场内价格做了下午估算；标着「沿用官方」的债基，用的是上一笔官方净值。正式净值公布前，这一页都算临时估算。${trades}`;
  }
  if (vm.valuation === "official") {
    const asOf = vm.asOf ? friendlyDate(vm.asOf) : "最近一个估值日";
    return `当前排名和持仓按${asOf}已经公布的单位净值计算。`;
  }
  return "这次日结没有写明是临时估算还是官方净值。看数字之前，先核对账本里的估值类型。";
}

function sticky(vm: ViewModel, route: Route): HTMLElement {
  const nav = el("nav", { class: "tabs", attrs: { "aria-label": "页面" } });
  for (const tab of TABS) {
    const active = tab.kind === route.kind;
    nav.append(
      el("a", {
        text: tab.label,
        attrs: { href: tab.href, "aria-current": active ? "page" : undefined },
      }),
    );
  }
  return el(
    "div",
    { class: "stickybar" },
    el("div", { class: "wrap sticky-inner" },
      el("p", { class: `mini-val is-${vm.valuation}`, text: valuationLabel(vm.valuation) }),
      nav,
    ),
  );
}

function view(vm: ViewModel, route: Route): HTMLElement {
  switch (route.kind) {
    case "standings":
      return standings(vm);
    case "players":
      return playersView(vm, route.player);
    case "pnl":
      return pnlView(vm);
    case "themes":
      return themesView(vm);
    case "ideas":
      return ideasView(vm, route.who);
    case "trades":
      return tradesView(vm, route.who);
    case "rules":
      return rulesView(vm);
    default:
      return el(
        "section",
        { class: "panel" },
        el("h2", { text: "没有这一页" }),
        el("p", {}, el("a", { text: "回排行", attrs: { href: "#/" } })),
      );
  }
}

function standings(vm: ViewModel): HTMLElement {
  const section = el("section", { class: "board" });
  section.append(
    el("div", { class: "section-head" },
      el("h2", { text: "净值排行" }),
      el("p", { text: compareCaption(vm) }),
    ),
    leagueStrip(vm),
    el("div", { class: "standings-grid" }, scoreList(vm), chartCard(vm)),
    historyCard(vm),
  );
  const note = rawNote(vm);
  if (note) section.append(note);
  return section;
}

function compareCaption(vm: ViewModel): string {
  if (!vm.previous) return `收益都相对开局的 ${cny(vm.startCash)}。`;
  return `收益相对开局的 ${cny(vm.startCash)}。排名变化相对上一笔日结（${previousPhrase(vm.previous)}）。`;
}

function previousPhrase(day: HistoryDay): string {
  const when = shortDate(day.date);
  if (day.valuation === "official") return `${when}官方净值`;
  if (day.valuation === "estimated") return `${when}临时估算`;
  return `${when}日结`;
}

function leagueStrip(vm: ViewModel): HTMLElement {
  const prevSum = vm.previous ? round2(vm.previous.ranking.reduce((sum, row) => sum + row.nav, 0)) : null;
  const vsPrev = prevSum == null ? null : round2(vm.leagueNav - prevSum);
  return el(
    "div",
    { class: "league" },
    stat("五人合计", cny(vm.leagueNav), "flat"),
    stat("较开局", cny(vm.leaguePnl, true), tone(vm.leaguePnl)),
    vsPrev == null ? null : stat(`较${vm.previous ? shortDate(vm.previous.date) : "上期"}`, cny(vsPrev, true), tone(vsPrev)),
  );
}

function stat(label: string, value: string, toneName: string): HTMLElement {
  return el("div", { class: "stat" }, el("span", { class: "stat-label", text: label }), el("strong", { class: `num ${toneName}`, text: value }));
}

function scoreList(vm: ViewModel): HTMLElement {
  const list = el("div", { class: "scores" });
  for (const player of vm.players) list.append(scoreCard(player, vm));
  return list;
}

function scoreCard(player: PlayerView, vm: ViewModel): HTMLElement {
  const summary = [
    `第${player.rank}名`,
    player.name,
    `净值${cny(player.nav)}`,
    `较开局${cny(player.pnl, true)}`,
    rankText(player.rankDelta),
  ].join("，");
  const card = el("a", {
    class: `score${player.rank === 1 ? " is-lead" : ""}`,
    attrs: {
      href: playerHref(player.name),
      "data-player": player.name,
      "data-nav": String(player.nav),
      "aria-label": summary,
      style: `--accent:${playerColor(player.name)}`,
    },
  });
  const prevLine =
    player.pnlVsPrev == null
      ? null
      : el("p", { class: "score-prev" },
          el("span", { text: vm.previous ? `较${previousPhrase(vm.previous)} ` : "较上期 " }),
          el("strong", { class: `num ${tone(player.pnlVsPrev)}`, text: cny(player.pnlVsPrev, true) }),
        );
  card.append(
    el("div", { class: "score-top" },
      el("span", { class: "rank", text: String(player.rank) }),
      el("span", { class: "who", text: player.name }),
      el("span", { class: `rank-move ${rankTone(player.rankDelta)}`, text: rankText(player.rankDelta) }),
    ),
    el("p", { class: "score-nav num", text: cny(player.nav) }),
    el("p", { class: "score-ret" },
      el("span", { text: "较开局 " }),
      el("strong", { class: `num ${tone(player.pnl)}`, text: `${cny(player.pnl, true)} · ${pct(player.returnPct)}` }),
    ),
    mixBar(player),
    el("p", { class: "score-mix", text: player.slices.map((slice) => `${slice.label} ${weightPct(slice.weightPct)}`).join(" · ") }),
  );
  if (prevLine) card.insertBefore(prevLine, card.querySelector(".mix"));
  return card;
}

function mixBar(player: PlayerView): HTMLElement {
  const fund = player.holdingsValue;
  const total = fund + player.cash;
  const fundPct = total > 0 ? (fund / total) * 100 : 0;
  const cashPct = total > 0 ? (player.cash / total) * 100 : 0;
  const bar = el("div", {
    class: "mix",
    attrs: { role: "img", "aria-label": `基金 ${fundPct.toFixed(0)}%，现金 ${cashPct.toFixed(0)}%` },
  });
  if (fundPct > 0) {
    const fundSpan = el("span", { class: "mix-fund" });
    fundSpan.style.width = `${fundPct}%`;
    bar.append(fundSpan);
  }
  if (cashPct > 0) {
    const cashSpan = el("span", { class: "mix-cash" });
    cashSpan.style.width = `${cashPct}%`;
    bar.append(cashSpan);
  }
  return bar;
}

function chartCard(vm: ViewModel): HTMLElement {
  const legend = el("ul", { class: "legend" });
  for (const player of vm.players) {
    const swatch = el("i");
    swatch.style.background = playerColor(player.name);
    legend.append(el("li", {}, swatch, el("span", { text: player.name })));
  }
  const last = vm.history.at(-1);
  const caption =
    last?.valuation === "estimated"
      ? "最后一天是临时估算，圆点画成空心。虚线是开局的 ¥15,000。纵轴没有从 0 起，方便看名次。更早的日子只有写明估值类型时才区分官方和估算。"
      : "虚线是开局的 ¥15,000。纵轴没有从 0 起，方便看名次。只有账本写明估值类型的日子，才标成官方净值或临时估算。";
  return el(
    "section",
    { class: "panel chart-card" },
    el("h3", { text: "净值走势" }),
    buildNavChart(vm.series, vm.startCash),
    legend,
    el("p", { class: "caption", text: caption }),
  );
}

function historyCard(vm: ViewModel): HTMLElement {
  const list = el("ol", { class: "days" });
  for (const day of [...vm.history].reverse()) {
    const line = day.ranking.map((row) => `${row.rank}.${row.player} ${cny(row.nav)}`).join("  ");
    const item = el("li", {},
      el("div", { class: "day-line" },
        el("strong", { text: day.settledAt ? friendlyDateTime(day.settledAt) : friendlyDate(day.date) }),
        el("span", { class: `pill is-${day.valuation}`, text: day.valuation === "unspecified" ? "日结" : valuationLabel(day.valuation) }),
      ),
      el("p", { class: "day-rank", text: line }),
    );
    if (day.notes) {
      item.append(el("details", {}, el("summary", { text: "当天说明" }), el("p", { text: day.notes })));
    }
    list.append(item);
  }
  return el("details", { class: "panel history" }, el("summary", { text: `日结记录，共 ${vm.history.length} 笔` }), list);
}

function rawNote(vm: ViewModel): HTMLElement | null {
  if (!vm.settlementNote) return null;
  return el("details", { class: "fold" }, el("summary", { text: "这次日结的原始说明" }), el("p", { text: vm.settlementNote }));
}

function playersView(vm: ViewModel, focus: string | null): HTMLElement {
  const known = focus ? vm.players.some((player) => player.name === focus) : true;
  const jumps = el("div", { class: "jumps", attrs: { "aria-label": "选手" } });
  for (const player of vm.players) {
    jumps.append(
      el("a", {
        text: player.name,
        attrs: {
          href: playerHref(player.name),
          "aria-current": focus === player.name ? "true" : undefined,
        },
      }),
    );
  }
  const section = el("section", { class: "players-page" },
    el("div", { class: "section-head" },
      el("h2", { text: "持仓" }),
      el("p", { text: "代码、份额、投入成本、市值和盈亏都来自当前账本。单位净值旁边会写明是临时估算、官方净值，还是沿用上一笔官方净值。" }),
    ),
    jumps,
  );
  if (focus && !known) {
    section.append(el("p", { class: "caption", text: `账本里没有「${focus}」。下面仍是全部选手。` }));
  }
  for (const player of vm.players) section.append(playerSection(player, vm));
  return section;
}

function playerSection(player: PlayerView, vm: ViewModel): HTMLElement {
  const ideas = vm.ideas.filter((idea) => idea.player === player.name);
  const section = el("article", {
    class: "player panel",
    attrs: { id: `player-${player.name}`, style: `--accent:${playerColor(player.name)}` },
  });
  section.append(
    el("header", { class: "player-head" },
      el("div", {},
        el("p", { class: "eyebrow", text: `第 ${player.rank} 名 · ${rankText(player.rankDelta)}` }),
        el("h3", { text: player.name }),
        player.note ? el("p", { class: "player-note", text: player.note }) : null,
      ),
      el("div", { class: "player-nav" },
        el("strong", { class: "num", text: cny(player.nav) }),
        el("span", { class: `num ${tone(player.pnl)}`, text: `${cny(player.pnl, true)} · ${pct(player.returnPct)}` }),
      ),
    ),
    el("dl", { class: "kv" },
      kv("现金", cny(player.cash)),
      kv("基金市值", cny(player.holdingsValue)),
      kv("估值", player.allCash ? "全现金，无基金估值" : valuationLabel(vm.valuation)),
      vm.asOf ? kv("估值日", friendlyDate(vm.asOf)) : null,
    ),
    stackBar(player.slices, player.nav),
  );
  if (player.pending.length || player.investedPending > 0) {
    const pending = el("div", { class: "pending" }, el("h4", { text: "待确认申购" }));
    if (player.investedPending > 0) pending.append(el("p", { text: `还有 ${cny(player.investedPending)} 已划出、份额未确认，暂不计入持仓。` }));
    for (const item of player.pending) {
      pending.append(el("p", { text: [item.code, item.name, item.theme, item.amount == null ? "" : cny(item.amount), statusLabel(item.status)].filter(Boolean).join(" · ") }));
    }
    section.append(pending);
  }
  if (player.allCash) {
    section.append(
      el("div", { class: "empty", attrs: { "data-empty": "cash" } },
        el("p", { class: "empty-nav num", text: cny(player.cash) }),
        el("p", { text: "全部是现金，还没有基金持仓。这笔钱不用做基金估值，所以金额停在现金上。" }),
      ),
    );
  } else {
    section.append(holdingsTable(player.holdings));
  }
  if (ideas.length) {
    const box = el("div", { class: "player-ideas" }, el("h4", { text: "操作思路" }));
    for (const idea of ideas) box.append(ideaCard(idea));
    box.append(el("p", {}, el("a", { text: "在思路页里只看这位", attrs: { href: ideasHref(player.name) } })));
    section.append(box);
  }
  return section;
}

function holdingsTable(holdings: HoldingView[]): HTMLElement {
  const wrap = el("div", { class: "holds" });
  wrap.append(holdHead());
  for (const holding of holdings) wrap.append(holdRow(holding));
  return wrap;
}

function holdHead(): HTMLElement {
  const labels = ["基金", "份额", "投入成本", "市值", "盈亏", "单位净值"];
  return el(
    "div",
    { class: "hold head", attrs: { role: "row" } },
    ...labels.map((label) => el("div", { class: "cell" }, el("span", { class: "v", text: label }))),
  );
}

function holdRow(holding: HoldingView): HTMLElement {
  const fund = el("div", { class: "cell fund" },
    el("span", { class: "k", text: "基金" }),
    el("span", { class: "v" },
      el("strong", { text: holding.name }),
      el("span", { class: "fund-sub", text: `${holding.code} · ${holding.theme} · 占净值 ${weightPct(holding.weightPct)}` }),
    ),
  );
  return el("div", { class: "hold", attrs: { role: "row", "data-code": holding.code } },
    fund,
    labeled("份额", shares(holding.shares)),
    labeled("投入成本", cny(holding.cost)),
    labeled("市值", cny(holding.value)),
    labeled("盈亏", `${cny(holding.pnl, true)}  ${pct(holding.returnPct)}`, tone(holding.pnl)),
    labeled("单位净值", `${unitNav(holding.unitNav)} · ${holdingNavLabel(holding)}`, holding.navKind === "estimated" ? "warn" : ""),
  );
}

function holdingNavLabel(holding: HoldingView): string {
  const kind =
    holding.navKind === "carried-official"
      ? holding.carriedFrom
        ? `沿用${shortDate(holding.carriedFrom)}官方净值`
        : "沿用官方净值"
      : holding.navKind === "official"
        ? "官方净值"
        : holding.navKind === "estimated"
          ? "临时估算"
          : "未标明";
  if (holding.dayMovePct == null) return kind;
  const move = holding.navKind === "estimated" ? `当日估算 ${pctPoints(holding.dayMovePct)}` : `当日 ${pctPoints(holding.dayMovePct)}`;
  return `${kind} · ${move}`;
}

function pnlView(vm: ViewModel): HTMLElement {
  const maxAbs = Math.max(...vm.players.map((player) => Math.abs(player.pnl)), 1);
  const section = el("section", { class: "pnl-page" },
    el("div", { class: "section-head" },
      el("h2", { text: "盈亏贡献" }),
      el("p", { text: "盈亏 = 市值 − 投入成本。现金的盈亏是 0。某一笔占本人总盈亏的比例，在总盈亏很小的时候会超过 100%，那不是这只基金自己的收益率。" }),
    ),
  );
  for (const player of vm.players) {
    const rows = el("div", { class: "pnl-rows" });
    const maxHolding = Math.max(...player.holdings.map((holding) => Math.abs(holding.pnl)), 1);
    for (const holding of [...player.holdings].sort((a, b) => b.pnl - a.pnl)) {
      rows.append(pnlLine(`${holding.theme} · ${holding.name}`, holding.pnl, holding.pnl / (player.pnl || 1), player.pnl !== 0, maxHolding, pct(holding.returnPct), "占本人总盈亏"));
    }
    rows.append(pnlLine("现金", 0, 0, false, maxHolding, "", "占本人总盈亏"));
    section.append(
      el("article", { class: "panel" },
        el("header", { class: "pnl-head" },
          el("h3", { text: `${player.rank}. ${player.name}` }),
          el("strong", { class: `num ${tone(player.pnl)}`, text: `${cny(player.pnl, true)} · ${pct(player.returnPct)}` }),
        ),
        diverge(player.pnl, maxAbs),
        rows,
      ),
    );
  }
  const themeRows = el("div", { class: "pnl-rows" });
  const maxTheme = Math.max(...vm.themePnl.map((item) => Math.abs(item.pnl)), 1);
  for (const item of vm.themePnl) {
    themeRows.append(pnlLine(item.theme, item.pnl, item.pnl / (vm.leaguePnl || 1), vm.leaguePnl !== 0, maxTheme, item.cost > 0 ? pct((item.value - item.cost) / item.cost) : "", "占五人总盈亏"));
  }
  section.append(el("article", { class: "panel span-all" }, el("h3", { text: "按主题看五人合计" }), themeRows));
  return section;
}

function pnlLine(
  label: string,
  pnl: number,
  share: number,
  showShare: boolean,
  maxAbs: number,
  ownReturn: string,
  sharePrefix: string,
): HTMLElement {
  const bits = [ownReturn ? `自身收益率 ${ownReturn}` : "", showShare ? `${sharePrefix} ${pct(share)}` : ""].filter(Boolean);
  return el("div", { class: "pnl-line" },
    el("div", { class: "pnl-label" },
      el("span", { text: label }),
      el("strong", { class: `num ${tone(pnl)}`, text: cny(pnl, true) }),
    ),
    diverge(pnl, maxAbs),
    bits.length ? el("p", { class: "caption", text: bits.join(" · ") }) : null,
  );
}

function themesView(vm: ViewModel): HTMLElement {
  const section = el("section", { class: "themes-page" },
    el("div", { class: "section-head" },
      el("h2", { text: "行业和主题" }),
      el("p", { text: "占比 = 市值或现金 ÷ 这位选手当前净值，现金也算在里面。五人合计按每个人的净值加总。" }),
    ),
    el("article", { class: "panel span-all" },
      el("h3", { text: "五人合计" }),
      stackBar(vm.themeBook, vm.leagueNav),
    ),
  );
  for (const player of vm.players) {
    section.append(el("article", { class: "panel" }, el("h3", { text: player.name }), stackBar(player.slices, player.nav)));
  }
  const held = new Set(vm.players.flatMap((player) => player.holdings.map((holding) => holding.code)));
  const notes = THEME_NOTES.filter((item) => held.has(item.code));
  if (notes.length) {
    const list = el("ul", { class: "notes" });
    for (const item of notes) list.append(el("li", {}, el("strong", { text: item.code }), el("span", { text: item.text })));
    section.append(
      el("article", { class: "panel span-all" },
        el("h3", { text: "基金里大概是什么" }),
        el("p", { class: "caption", text: "下面是指数的大致结构，方便看行业方向，不是基金当天的持仓清单。" }),
        list,
      ),
    );
  }
  return section;
}

function stackBar(slices: Slice[], total: number): HTMLElement {
  const bar = el("div", { class: "stack", attrs: { role: "img", "aria-label": slices.map((slice) => `${slice.label} ${weightPct(slice.weightPct)}`).join("，") } });
  for (const slice of slices) {
    if (total <= 0 || slice.value === 0) continue;
    const seg = el("span");
    seg.style.width = `${(slice.value / total) * 100}%`;
    seg.style.background = themeColor(slice.label);
    bar.append(seg);
  }
  const legend = el("ul", { class: "legend" });
  for (const slice of slices) {
    const swatch = el("i");
    swatch.style.background = themeColor(slice.label);
    legend.append(el("li", {}, swatch, el("span", { text: `${slice.label} ${weightPct(slice.weightPct)}` }), el("b", { class: "num", text: cny(slice.value) })));
  }
  return el("div", { class: "alloc" }, bar, legend);
}

function ideasView(vm: ViewModel, who: string | null): HTMLElement {
  const selected = who ?? "players";
  const ideas = filterIdeas(vm.ideas, selected);
  const section = el("section", { class: "ideas-page" },
    el("div", { class: "section-head" },
      el("h2", { text: "操作思路" }),
      el("p", { text: "默认先看选手自己的买卖和持有理由。裁判写下的日结说明在「日结」里。时间都是北京时间。" }),
    ),
    ideaFilters(vm, selected),
  );
  if (!ideas.length) section.append(el("p", { class: "caption", text: "这里还没有记录。" }));
  for (const idea of ideas) section.append(ideaCard(idea));
  return section;
}

function filterIdeas(ideas: Idea[], who: string): Idea[] {
  if (who === "all") return ideas;
  if (who === "players") return ideas.filter((idea) => idea.player && idea.player !== "裁判");
  return ideas.filter((idea) => idea.player === who);
}

function ideaFilters(vm: ViewModel, selected: string): HTMLElement {
  const names = [...new Set(vm.ideas.map((idea) => idea.player).filter(Boolean))];
  const chips: { id: string; label: string; href: string }[] = [
    { id: "players", label: "选手", href: "#/ideas" },
    { id: "all", label: "全部", href: ideasHref("all") },
    { id: "裁判", label: "日结", href: ideasHref("裁判") },
    ...names.filter((name) => name !== "裁判").map((name) => ({ id: name, label: name, href: ideasHref(name) })),
  ];
  const row = el("div", { class: "filters" });
  for (const chip of chips) {
    row.append(el("a", { text: chip.label, attrs: { href: chip.href, "aria-current": chip.id === selected ? "true" : undefined } }));
  }
  return row;
}

function ideaCard(idea: Idea): HTMLElement {
  return el("article", { class: "idea" },
    el("header", {},
      el("time", { text: idea.time ? friendlyDateTime(idea.time) : "时间未写" }),
      el("span", { class: "who", text: idea.player || "未署名" }),
      idea.action ? el("span", { class: "pill", text: idea.action }) : null,
    ),
    idea.detail ? el("p", { class: "idea-detail", text: idea.detail }) : null,
    idea.reason ? el("p", { class: "idea-reason", text: idea.reason }) : null,
  );
}

function tradesView(vm: ViewModel, who: string | null): HTMLElement {
  const names = [...new Set(vm.trades.map((trade) => trade.player))];
  const filters = el("div", { class: "filters" });
  filters.append(el("a", { text: "全部", attrs: { href: "#/trades", "aria-current": who ? undefined : "true" } }));
  for (const name of names) {
    filters.append(el("a", { text: name, attrs: { href: `#/trades?who=${encodeURIComponent(name)}`, "aria-current": who === name ? "true" : undefined } }));
  }
  const trades = who ? vm.trades.filter((trade) => trade.player === who) : vm.trades;
  const quiet = vm.players.filter((player) => !vm.trades.some((trade) => trade.player === player.name)).map((player) => player.name);
  const section = el("section", { class: "trades-page" },
    el("div", { class: "section-head" },
      el("h2", { text: "成交记录" }),
      el("p", { text: "已确认的申购。份额按确认净值计算。时间都是北京时间。" }),
    ),
    filters,
  );
  if (!who && quiet.length) section.append(el("p", { class: "caption", text: `${quiet.join("、")}还没有成交。` }));
  if (!trades.length) section.append(el("p", { class: "caption", text: "没有成交。" }));
  for (const trade of trades) section.append(tradeCard(trade));
  return section;
}

function tradeCard(trade: TradeView): HTMLElement {
  const bits = [
    trade.amount == null ? "" : `金额 ${cny(trade.amount)}`,
    trade.shares == null ? "" : `份额 ${shares(trade.shares)}`,
    trade.confirmedNav == null ? "" : `确认净值 ${unitNav(trade.confirmedNav)}`,
    trade.theme,
  ].filter(Boolean);
  return el("article", { class: "trade" },
    el("header", {},
      el("span", { class: "who", text: trade.player }),
      el("span", { class: "pill", text: sideLabel(trade.side) }),
      el("span", { class: `pill ${trade.status === "filled" ? "is-official" : "is-estimated"}`, text: statusLabel(trade.status) }),
    ),
    el("h3", { text: `${trade.code} ${trade.name}`.trim() }),
    el("p", { class: "trade-meta", text: bits.join(" · ") }),
    el("p", { class: "caption", text: [trade.submitted ? `申报 ${friendlyDateTime(trade.submitted)}` : "", trade.confirmedAt ? `确认 ${friendlyDateTime(trade.confirmedAt)}` : ""].filter(Boolean).join(" · ") }),
    trade.note ? el("p", { text: trade.note }) : null,
  );
}

function rulesView(vm: ViewModel): HTMLElement {
  const section = el("section", { class: "panel rules" },
    el("h2", { text: "规则" }),
    el("p", { text: "这是模拟盘联赛的观赛页。页面上的持仓不是真实账户，这里也不能下单、不能登录。" }),
    el("dl", { class: "kv" },
      vm.started ? kv("开赛", friendlyDate(vm.started)) : null,
      kv("起步现金", `每人 ${cny(vm.startCash)}`),
      vm.targetAnnual != null ? kv("年化目标", `大约 ${Math.round(vm.targetAnnual * 100)}%`) : null,
      vm.cashYield === 0 ? kv("现金", "不计利息") : vm.cashYield != null ? kv("现金收益", pct(vm.cashYield)) : null,
      kv("时间", "页面上的时间都换算成北京时间（Asia/Shanghai）"),
      kv("估值", "账本写 estimated 时，整页标成临时估算；写 official 时，标成官方净值。"),
    ),
  );
  if (vm.allowed.length) section.append(ruleList("可以买", vm.allowed));
  if (vm.forbidden.length) section.append(ruleList("不买", vm.forbidden));
  if (vm.dcaNote) section.append(el("h3", { text: "定投" }), el("p", { text: vm.dcaNote }));
  if (vm.venueNote) section.append(el("h3", { text: "场地" }), el("p", { text: vm.venueNote }));
  const note = rawNote(vm);
  if (note) section.append(note);
  return section;
}

function ruleList(title: string, items: string[]): HTMLElement {
  const list = el("ul", {});
  for (const item of items) list.append(el("li", { text: item }));
  return el("div", {}, el("h3", { text: title }), list);
}

function footer(vm: ViewModel): HTMLElement {
  const when = vm.settledAt ? friendlyDateTime(vm.settledAt) : "";
  return el(
    "footer",
    { class: "foot" },
    el("div", { class: "wrap" },
      "模拟盘联赛 · 只供观看 · ",
      el("span", { class: "nowrap", text: `${valuationLabel(vm.valuation)}${when ? ` · ${when} 北京时间` : ""}` }),
    ),
  );
}

function valuationLabel(valuation: Valuation): string {
  if (valuation === "estimated") return "临时估算";
  if (valuation === "official") return "官方净值";
  return "未标明";
}

function rankText(delta: number | null): string {
  if (delta == null) return "无上期排名";
  if (delta === 0) return "排名持平";
  if (delta > 0) return `上升 ${delta} 名`;
  return `下降 ${Math.abs(delta)} 名`;
}

function rankTone(delta: number | null): string {
  if (delta == null || delta === 0) return "flat";
  return delta > 0 ? "up" : "down";
}

function sideLabel(side: string): string {
  if (side === "buy") return "买入";
  if (side === "sell") return "卖出";
  return side || "交易";
}

function statusLabel(status: string): string {
  if (status === "filled") return "已确认";
  if (status === "pending" || status === "pending_nav") return "待确认";
  return status || "未标明";
}

function playerHref(name: string): string {
  return `#/players/${encodeURIComponent(name)}`;
}

function ideasHref(who: string): string {
  return `#/ideas?who=${encodeURIComponent(who)}`;
}

function kv(label: string, value: string): HTMLElement {
  return el("div", {}, el("dt", { text: label }), el("dd", { class: "num", text: value }));
}

function labeled(label: string, value: string, toneName = ""): HTMLElement {
  return el("div", { class: "cell" }, el("span", { class: "k", text: label }), el("span", { class: `v num ${toneName}`, text: value }));
}

function diverge(pnl: number, maxAbs: number): HTMLElement {
  const ratio = maxAbs > 0 ? Math.min(1, Math.abs(pnl) / maxAbs) : 0;
  const bar = el("div", { class: "diverge", attrs: { "aria-hidden": "true" } });
  const neg = el("span", { class: "neg" });
  const pos = el("span", { class: "pos" });
  if (pnl < 0) neg.style.width = `${ratio * 100}%`;
  if (pnl > 0) pos.style.width = `${ratio * 100}%`;
  bar.append(neg, pos);
  return bar;
}
