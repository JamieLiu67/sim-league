import { round2 } from "./format.ts";
import type {
  Daily,
  Holding,
  Ledger,
  NavKind,
  PriceMark,
  Valuation,
} from "./types.ts";

export interface MarkClass {
  kind: NavKind;
  dayMovePct: number | null;
  carriedFrom: string | null;
}

export function classifyMark(mark: Pick<PriceMark, "nav_type" | "note"> | undefined): MarkClass {
  if (!mark) return { kind: "unspecified", dayMovePct: null, carriedFrom: null };
  const note = mark.note ?? "";
  const move = /（([+-]?\d+(?:\.\d+)?)%/.exec(note);
  const dayMovePct = move ? Number(move[1]) : null;
  const carried = /沿用(\d{4}-\d{2}-\d{2})官方/.exec(note);
  if (mark.nav_type === "official") {
    return { kind: "official", dayMovePct, carriedFrom: null };
  }
  if (mark.nav_type === "estimated" && /沿用/.test(note) && /官方/.test(note)) {
    return { kind: "carried-official", dayMovePct, carriedFrom: carried?.[1] ?? null };
  }
  if (mark.nav_type === "estimated") {
    return { kind: "estimated", dayMovePct, carriedFrom: null };
  }
  return { kind: "unspecified", dayMovePct, carriedFrom: null };
}

export function valuationOf(navType: string | undefined, awaiting: boolean | undefined): Valuation {
  if (awaiting === true || navType === "estimated") return "estimated";
  if (navType === "official" || awaiting === false) return "official";
  return "unspecified";
}

export interface Slice {
  label: string;
  value: number;
  weightPct: number;
}

export interface HoldingView {
  code: string;
  name: string;
  theme: string;
  shares: number;
  cost: number;
  unitNav: number;
  value: number;
  pnl: number;
  returnPct: number;
  weightPct: number;
  asOf: string;
  navKind: NavKind;
  dayMovePct: number | null;
  carriedFrom: string | null;
}

export interface PendingView {
  code: string;
  name: string;
  amount: number | null;
  theme: string;
  status: string;
  submitted: string;
  note: string;
}

export interface PlayerView {
  name: string;
  note: string;
  cash: number;
  nav: number;
  pnl: number;
  returnPct: number;
  rank: number;
  rankDelta: number | null;
  pnlVsPrev: number | null;
  holdingsValue: number;
  holdings: HoldingView[];
  slices: Slice[];
  pending: PendingView[];
  investedPending: number;
  allCash: boolean;
}

export interface DayPoint {
  date: string;
  settledAt: string;
  valuation: Valuation;
  nav: number | null;
  rank: number;
}

export interface HistoryDay {
  date: string;
  settledAt: string;
  valuation: Valuation;
  notes: string;
  ranking: { player: string; nav: number; rank: number }[];
}

export interface Idea {
  time: string;
  player: string;
  action: string;
  detail: string;
  reason: string;
}

export interface TradeView {
  player: string;
  side: string;
  code: string;
  name: string;
  theme: string;
  amount: number | null;
  shares: number | null;
  confirmedNav: number | null;
  status: string;
  submitted: string;
  confirmedAt: string;
  note: string;
}

export interface ThemePnl {
  theme: string;
  pnl: number;
  value: number;
  cost: number;
}

