"use client";

import { tools } from "@/modules/tools";
import Link from "next/link";
import { useState } from "react";
import { ArrowDownToLine, CalendarDays, ChartNoAxesCombined, CircleDollarSign, Clock3, Lightbulb, Percent, TrendingUp, Wallet } from "lucide-react";
import { prettyDate } from "@/modules/calendar/dates";
import { money } from "@/modules/calendar/model";
import {
  analysisRanges, change, emptyFilters, expenseTotals, filteredEvents, groups, insights, metricLabels,
  metricValue, percent, periodLabels, platformGroup, recurringKey, summarize, weekday,
  type AnalysisPeriod, type AnalyzedEvent, type Filters, type Metric,
} from "./model";
import "./view.css";

const shortDate = (date: string) => prettyDate(date, { day: "2-digit", month: "short", year: "numeric" });
const monthly = (events: AnalyzedEvent[]) => groups(events, event => event.event_date.slice(0, 7))
  .sort((a, b) => a.key.localeCompare(b.key));
const monthLabel = (month: string) => prettyDate(month + "-01", { month: "short", year: "numeric" });
const number = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });
const chartLabels = {
  monthly: "Resultados por mês", sport: "Rentabilidade por modalidade", city: "Rentabilidade por cidade",
  weekday: "Lucro médio por dia da semana", average: "Lucro médio por mês",
  recurring: "Comparação de eventos recorrentes", expenses: "Despesas por categoria",
} as const;
type ChartType = keyof typeof chartLabels;
type ChartRow = { key: string; label: string; values: number[]; detail?: string; event?: AnalyzedEvent };
const rankLabels = {
  best: "Eventos mais lucrativos", worst: "Eventos menos lucrativos",
  sport: "Modalidades esportivas", city: "Cidades", weekday: "Dias da semana", platform: "Plataformas",
} as const;
type RankType = keyof typeof rankLabels;
const formatters = [String, money, money, money, money, money, money, percent, money] as const;
const cards = [
  ["count", "Eventos no período", CalendarDays], ["gross", "Faturamento bruto", CircleDollarSign],
  ["fees", "Comissões", Percent], ["revenue", "Receitas líquidas", CircleDollarSign],
  ["expenses", "Total de despesas", Wallet], ["profit", "Lucro líquido", TrendingUp],
  ["average", "Lucro médio por evento", ChartNoAxesCombined], ["margin", "Margem de lucro", Percent],
  ["hourly", "Ganho médio por hora", Clock3],
] as const;

function dimension(events: AnalyzedEvent[], selected: RankType) {
  switch (selected) {
    case "sport": return groups(events, event => event.sport);
    case "city": return groups(events, event => event.city);
    case "weekday": return groups(events, weekday);
    case "platform": return groups(events, platformGroup);
    default: return groups(events, event => event.id);
  }
}

function Select<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: ReadonlyArray<readonly [T, string]>; onChange: (value: T) => void;
}) {
  return <label className="ea-field"><span>{label}</span><select aria-label={label} value={value} onChange={event => onChange(event.target.value as T)}>
    {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
  </select></label>;
}

const options = <T extends string>(labels: Record<T, string>) => Object.entries(labels) as [T, string][];
const choices = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b, "pt-BR"))
  .map(value => [value, value] as const);

function Chart({ rows, labels, onEvent }: { rows: ChartRow[]; labels: string[]; onEvent: (event: AnalyzedEvent) => void }) {
  const [active, setActive] = useState("");
  const max = rows.reduce((limit, row) => row.values.reduce((inner, x) => Math.max(inner, Math.abs(x)), limit), 1);
  const selected = rows.find(row => row.key === active) ?? rows.at(-1);
  if (!selected) return <p className="ea-empty">Ainda não há dados suficientes para este gráfico.</p>;
  const negative = rows.some(row => row.values.some(value => value < 0));
  return <>
    <div className="ea-legend">{labels.map((label, i) => <span key={label}><i className={`ea-tone-${i}`} />{label}</span>)}</div>
    <div className="ea-chart" aria-label="Dados do gráfico">
      {rows.map(row => {
        const summary = labels.map((label, i) => `${label}: ${money(row.values[i])}`).join(", ");
        return <button key={row.key} type="button" className="ea-chart-row" aria-pressed={row.key === selected.key}
          aria-label={`${row.label}, ${summary}`} onPointerEnter={() => setActive(row.key)}
          onFocus={() => setActive(row.key)} onClick={() => row.event ? onEvent(row.event) : setActive(row.key)}>
          <span>{row.label}{row.detail && <small>{row.detail}</small>}</span>
          <span className="ea-plot" data-negative={negative}>
            {row.values.map((value, i) => <span key={labels[i]} className="ea-track"><i className={`ea-tone-${i}`}
              style={{ width: `${Math.abs(value) / max * (negative ? 50 : 100)}%`,
                left: negative ? `${value < 0 ? 50 + value / max * 50 : 50}%` : 0 }} /></span>)}
          </span>
        </button>;
      })}
    </div>
    <div className="ea-chart-readout"><strong>{selected.label}</strong>
      {labels.map((label, i) => <span key={label}>{label} <b>{money(selected.values[i])}</b></span>)}</div>
  </>;
}

