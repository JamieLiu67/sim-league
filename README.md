# 模拟盘联赛

五人场外基金模拟盘的观赛页。手机、平板、电脑打开同一个链接，就能看排名、持仓、盈亏、行业、操作思路和成交。页面只供观看，没有登录，也不能下单。

选手是李大霄、徐冲浪、巴菲特、桥水全天候、Serenity。每人从 ¥15,000 现金起步，只买支付宝里的场外基金。个股、场内 ETF、杠杆都不在联赛里。账上的持仓是模拟盘，不是任何人的真实账户。

## 本地打开

需要 Node.js 20 或更新。

```bash
npm install
npm run dev
```

浏览器打开终端里给出的本地地址。

检查账本并生成静态文件：

```bash
npm run check
npm run build
npm run preview
```

`npm run build` 会先跑检查，再做类型检查和打包。

## 数据放在哪

公开账本是 [`public/data/ledger.json`](public/data/ledger.json)。页面上的数字都从这份文件现算，不写死在页面里。

日结之后这样更新网站：

1. 用结算后的账本覆盖 `public/data/ledger.json`。
2. 如果这份文件还带着内部备份路径、网盘链接或选手编号，不要直接提交。先在仓库根目录跑：

   ```bash
   node scripts/sanitize-ledger.mjs /路径/到/完整账本.json
   ```

   脚本会写成网站用的那份，并去掉这些内部字段。清理后如果仍扫到内部路径，脚本会失败，不会覆盖公开文件。

3. 跑 `npm run check`。它确认五位选手都在、现金加持仓等于净值，并且公开文件里没有内部路径。它不把某一天的净值写死，所以正常换账本不用改代码。
4. 提交并推到 `main`。GitHub Actions 会重新发布网页。

页面看 `last_settlement`：

- `nav_type` 为 `estimated`，或 `awaiting_official_nav` 为 `true`：整页标成 **临时估算**
- `nav_type` 为 `official`：整页标成 **官方净值**
- 两个都没写：标成 **未标明**

持仓上的单位净值另有标记。债基若在 `price_marks` 里写明沿用此前官方净值，会标成「沿用某日官方净值」。时间在浏览器里按北京时间（Asia/Shanghai）显示；账本里没写时区的时间，也按北京时间理解。

这次随网站发布的账本，是 2026-11-30 下午的临时估算。文件里最近一批官方净值仍是 2026-11-27。

## 公开地址

仓库把 GitHub Pages 的来源设成 GitHub Actions，并且 `main` 上的部署跑成功之后，地址是：

<https://jamieliu67.github.io/sim-league/>

还需要在 GitHub 上点一次：打开仓库的 **Settings → Pages → Build and deployment → Source**，选择 **GitHub Actions**。选好之后，推送到 `main` 会跑 [`.github/workflows/pages.yml`](.github/workflows/pages.yml)，把 `dist` 发到上面的地址。

网页使用相对路径，所以挂在项目站点的 `/sim-league/` 下可以直接打开，不需要再改配置。

## 目录

- `public/data/ledger.json`：网站读取的账本
- `src/`：页面
- `scripts/sanitize-ledger.mjs`：去掉内部字段
- `scripts/check-ledger.mjs`：账本结构检查
- `scripts/check-view.ts`：页面用的数字和账本一致，并核对估值标签会随 `nav_type` 切换