export interface ViewModel {
  started: string;
  startCash: number;
  timezone: string;
  targetAnnual: number | null;
  cashYield: number | null;
  allowed: string[];
  forbidden: string[];
  venueNote: string;
  dcaNote: string;
  valuation: Valuation;
  asOf: string;
  settledAt: string;
  latestOfficialDate: string | null;
  confirmedTrades: number | null;
  settlementNote: string;
  previous: HistoryDay | null;
  players: PlayerView[];
  history: HistoryDay[];
  series: { name: string; points: DayPoint[] }[];
  ideas: Idea[];
  trades: TradeView[];
  leagueNav: number;
  leaguePnl: number;
  themeBook: Slice[];
  themePnl: ThemePnl[];
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function latestOfficialDate(ledger: Ledger): string | null {
  let date: string | null = null;
  for (const mark of ledger.price_marks ?? []) {
    if (mark.nav_type === "official" && mark.date && (!date || mark.date > date)) date = mark.date;
  }
  for (const day of ledger.daily ?? []) {
    if (day.nav_type === "official" && day.date && (!date || day.date > date)) date = day.date;
  }
  return date;
}

function markIndex(ledger: Ledger): Map<string, PriceMark> {
  const map = new Map<string, PriceMark>();
  for (const mark of ledger.price_marks ?? []) {
    map.set(`${mark.code}|${mark.date}`, mark);
  }
  return map;
}

function historyFrom(day: Daily): HistoryDay {
  const ranking = [...(day.ranking ?? [])]
    .map((row, index) => ({
      player: row.player,
      nav: num(row.nav) ?? 0,
      rank: row.rank ?? index + 1,
    }))
    .sort((a, b) => a.rank - b.rank || b.nav - a.nav || a.player.localeCompare(b.player, "zh-CN"));
  return {
    date: day.date,
    settledAt: day.settled_at ?? "",
    valuation: valuationOf(day.nav_type, day.awaiting_official_nav),
    notes: day.notes ?? "",
    ranking,
  };
}

function holdingView(
  holding: Holding,
  navTotal: number,
  marks: Map<string, PriceMark>,
): HoldingView {
  const value = num(holding.value) ?? 0;
  const cost = num(holding.cost) ?? 0;
  const asOf = holding.as_of ?? "";
  const classified = classifyMark(marks.get(`${holding.code}|${asOf}`));
  return {
    code: holding.code,
    name: holding.name,
    theme: holding.theme || "未分类",
    shares: num(holding.shares) ?? 0,
    cost,
    unitNav: num(holding.nav) ?? 0,
    value,
    pnl: round2(value - cost),
    returnPct: cost > 0 ? (value - cost) / cost : 0,
    weightPct: navTotal > 0 ? (value / navTotal) * 100 : 0,
    asOf,
    navKind: classified.kind,
    dayMovePct: classified.dayMovePct,
    carriedFrom: classified.carriedFrom,
  };
}

export function buildView(ledger: Ledger): ViewModel {
  if (!ledger.players || typeof ledger.players !== "object") {
    throw new Error("ledger has no players");
  }
  const startCash = num(ledger.start_cash) ?? 15000;
  const history = (ledger.daily ?? []).map(historyFrom);
  const latest = history[history.length - 1] ?? null;
  const previous = history.length > 1 ? history[history.length - 2] : null;
  const settlement = ledger.last_settlement;
  const pageValuation = resolveValuation(settlement, latest);

  const prevRank = new Map<string, { rank: number; nav: number }>();
  for (const row of previous?.ranking ?? []) prevRank.set(row.player, { rank: row.rank, nav: row.nav });

  const marks = markIndex(ledger);
  const draft: Omit<PlayerView, "rank" | "rankDelta" | "pnlVsPrev">[] = Object.entries(ledger.players).map(
    ([name, player]) => {
      const nav = num(player.nav) ?? 0;
      const cash = num(player.cash) ?? 0;
      const holdings = (player.holdings ?? [])
        .map((holding) => holdingView(holding, nav, marks))
        .sort((a, b) => b.value - a.value || a.code.localeCompare(b.code));
      const holdingsValue = round2(holdings.reduce((sum, holding) => sum + holding.value, 0));
      const slices: Slice[] = [
        ...holdings.map((holding) => ({
          label: holding.theme,
          value: holding.value,
          weightPct: holding.weightPct,
        })),
      ];
      const merged = mergeSlices(slices);
      if (cash !== 0 || holdings.length === 0) {
        merged.push({
          label: "现金",
          value: cash,
          weightPct: nav > 0 ? (cash / nav) * 100 : 0,
        });
      }
      const pending: PendingView[] = (player.pending_buys ?? []).map((item) => ({
        code: item.code ?? "",
        name: item.name ?? "",
        amount: num(item.amount),
        theme: item.theme ?? "",
        status: item.status ?? "",
        submitted: item.submitted ?? "",
        note: item.note ?? "",
      }));
      return {
        name,
        note: player.note ?? "",
        cash,
        nav,
        pnl: round2(nav - startCash),
        returnPct: startCash > 0 ? (nav - startCash) / startCash : 0,
        holdingsValue,
        holdings,
        slices: merged,
        pending,
        investedPending: num(player.invested_pending) ?? 0,
        allCash: holdings.length === 0,
      };
    },
  );

  draft.sort((a, b) => {
    if (b.nav !== a.nav) return b.nav - a.nav;
    const ar = prevRank.get(a.name)?.rank ?? 999;
    const br = prevRank.get(b.name)?.rank ?? 999;
    if (ar !== br) return ar - br;
    return a.name.localeCompare(b.name, "zh-CN");
  });

  const players: PlayerView[] = draft.map((player, index) => {
    const rank = index + 1;
    const prev = prevRank.get(player.name);
    return {
      ...player,
      rank,
      rankDelta: prev ? prev.rank - rank : null,
      pnlVsPrev: prev ? round2(player.nav - prev.nav) : null,
    };
  });

  const series = players.map((player) => ({
    name: player.name,
    points: history.map((day) => {
      const row = day.ranking.find((item) => item.player === player.name);
      return {
        date: day.date,
        settledAt: day.settledAt,
        valuation: day.valuation,
        nav: row?.nav ?? null,
        rank: row?.rank ?? 0,
      };
    }),
  }));

  const ideas: Idea[] = (ledger.rationales ?? []).map((item) => ({
    time: item.time ?? "",
    player: item.player ?? "",
    action: item.action ?? "",
    detail: item.detail ?? "",
    reason: item.reason ?? "",
  }));
  ideas.sort((a, b) => (a.time < b.time ? 1 : a.time > b.time ? -1 : 0));

  const trades: TradeView[] = (ledger.trades ?? []).map((trade) => ({
    player: trade.player,
    side: trade.side ?? "",
    code: trade.code,
    name: trade.name ?? "",
    theme: trade.theme ?? "",
    amount: num(trade.amount),
    shares: num(trade.shares),
    confirmedNav: num(trade.confirmed_nav),
    status: trade.status ?? "",
    submitted: trade.submitted ?? "",
    confirmedAt: trade.confirmed_at ?? "",
    note: trade.note ?? "",
  }));
  trades.sort((a, b) => (a.submitted < b.submitted ? 1 : a.submitted > b.submitted ? -1 : 0));

  const leagueNav = round2(players.reduce((sum, player) => sum + player.nav, 0));
  const themeBook = mergeSlices(
    players.flatMap((player) => player.slices.map((slice) => ({ ...slice, weightPct: 0 }))),
  ).map((slice) => ({
    ...slice,
    weightPct: leagueNav > 0 ? (slice.value / leagueNav) * 100 : 0,
  }));
  themeBook.sort((a, b) => b.value - a.value);

  const themePnlMap = new Map<string, ThemePnl>();
  for (const player of players) {
    for (const holding of player.holdings) {
      const current = themePnlMap.get(holding.theme) ?? { theme: holding.theme, pnl: 0, value: 0, cost: 0 };
      current.pnl = round2(current.pnl + holding.pnl);
      current.value = round2(current.value + holding.value);
      current.cost = round2(current.cost + holding.cost);
      themePnlMap.set(holding.theme, current);
    }
  }
  const themePnl = [...themePnlMap.values()].sort((a, b) => Math.abs(b.pnl) - Math.abs(a.pnl));

  return {
    started: ledger.started ?? "",
    startCash,
    timezone: ledger.timezone || "Asia/Shanghai",
    targetAnnual: num(ledger.target_annual_return),
    cashYield: num(ledger.cash_yield),
    allowed: ledger.allowed ?? [],
    forbidden: ledger.forbidden ?? [],
    venueNote: ledger.venue_note ?? "",
    dcaNote: ledger.dca?.note ?? "",
    valuation: pageValuation,
    asOf: settlement?.nav_as_of || settlement?.date || latest?.date || "",
    settledAt: settlement?.settled_at || latest?.settledAt || "",
    latestOfficialDate: latestOfficialDate(ledger),
    confirmedTrades: num(settlement?.confirmed_trades),
    settlementNote: settlement?.note || latest?.notes || "",
    previous,
    players,
    history,
    series,
    ideas,
    trades,
    leagueNav,
    leaguePnl: round2(leagueNav - players.length * startCash),
    themeBook,
    themePnl,
  };
}

function resolveValuation(settlement: Ledger["last_settlement"], latest: HistoryDay | null): Valuation {
  const settlementKnown =
    !!settlement && (settlement.nav_type !== undefined || settlement.awaiting_official_nav !== undefined);
  if (settlementKnown) return valuationOf(settlement.nav_type, settlement.awaiting_official_nav);
  if (!latest || latest.valuation === "unspecified") return "unspecified";
  return latest.valuation;
}

function mergeSlices(slices: Slice[]): Slice[] {
  const map = new Map<string, Slice>();
  for (const slice of slices) {
    const current = map.get(slice.label) ?? { label: slice.label, value: 0, weightPct: 0 };
    current.value = round2(current.value + slice.value);
    current.weightPct += slice.weightPct;
    map.set(slice.label, current);
  }
  return [...map.values()];
}
