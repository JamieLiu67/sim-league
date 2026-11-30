export const PLAYER_COLOR: Record<string, string> = {
  Serenity: "#8b2e4e",
  李大霄: "#5c1e38",
  徐冲浪: "#1c1418",
  巴菲特: "#7a2845",
  桥水全天候: "#6d28d9",
};

export const THEME_COLOR: Record<string, string> = {
  现金: "#e8e0e3",
  半导体: "#8b2e4e",
  通信设备: "#5c1e38",
  红利低波: "#7a2845",
  银行: "#283593",
  A股宽基: "#1c1418",
  港股H: "#6d28d9",
  主要消费: "#8d6e63",
  中短债: "#a67c52",
  纯债: "#546e7a",
  黄金: "#f9a825",
};

export function playerColor(name: string): string {
  return PLAYER_COLOR[name] ?? "#1c1418";
}

export function themeColor(theme: string): string {
  return THEME_COLOR[theme] ?? "#5c1e38";
}
