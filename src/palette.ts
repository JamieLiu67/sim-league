export const PLAYER_COLOR: Record<string, string> = {
  Serenity: "#c2185b",
  李大霄: "#880e4f",
  徐冲浪: "#1a1216",
  巴菲特: "#ec407a",
  桥水全天候: "#6d28d9",
};

export const THEME_COLOR: Record<string, string> = {
  现金: "#f48fb1",
  半导体: "#c2185b",
  通信设备: "#ad1457",
  红利低波: "#6a1b4d",
  银行: "#283593",
  A股宽基: "#1a1216",
  港股H: "#6d28d9",
  主要消费: "#ec407a",
  中短债: "#8d6e63",
  纯债: "#546e7a",
  黄金: "#f9a825",
};

export function playerColor(name: string): string {
  return PLAYER_COLOR[name] ?? "#1a1216";
}

export function themeColor(theme: string): string {
  return THEME_COLOR[theme] ?? "#880e4f";
}