export function EventAnalysis({ events, today }: { events: AnalyzedEvent[]; today: string }) {
  const [period, setPeriod] = useState<AnalysisPeriod>("mes");
  const [custom, setCustom] = useState({ from: today.slice(0, 7) + "-01", until: today });
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [chart, setChart] = useState<ChartType>("monthly");
  const [series, setSeries] = useState("");
  const [ranking, setRanking] = useState<RankType>("best");
  const [metric, setMetric] = useState<Metric>("profit");
  const [limit, setLimit] = useState(10);
  const [detail, setDetail] = useState<AnalyzedEvent>();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const ranges = analysisRanges(period, today, custom);
  const current = ranges ? filteredEvents(events, ranges.range, filters) : [];
  const previous = ranges ? filteredEvents(events, ranges.previous, filters) : [];
  const summary = summarize(current);
  const baseline = summarize(previous);
  const notes = insights(current, previous);
  const recurring = groups(current, recurringKey).filter(group => group.count > 1);
  const recurrence = recurring.find(item => item.key === series) ?? recurring[0];
  const rankingRows = dimension(current, ranking).sort((a, b) => {
    if (a[metric] === null) return b[metric] === null ? 0 : 1;
    if (b[metric] === null) return -1;
    return (ranking === "worst" ? a[metric] - b[metric] : b[metric] - a[metric]) || a.key.localeCompare(b.key);
  });

  const [chartRows, chartSeries] = ((): [ChartRow[], string[]] => {
    switch (chart) {
      case "monthly": return [monthly(current).map(row => ({ key: row.key, label: monthLabel(row.key),
        values: [row.gross, row.expenses, row.profit] })), ["Faturamento", "Despesas", "Lucro líquido"]];
      case "average": return [monthly(current).map(row => ({ key: row.key, label: monthLabel(row.key),
        values: [row.average ?? 0], detail: `${row.count} eventos` })), ["Lucro médio por evento"]];
      case "expenses": return [expenseTotals(current).map(([key, value]) => ({ key, label: key, values: [value] })), ["Despesas"]];
      case "recurring": return [[...(recurrence?.items ?? [])].sort((a, b) => a.event_date.localeCompare(b.event_date))
        .map(event => ({ key: event.id, label: shortDate(event.event_date), values: [event.gross, event.expenses, event.profit], event })),
        ["Faturamento", "Despesas", "Lucro líquido"]];
      default: {
        const key = chart === "weekday" ? "average" : "profit";
        return [dimension(current, chart).sort((a, b) => b[key]! - a[key]!).map(row => ({
          key: row.key, label: row.key, detail: `${row.count} eventos`, values: [row[key] ?? 0],
        })), [metricLabels[key]]];
      }
    }
  })();
  const updateFilter = (key: keyof Filters, value: string) => {
    setFilters(old => ({ ...old, [key]: value }));
    setLimit(10);
  };
  const firstEventDate = events.reduce((first, event) => event.event_date < first ? event.event_date : first, today);
  const showHistory = () => {
    setCustom({ from: firstEventDate, until: today });
    setPeriod("personalizado");
    setLimit(10);
  };
  const coverage = {
    sport: choices(events.map(event => event.sport)),
    city: choices(events.map(event => event.city)),
    platform: choices(events.flatMap(event => event.platforms.length ? event.platforms : ["Não informado"])),
    event: [...events].sort((a, b) => b.event_date.localeCompare(a.event_date) || a.title.localeCompare(b.title))
      .map(event => [event.id, `${event.title} · ${shortDate(event.event_date)} · ${event.city}`] as const),
  };

  async function download(format: "pdf" | "csv" | "xlsx") {
    if (!ranges || !current.length || exporting) return;
    setExporting(true);
    setExportError(false);
    try {
      const { exportReport } = await import("@/modules/finance/reports");
      await exportReport({
        title: "Análise de Eventos", filename: "analise-de-eventos", range: ranges.range, brand: { name: "Fotógrafo Esportivo Hub", logo: "" },
        columns: ["Data", "Evento", "Modalidade", "Cidade", "Plataformas", "Faturamento (R$)", "Comissões (R$)",
          "Despesas (R$)", "Lucro (R$)", "Margem", "Horas", "Lucro/h (R$)"],
        rows: [...current].sort((a, b) => a.event_date.localeCompare(b.event_date)).map(event => [
          event.event_date, event.title, event.sport, event.city, event.platforms.join(", "), event.gross / 100,
          event.fees / 100, event.expenses / 100, event.profit / 100, event.gross > 0 ? percent(event.profit / event.gross) : "",
          event.hours || "", event.hours ? Number((event.profit / event.hours / 100).toFixed(2)) : "",
        ]),
        highlights: cards.map(([key, title], index) => {
          const value = summary[key];
          return [title, value === null ? "—" : formatters[index](value)];
        }),
      }, format);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return <section className="ea-page">
    <header className="ea-header">
      <div><h1>Análise de Eventos</h1><p>Compare o resultado das suas coberturas por modalidade, cidade e plataforma.</p></div>
      <details className="ea-export">
        <summary aria-disabled={!current.length}><ArrowDownToLine size={17} /> Exportar</summary>
        <div>{([["pdf", "PDF"], ["csv", "CSV"], ["xlsx", "Excel"]] as const).map(([id, title]) =>
          <button key={id} type="button" disabled={exporting || !current.length} onClick={() => download(id)}>{title}</button>)}</div>
      </details>
    </header>
    {exportError && <p role="alert">Não foi possível exportar a análise. Tente novamente.</p>}
    <Link className="ea-panel ea-section text-[var(--accent)] font-semibold" href={tools.comparator.href}>Abrir Comparador de Eventos →</Link>
    <div className="ea-panel ea-filters">
      <Select label="Período" value={period} options={options(periodLabels)} onChange={value => { setPeriod(value); setLimit(10); }} />
      {period === "personalizado" && <>
        <label className="ea-field"><span>De</span><input aria-label="De" type="date" value={custom.from} max={today}
          onChange={event => setCustom(old => ({ ...old, from: event.target.value }))} /></label>
        <label className="ea-field"><span>Até</span><input aria-label="Até" type="date" value={custom.until} min={custom.from} max={today}
          onChange={event => setCustom(old => ({ ...old, until: event.target.value }))} /></label>
      </>}
      {([["sport", "Modalidade"], ["city", "Cidade"], ["platform", "Plataforma"], ["event", "Evento"]] as const).map(([key, label]) =>
        <Select key={key} label={label} value={filters[key]} options={[[ "", "Todos" ], ...coverage[key]]}
          onChange={value => updateFilter(key, value)} />)}
      {events.length > 0 && <button type="button" onClick={showHistory}>Todo o histórico</button>}
      {Object.values(filters).some(Boolean) && <button type="button" onClick={() => { setFilters(emptyFilters); setLimit(10); }}>Limpar filtros</button>}
    </div>
    {!ranges ? <div className="ea-panel"><p role="alert">Informe um intervalo válido, com data final até hoje.</p></div> : <>
      <div className="ea-scope">
        <strong>{shortDate(ranges.range.from)} a {shortDate(ranges.range.until)}</strong>
        <span>Comparação com {shortDate(ranges.previous.from)} a {shortDate(ranges.previous.until)}</span>
      </div>
      {!current.length ? <div className="ea-panel ea-empty">
        <CalendarDays size={26} /><h2>{events.length ? "Nenhuma cobertura neste recorte" : "Seu histórico começa no Calendário"}</h2>
        <p>{events.length ? "Altere o período ou os filtros para encontrar outros eventos." :
          "Eventos do Calendário com data até hoje aparecem automaticamente aqui."}</p>
        {!events.length && <Link href="/ferramentas/calendario">Abrir Calendário</Link>}
      </div> : <>
        <div className="ea-cards">{cards.map(([key, label, Icon], index) => {
          const value = summary[key];
          const delta = previous.length ? change(value, baseline[key]) : null;
          const points = key === "margin" && value !== null && baseline.margin !== null ? (value - baseline.margin) * 100 : null;
          return <article key={key} className="ea-panel ea-card"><span><Icon size={16} aria-hidden="true" />{label}</span>
            <strong>{value === null ? "—" : formatters[index](value)}</strong>
            <small>{points !== null ? `${points > 0 ? "+" : ""}${number.format(points)} p.p.` :
              delta === null ? "Sem base de comparação" : `${delta > 0 ? "+" : ""}${percent(delta)}`}
              {key === "hourly" && ` · ${summary.timed}/${summary.count} eventos com horas`}</small>
          </article>;
        })}</div>
        <div className="ea-main">
          <article className="ea-panel ea-section">
            <div className="ea-section-heading"><h2>Desempenho</h2><Select label="Gráfico" value={chart} options={options(chartLabels)} onChange={setChart} /></div>
            {chart === "recurring" && recurring.length > 0 && <Select label="Série de eventos" value={recurrence?.key ?? ""}
              options={recurring.map(group => [group.key, `${group.items[0].title} · ${group.items[0].city}`])} onChange={setSeries} />}
            <Chart key={chart + (chart === "recurring" ? recurrence?.key ?? "" : "")} rows={chartRows} labels={chartSeries} onEvent={setDetail} />
          </article>
          <article className="ea-panel ea-section">
            <div className="ea-section-heading"><h2><Lightbulb size={19} aria-hidden="true" /> Insights</h2></div>
            <p className="ea-muted">Análise de {summary.count} {summary.count === 1 ? "evento" : "eventos"}. Comparações de grupos usam pelo menos 3 eventos por grupo.</p>
            {notes.length ? <ul className="ea-insights">{notes.map(note => <li key={note}>{note}</li>)}</ul> :
              <p className="ea-empty">Ainda não há uma diferença relevante com amostra suficiente neste recorte.</p>}
          </article>
        </div>
        <article className="ea-panel ea-section">
          <div className="ea-section-heading"><h2>Rankings</h2><div className="ea-rank-controls">
            <Select label="Ranking" value={ranking} options={options(rankLabels)} onChange={value => { setRanking(value); setLimit(10); }} />
            <Select label="Ordenar por" value={metric} options={options(metricLabels)} onChange={value => { setMetric(value); setLimit(10); }} />
          </div></div>
          {ranking === "platform" && <p className="ea-muted">Eventos com mais de uma plataforma ficam em um grupo próprio para preservar os totais.</p>}
          <ol className="ea-ranks">
            {rankingRows.slice(0, limit).map((row, index) => {
              const event = ranking === "best" || ranking === "worst" ? row.items[0] : undefined;
              const heading = <><strong>{event?.title ?? row.key}</strong><small>{event ?
                `${shortDate(event.event_date)} · ${event.city}` : `${row.count} ${row.count === 1 ? "evento" : "eventos"}`}</small></>;
              return <li key={row.key}><span className="ea-rank-number">{index + 1}</span>
                {event ? <button type="button" onClick={() => setDetail(event)}>{heading}</button> : <span>{heading}</span>}
                <strong className="ea-rank-value">{metricValue(row[metric], metric)}</strong></li>;
            })}
          </ol>
          {rankingRows.length > limit && <button type="button" className="ea-more" onClick={() => setLimit(count => count + 10)}>Mostrar mais</button>}
        </article>
      </>}
      <p className="ea-muted ea-method">A análise inclui eventos até hoje, mesmo com status Planejado ou Confirmado. Eventos cancelados ficam fora. Os valores são agrupados pela data da cobertura. Incluem lançamentos por competência, mesmo sem baixa. Previsões da Calculadora, transferências e investimentos ficam fora da análise. O lucro desconta comissões e despesas.</p>
    </>}
    {detail && current.some(event => event.id === detail.id) &&
      <dialog className="ea-dialog" ref={node => { if (node && !node.open) node.showModal(); }}
        aria-labelledby="ea-detail-title" onClose={() => setDetail(undefined)}>
        <form method="dialog"><button type="submit">Fechar</button></form>
        <h2 id="ea-detail-title">{detail.title}</h2><p>{shortDate(detail.event_date)} · {detail.city}</p>
        <dl>{([["Faturamento bruto", detail.gross], ["Comissões", detail.fees], ["Despesas", detail.expenses],
          ["Lucro líquido", detail.profit]] as const).map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}</dl>
        {Object.keys(detail.categories).length > 0 && <details><summary>Despesas por categoria</summary>
          <dl>{expenseTotals([detail]).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{money(value)}</dd></div>)}</dl></details>}
        <Link href={`/ferramentas/calendario?data=${detail.event_date}&evento=${detail.id}`}>Abrir evento no Calendário</Link>
      </dialog>}
  </section>;
}
