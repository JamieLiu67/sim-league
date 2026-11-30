export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function cny(n: number, sign = false): string {
  const v = round2(n);
  const abs = Math.abs(v).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (v < 0) return `−¥${abs}`;
  if (sign && v > 0) return `+¥${abs}`;
  return `¥${abs}`;
}

export function pct(ratio: number, digits = 2): string {
  const v = ratio * 100;
  const abs = Math.abs(v).toLocaleString("zh-CN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  if (v > 0) return `+${abs}%`;
  if (v < 0) return `−${abs}%`;
  return `${abs}%`;
}

export function pctPoints(points: number, digits = 2): string {
  const abs = Math.abs(points).toLocaleString("zh-CN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  if (points > 0) return `+${abs}%`;
  if (points < 0) return `−${abs}%`;
  return `${abs}%`;
}

export function shares(n: number): string {
  return n.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

export function unitNav(n: number): string {
  return n.toLocaleString("zh-CN", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });
}

export function weightPct(n: number): string {
  return `${n.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

export function tone(n: number): "up" | "down" | "flat" {
  if (n > 0.0000001) return "up";
  if (n < -0.0000001) return "down";
  return "flat";
}

/** Clock time in Asia/Shanghai. Zone-less strings are treated as Shanghai, not as the viewer's zone. */
export function formatShanghai(input: string): string {
  const trimmed = input.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const hasZone = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed);
  const normalized = hasZone ? trimmed : `${trimmed}+08:00`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return trimmed;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

export function friendlyDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  return `${match[1]}年${Number(match[2])}月${Number(match[3])}日`;
}

export function shortDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  return `${Number(match[2])}月${Number(match[3])}日`;
}

export function friendlyDateTime(input: string): string {
  const clock = formatShanghai(input);
  const [date, time] = clock.split(" ");
  if (!date) return input;
  if (!time) return friendlyDate(date);
  return `${friendlyDate(date)} ${time}`;
}
