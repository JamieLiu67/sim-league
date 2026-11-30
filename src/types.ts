export interface Ledger {
  started?: string;
  timezone?: string;
  start_cash?: number;
  target_annual_return?: number;
  allowed?: string[];
  forbidden?: string[];
  cash_yield?: number;
  venue_note?: string;
  rules_confirmed?: string;
  industry_note?: string;
  dca?: {
    enabled?: boolean;
    note?: string;
    min_hint?: string;
  };
  players: Record<string, Player>;
  trades?: Trade[];
  daily?: Daily[];
  rationales?: Rationale[];
  price_marks?: PriceMark[];
  last_settlement?: Settlement;
}

export interface Player {
  cash: number;
  holdings?: Holding[];
  nav: number;
  return_pct?: number;
  pending_buys?: PendingBuy[];
  note?: string;
  invested_pending?: number;
}

export interface Holding {
  code: string;
  name: string;
  theme?: string;
  shares: number;
  cost: number;
  nav: number;
  value: number;
  return_pct?: number;
  as_of?: string;
}

export interface PendingBuy {
  code?: string;
  name?: string;
  amount?: number;
  theme?: string;
  status?: string;
  submitted?: string;
  note?: string;
}

export interface Trade {
  player: string;
  side?: string;
  code: string;
  name?: string;
  amount?: number;
  theme?: string;
  shares?: number;
  confirmed_nav?: number;
  status?: string;
  submitted?: string;
  confirmed_at?: string;
  note?: string;
}

export interface DailyRanking {
  player: string;
  nav: number;
  return_pct?: number;
  cash?: number;
  holdings_value?: number;
  rank?: number;
}

export interface Daily {
  date: string;
  settled_at?: string;
  ranking: DailyRanking[];
  notes?: string;
  nav_as_of?: string;
  nav_type?: string;
  awaiting_official_nav?: boolean;
}

export interface Rationale {
  time?: string;
  player?: string;
  action?: string;
  detail?: string;
  reason?: string;
}

export interface PriceMark {
  code: string;
  name?: string;
  date: string;
  nav?: number;
  nav_type?: string;
  awaiting_official_nav?: boolean;
  marked_at?: string;
  note?: string;
}

export interface Settlement {
  awaiting_official_nav?: boolean;
  confirmed_trades?: number;
  date?: string;
  nav_as_of?: string;
  nav_type?: string;
  note?: string;
  settled_at?: string;
}

export type Valuation = "estimated" | "official" | "unspecified";

export type NavKind = "estimated" | "official" | "carried-official" | "unspecified";
