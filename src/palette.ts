export const PLAYER_COLOR: Record<string, string> = {
  Serenity: "#c4342d",
  李大霄: "#1f4b99",
  徐冲浪: "#0f7a62",
  巴菲特: "#a15c07",
  桥水全天候: "#5c4d91",
};

export const THEME_COLOR: Record<string, string> = {
  现金: "#e0c27a",
  半导体: "#c4342d",
  通信设备: "#d46a2c",
  红利低波: "#1f4b99",
  银行: "#2f6f9f",
  A股宽基: "#3d6b58",
  港股H: "#7a4e8a",
  主要消费: "#a15c07",
  中短债: "#8a8f72",
  纯债: "#5c6b73",
  黄金: "#b68b3a",
};

export function playerColor(name: string): string {
  return PLAYER_COLOR[name] ?? "#6b645b";
}

export function themeColor(theme: string): string {
  return THEME_COLOR[theme] ?? "#8d8376";
}
