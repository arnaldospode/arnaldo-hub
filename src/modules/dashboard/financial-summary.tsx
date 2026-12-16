"use client";

import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Wallet } from "lucide-react";
import { useId, useRef, useState } from "react";
import { money } from "@/modules/calendar/model";
import { chartPeriods, financeSeries, monthTotals, type ChartPeriod, type DailyBalance } from "./monthly-finance";
import styles from "./financial-summary.module.css";

const metrics = [
  { key: "revenue", card: "Ganhos do mês", label: "Ganhos", icon: ArrowDownLeft },
  { key: "expenses", card: "Despesas do mês", label: "Despesas", icon: ArrowUpRight },
  { key: "profit", card: "Lucro líquido", label: "Lucro líquido", icon: Wallet },
] as const;
const percent = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });

function linePath(points: { x: number; y: number }[]) {
  const [first, ...rest] = points;
  let previous = first;
  return rest.reduce((path, point) => {
    const middle = (previous.x + point.x) / 2;
    const curve = ` C ${middle} ${previous.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
    previous = point;
    return path + curve;
  }, `M ${first.x} ${first.y}`);
}

function chartScale(values: number[]) {
  const minimum = Math.min(0, ...values);
  const maximum = Math.max(0, ...values);
  const rough = (maximum - minimum) / 4 || 100;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find(size => size * magnitude >= rough) ?? 10) * magnitude;
  const lower = Math.floor(minimum / step) * step;
  const upper = Math.ceil(maximum / step) * step || (lower === 0 ? step : 0);
  const ticks = Array.from({ length: Math.round((upper - lower) / step) + 1 }, (_, index) => upper - index * step);
  return { lower, upper, ticks };
}

function FinanceChart({ points }: { points: ReturnType<typeof financeSeries> }) {
  const id = useId();
  const [selected, setSelected] = useState(points.length - 1);
  const targets = useRef<(HTMLButtonElement | null)[]>([]);
  const active = Math.min(selected, points.length - 1);
  const point = points[active];
  const scale = chartScale(points.flatMap(item => metrics.map(({ key }) => item[key])));
  const width = 800;
  const height = 240;
  const xAt = (index: number) => (index + .5) * width / points.length;
  const yAt = (value: number) => 8 + (scale.upper - value) / (scale.upper - scale.lower) * (height - 16);
  const firstX = xAt(0);
  const lastX = xAt(points.length - 1);
  const visibleLabels = new Set(Array.from({ length: Math.min(5, points.length) }, (_, index) =>
    Math.round(index * (points.length - 1) / Math.max(1, Math.min(5, points.length) - 1))));

  return <>
    <div className={styles.readout} aria-live="polite" aria-atomic="true">
      <strong>{point.fullLabel}</strong>
      <div>{metrics.map(({ key, label }) => <span key={key} className={styles[key]}>
        <i aria-hidden="true" />{label} <b>{money(point[key])}</b>
      </span>)}</div>
    </div>
    <div className={styles.chart}>
      <div className={styles.axis} aria-hidden="true">
        {scale.ticks.map(tick => <span key={tick} style={{ top: `${yAt(tick) / height * 100}%` }}>{compact.format(tick / 100)}</span>)}
      </div>
      <div className={styles.plot}>
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>{metrics.map(({ key }) => <linearGradient key={key} id={`${id}-${key}`} x2="0" y2="100%" className={styles[key]}>
            <stop offset="0%" stopColor="currentColor" stopOpacity=".13" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>)}</defs>
          {scale.ticks.map(tick => <line key={tick} x1="0" x2={width} y1={yAt(tick)} y2={yAt(tick)}
            className={tick === 0 ? styles.zero : styles.gridline} />)}
          {metrics.map(({ key }) => {
            const positions = points.map((item, index) => ({ x: xAt(index), y: yAt(item[key]) }));
            const path = linePath(positions);
            return <g className={styles[key]} key={key}>
              {points.length > 1 && <path d={`${path} L ${lastX} ${yAt(0)} L ${firstX} ${yAt(0)} Z`} fill={`url(#${id}-${key})`} />}
              <path d={path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </g>;
          })}
          <line className={styles.cursor} x1={xAt(active)} x2={xAt(active)} y1="0" y2={height} />
        </svg>
        {metrics.map(({ key }) => <span key={key} className={`${styles.dot} ${styles[key]}`} aria-hidden="true"
          style={{ left: `${xAt(active) / width * 100}%`, top: `${yAt(point[key]) / height * 100}%` }} />)}
        <div className={styles.targets}>
          {points.map((item, index) => <button key={item.date} type="button" ref={element => { targets.current[index] = element; }}
            aria-label={`${item.fullLabel}, ganhos ${money(item.revenue)}, despesas ${money(item.expenses)}, lucro líquido ${money(item.profit)}`}
            tabIndex={index === active ? 0 : -1} onPointerEnter={event => { if (event.pointerType === "mouse") setSelected(index); }}
            onFocus={() => setSelected(index)} onClick={() => setSelected(index)}
            onKeyDown={event => {
              const next = event.key === "ArrowRight" ? index + 1 : event.key === "ArrowLeft" ? index - 1 :
                event.key === "Home" ? 0 : event.key === "End" ? points.length - 1 : null;
              if (next === null) return;
              event.preventDefault();
              targets.current[Math.max(0, Math.min(next, points.length - 1))]?.focus();
            }} />)}
        </div>
      </div>
      <div className={styles.labels} aria-hidden="true">
        {points.map((item, index) => visibleLabels.has(index) && <span key={item.date}
          style={{ left: `${xAt(index) / width * 100}%` }}>{item.label}</span>)}
      </div>
    </div>
  </>;
}

export function FinancialSummary({ rows, today }: { rows: DailyBalance[] | null; today: string }) {
  const [period, setPeriod] = useState<ChartPeriod>("current");
  const current = monthTotals(rows ?? [], today, "current");
  const previous = monthTotals(rows ?? [], today, "previous");
  const series = financeSeries(rows ?? [], today, period);
  const hasMovements = series.some(point => point.revenue !== 0 || point.expenses !== 0);
  return <section className={styles.summary} aria-labelledby="dashboard-finance-title">
    <header className={styles.heading}>
      <div><h2 id="dashboard-finance-title">Resumo financeiro</h2><p>Recebimentos e pagamentos confirmados</p></div>
      <Link href="/ferramentas/financeiro">Abrir Financeiro <ArrowUpRight size={15} aria-hidden="true" /></Link>
    </header>
    {rows === null ? <p className={styles.empty} role="status">Não foi possível carregar o resumo financeiro agora.</p> : <>
      <div className={styles.metrics}>
        {metrics.map(({ key, card, icon: Icon }) => {
          const baseline = previous[key];
          const change = baseline === 0 ? null : (current[key] - baseline) / Math.abs(baseline);
          return <article className={styles.metric} key={key}>
            <h3><Icon size={16} aria-hidden="true" />{card}</h3>
            <strong>{money(current[key])}</strong>
            {change !== null && <small><b>{percent.format(change)}</b> em relação ao mês anterior</small>}
          </article>;
        })}
      </div>
      <section className={styles.graph} aria-labelledby="dashboard-finance-chart">
        <header className={styles.graphHeader}>
          <h3 id="dashboard-finance-chart">Evolução financeira</h3>
          <select aria-label="Período do gráfico financeiro" value={period} onChange={event => setPeriod(event.target.value as ChartPeriod)}>
            {Object.entries(chartPeriods).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </header>
        {hasMovements ? <FinanceChart key={`${period}-${today}`} points={series} /> :
          <p className={styles.empty}>Nenhum recebimento ou pagamento confirmado neste período.</p>}
      </section>
    </>}
  </section>;
}
