import { svg } from "./dom.ts";
import { playerColor } from "./palette.ts";
import type { DayPoint } from "./model.ts";

export function buildNavChart(
  series: { name: string; points: DayPoint[] }[],
  startCash: number,
): SVGSVGElement {
  const width = 720;
  const height = 268;
  const pad = { l: 64, r: 16, t: 18, b: 32 };
  const dates = series[0]?.points.map((point) => point.date) ?? [];
  const values = series.flatMap((line) => line.points.map((point) => point.nav)).filter((nav): nav is number => nav != null);
  values.push(startCash);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const { yMin, yMax, step } = niceBounds(min, max);
  const innerW = width - pad.l - pad.r;
  const innerH = height - pad.t - pad.b;
  const xAt = (index: number) => pad.l + (dates.length <= 1 ? innerW / 2 : (index / (dates.length - 1)) * innerW);
  const yAt = (value: number) => pad.t + (1 - (value - yMin) / (yMax - yMin)) * innerH;

  const grid: SVGElement[] = [];
  for (let value = yMin; value <= yMax + 0.001; value += step) {
    const y = yAt(value);
    grid.push(
      svg("line", { x1: pad.l, x2: width - pad.r, y1: y, y2: y, stroke: "#eadfce", "stroke-width": 1 }),
      svg("text", { x: pad.l - 8, y: y + 4, "text-anchor": "end", fill: "#6b645b", "font-size": 11 },
        textNode(`¥${Math.round(value).toLocaleString("zh-CN")}`),
      ),
    );
  }

  const baseY = yAt(startCash);
  const baseline = svg("line", {
    x1: pad.l,
    x2: width - pad.r,
    y1: baseY,
    y2: baseY,
    stroke: "#241c16",
    "stroke-width": 1,
    "stroke-dasharray": "4 4",
  });

  const lastEstimated = series.some((line) => line.points.at(-1)?.valuation === "estimated");
  const paths: SVGElement[] = [];
  for (const line of series) {
    const color = playerColor(line.name);
    const cmds: string[] = [];
    line.points.forEach((point, index) => {
      if (point.nav == null) return;
      const cmd = `${cmds.length === 0 || line.points[index - 1]?.nav == null ? "M" : "L"}${xAt(index).toFixed(1)},${yAt(point.nav).toFixed(1)}`;
      cmds.push(cmd);
    });
    if (cmds.length) {
      paths.push(svg("path", { d: cmds.join(" "), fill: "none", stroke: color, "stroke-width": 2.25, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    }
    line.points.forEach((point, index) => {
      if (point.nav == null) return;
      const hollow = lastEstimated && index === line.points.length - 1;
      paths.push(
        svg("circle", {
          cx: xAt(index).toFixed(1),
          cy: yAt(point.nav).toFixed(1),
          r: hollow ? 4.5 : 2.6,
          fill: hollow ? "#fffaf1" : color,
          stroke: color,
          "stroke-width": hollow ? 2 : 0,
        }),
      );
    });
  }

  const labelEvery = dates.length > 12 ? 4 : dates.length > 8 ? 3 : 2;
  const xLabels: SVGElement[] = [];
  dates.forEach((date, index) => {
    const show = index === 0 || index === dates.length - 1 || index % labelEvery === 0;
    if (!show) return;
    const [, month, day] = date.split("-");
    xLabels.push(
      svg(
        "text",
        { x: xAt(index), y: height - 8, "text-anchor": "middle", fill: "#6b645b", "font-size": 11 },
        textNode(`${Number(month)}/${Number(day)}`),
      ),
    );
  });

  return svg(
    "svg",
    {
      viewBox: `0 0 ${width} ${height}`,
      role: "img",
      "aria-hidden": "true",
      class: "chart",
    },
    ...grid,
    baseline,
    ...paths,
    ...xLabels,
  ) as SVGSVGElement;
}

function niceBounds(min: number, max: number): { yMin: number; yMax: number; step: number } {
  const pad = Math.max(50, (max - min) * 0.1);
  const roughStep = (max - min + pad * 2) / 4;
  const step = roughStep <= 150 ? 100 : roughStep <= 350 ? 200 : 500;
  const yMin = Math.floor((min - pad) / step) * step;
  const yMax = Math.ceil((max + pad) / step) * step;
  return { yMin, yMax: yMax === yMin ? yMin + step : yMax, step };
}

function textNode(value: string): SVGElement {
  const node = svg("tspan", {}, );
  node.textContent = value;
  return node;
}
