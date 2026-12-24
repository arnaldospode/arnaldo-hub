"use client";

import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, TrendingUp, Wallet } from "lucide-react";
import { prettyDate } from "@/modules/calendar/dates";
import { money } from "@/modules/calendar/model";
import { dashboardMetrics, groupRows, metricsMonth, monthlyAverage, revenueBreakdown } from "./analysis";
import { inRange, kinds, net, paidIndex, remaining, type Entry, type FinancialData, type Range, type Regime } from "./model";

const series = [
  { key: "revenue", label: "Receitas", style: "revenue" },
  { key: "expenses", label: "Despesas", style: "expenses" },
  { key: "profit", label: "Lucro líquido", style: "profit" },
] as const;

export function Overview({ data, range, regime, detail, ledger, due }: {
  data: FinancialData; range: Range; regime: Regime; detail: (entry: Entry) => void; ledger: () => void; due: () => void;
}) {
  const [active, setActive] = useState("");
  const metrics = dashboardMetrics(data, data.entries, range, regime);
  const multiMonth = range.from.slice(0, 7) !== range.until.slice(0, 7);
  const groups = groupRows(metrics.rows, row => multiMonth ? metricsMonth(row.date) : row.date)
    .sort((a, b) => a.label.localeCompare(b.label));
  const highlighted = groups.find(row => row.label === active) ?? groups.at(-1);
  const payments = paidIndex(data.payments);
  const pending = data.entries
    .filter(entry => inRange(entry.due, range) && entry.due >= data.today)
    .map(entry => ({ entry, value: remaining(entry, payments.get(entry.id) ?? []) }))
    .filter(item => item.value > 0)
    .sort((a, b) => a.entry.due.localeCompare(b.entry.due)).slice(0, 5);
  const recent = data.entries.filter(entry => inRange(entry.competence, range))
    .sort((a, b) => b.competence.localeCompare(a.competence) || b.due.localeCompare(a.due)).slice(0, 5);
  const breakdown = revenueBreakdown(metrics.rows);
  const average = monthlyAverage(data, regime);
  const stats = [
    { label: "Receitas líquidas", value: metrics.revenue, Icon: ArrowDownLeft, notes: [
      breakdown.fees > 0 && `Bruto ${money(breakdown.gross)} − comissões ${money(breakdown.fees)}`,
      breakdown.unlinked > 0 && `${money(breakdown.unlinked)} sem evento vinculado, fora do Calendário e da Análise`,
    ] },
    { label: "Despesas", value: metrics.expenses, Icon: ArrowUpRight },
    { label: "Lucro líquido", value: metrics.profit, Icon: TrendingUp },
    { label: "Saldo disponível", value: metrics.balance, Icon: Wallet, notes: [
      metrics.receivable > 0 && `${money(metrics.receivable)} a receber. Marque como recebido para entrar no saldo.`,
    ] },
  ];
  const values = groups.flatMap(row => series.map(item => row[item.key]));
  const max = values.reduce((a, b) => Math.max(a, b), 1);
  const min = values.reduce((a, b) => Math.min(a, b), 0);
  const chartY = (value: number) => 145 - (value - min) * 130 / (max - min);
  const chartX = (index: number) => groups.length > 1 ? 18 + index * 564 / (groups.length - 1) : 300;
  const formatGroup = (value: string) => multiMonth
    ? prettyDate(value + "-01", { month: "short", year: "numeric" })
    : prettyDate(value, { day: "2-digit", month: "short" });

  return <>
    <section className="fin-overview-stats" aria-label="Indicadores principais">
      {stats.map(({ label, value, Icon, notes }, index) => <article className="fin-card fin-stat" key={label}>
        <span><Icon size={16} aria-hidden="true" />{label}</span>
        <strong data-negative={value < 0}>{money(value)}</strong>
        {index === 0 && average && <p className="fin-stat-average"><span>Média mensal</span><strong>{money(average.value)}</strong>
          <small>{average.months === 1 ? "último mês fechado" : `últimos ${average.months} meses fechados`}</small></p>}
        {notes?.map(note => note && <small key={note}>{note}</small>)}
      </article>)}
    </section>
    <section className="fin-card fin-evolution">
      <div className="fin-head">
        <h2>Evolução financeira</h2>
        {groups.length > 1 && <label>Detalhar período<select value={highlighted?.label} onChange={event => setActive(event.target.value)}>
          {groups.map(row => <option key={row.label} value={row.label}>{formatGroup(row.label)}</option>)}
        </select></label>}
      </div>
      {highlighted ? <>
        <svg className="fin-evolution-chart" viewBox="0 0 600 160" preserveAspectRatio="none" role="img" aria-label="Comparação de receitas, despesas e lucro no período">
          {[15, 58, 102, 145].map(y => <line key={y} x1="18" x2="582" y1={y} y2={y} className="fin-evolution-guide" />)}
          {min < 0 && <line x1="18" x2="582" y1={chartY(0)} y2={chartY(0)} className="fin-evolution-zero" />}
          {series.map(item => <g key={item.key} className={`fin-series-${item.style}`}>
            {groups.length > 1 && <polyline points={groups.map((row,index) => `${chartX(index)},${chartY(row[item.key])}`).join(" ")} />}
            <circle cx={chartX(groups.indexOf(highlighted))} cy={chartY(highlighted[item.key])} r="4" />
          </g>)}
        </svg>
        <div className="fin-chart-axis" aria-hidden="true"><span>{formatGroup(groups[0].label)}</span>{groups.length > 1 && <span>{formatGroup(groups.at(-1)!.label)}</span>}</div>
        <dl className="fin-evolution-values" aria-label={formatGroup(highlighted.label)}>
          {series.map(item => <div key={item.key}><dt><i className={`fin-series-${item.style}`} />{item.label}</dt><dd>{money(highlighted[item.key])}</dd></div>)}
        </dl>
      </> : <p className="fin-empty">Sem movimentações no período.</p>}
    </section>
    <div className="fin-overview-lists">
      <section className="fin-card">
        <div className="fin-head"><h2>Próximos vencimentos</h2><button type="button" className="fin-text-button" onClick={due}>Ver contas</button></div>
        {pending.length ? pending.map(({ entry, value }) => <button type="button" className="fin-preview-row" key={entry.id} onClick={() => detail(entry)}>
          <span><strong>{entry.description}</strong><small>{entry.kind === "receita" ? "A receber" : "A pagar"} · {prettyDate(entry.due, { dateStyle: "short" })}</small></span><strong>{money(value)}</strong>
        </button>) : <p className="fin-empty">Nenhum vencimento futuro neste período.</p>}
      </section>
      <section className="fin-card">
        <div className="fin-head"><h2>Últimos lançamentos</h2><button type="button" className="fin-text-button" onClick={ledger}>Ver lançamentos</button></div>
        {recent.length ? recent.map(entry => <button type="button" className="fin-preview-row" key={entry.id} onClick={() => detail(entry)}>
          <span><strong>{entry.description}</strong><small>{kinds[entry.kind]} · {prettyDate(entry.competence, { dateStyle: "short" })}</small></span><strong>{money(net(entry))}</strong>
        </button>) : <p className="fin-empty">Nenhum lançamento neste período.</p>}
      </section>
    </div>
  </>;
}
