import { niceMax } from "./chart-scale.js";

export type ChartPoint = {
  /** The day as shown under the chart and in the tooltip, e.g. "25 Dec". */
  label: string;
  value: number;
  /** The value in words, e.g. "BDT 4,500.00". */
  text: string;
};

const TICKS = [1, 0.5, 0] as const;

/**
 * One value over time (REQ-GLB-010). Pointing at a day shows its value; screen readers get the same numbers as a table.
 */
export function AreaChart({ points, title, dayLabel, valueLabel, formatTick }: { points: readonly ChartPoint[]; title: string; dayLabel: string; valueLabel: string; formatTick: (value: number) => string }) {
  const max = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const x = (index: number) => ((index + 0.5) / points.length) * 100;
  const y = (value: number) => 100 - (value / max) * 100;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`).join("");
  const last = points.length - 1;
  const marks = [0, 1, 2, 3, 4].map((i) => points[Math.round((last * i) / 4)]?.label ?? "");

  return (
    <div className="chart">
      <div className="chart-body" aria-hidden="true">
        <div className="chart-y">{TICKS.map((part) => <span key={part}>{formatTick(max * part)}</span>)}</div>
        <div className="chart-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#0e8f69" stopOpacity="0.2" />
                <stop offset="1" stopColor="#0e8f69" stopOpacity="0" />
              </linearGradient>
            </defs>
            {TICKS.map((part) => <line key={part} className="chart-grid" x1="0" x2="100" y1={100 - part * 100} y2={100 - part * 100} />)}
            {points.length > 0 ? (
              <>
                <path d={`${line}L${x(last)} 100L${x(0)} 100Z`} fill="url(#chart-fill)" />
                <path d={line} className="chart-line" />
              </>
            ) : null}
          </svg>
          <div className="chart-days">
            {points.map((p) => (
              <span key={p.label}>
                <span className="chart-dot" style={{ top: `${y(p.value)}%` }} />
                <span className="chart-tip"><strong>{p.text}</strong>{p.label}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="chart-x">{marks.map((label, i) => <span key={i}>{label}</span>)}</div>
      </div>
      <div className="sr-only">
        <table>
          <caption>{title}</caption>
          <thead><tr><th scope="col">{dayLabel}</th><th scope="col">{valueLabel}</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.label}><th scope="row">{p.label}</th><td>{p.text}</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}
