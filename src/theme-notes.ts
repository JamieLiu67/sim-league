/** Approximate index makeup, for orientation only. Not a live holdings look-through. */
export const THEME_NOTES: { code: string; text: string }[] = [
  {
    code: "008887",
    text: "跟踪国证芯片。公开的指数结构里，半导体大约占九成（约 2026 年 6 月的约数）。",
  },
  {
    code: "007817",
    text: "跟踪中证全指通信设备。大约是信息技术八成多、通信服务一成多（约 2026 年 9 月的约数）。",
  },
  {
    code: "007466",
    text: "跟踪中证红利低波动。指数里金融、银行的权重大。",
  },
  {
    code: "001594",
    text: "跟踪中证银行，行业上基本都是银行。",
  },
  {
    code: "110020",
    text: "跟踪沪深300。大约是工业 18%、信息技术 16%、可选消费 9%、金融 8%、主要消费 8%，其余更散（约 2026 年 10 月的约数）。",
  },
  {
    code: "110031",
    text: "跟踪恒生国企，以港股 H 股为主，央企、金融、能源权重大。",
  },
  {
    code: "000248",
    text: "跟踪中证主要消费，食品饮料权重大。",
  },
  {
    code: "110051",
    text: "中短债，基本没有股票行业。",
  },
  {
    code: "040040",
    text: "纯债，利率债和信用债，没有股票行业。",
  },
  {
    code: "000216",
    text: "黄金主题联接基金。这里只记金额和份额。",
  },
];

export function noteForCode(code: string): string | undefined {
  return THEME_NOTES.find((item) => item.code === code)?.text;
}
