"use client";
import { useState } from "react";
import { money } from "@/modules/calendar/model";
import { percent, type AnalyzedEvent } from "./model";
import { difference, editions, metrics } from "./compare";

const windows = {
  sold: "Todo o resultado",
  sold7: "Primeiros 7 dias",
  sold15: "Primeiros 15 dias",
  sold30: "Primeiros 30 dias",
};
const format = (value: number | null, unit: string) =>
  value === null
    ? "—"
    : unit === "R$"
      ? money(value)
      : unit === "%"
        ? percent(value)
        : value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export function Comparator({
  events,
  today,
}: {
  events: AnalyzedEvent[];
  today: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="ea-panel ea-section compare"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Comparador de Eventos</summary>
      {open && <Comparison events={events} today={today} />}
    </details>
  );
}
function Comparison({
  events,
  today,
}: {
  events: AnalyzedEvent[];
  today: string;
}) {
  const [grouped, setGrouped] = useState(false);
  const [filters, setFilters] = useState({
    year: "",
    sport: "",
    city: "",
    from: "",
    until: "",
  });
  const [ids, setIds] = useState<string[]>([]);
  const [windowKey, setWindow] = useState<keyof typeof windows>("sold");
  const [index, setIndex] = useState(0);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const all = editions(events, grouped);
  const choices = all.filter((group) =>
    group.items.some(
      (e) =>
        (!filters.year || e.event_date.startsWith(filters.year)) &&
        (!filters.city || e.city === filters.city) &&
        (!filters.sport || e.sport === filters.sport) &&
        e.event_date >= filters.from &&
        e.event_date <= (filters.until || today),
    ),
  );
  const selected = ids.flatMap((id) => all.filter((group) => group.key === id));
  const results = selected.map((group) => metrics(group.items, windowKey));
  const data =
    results[0]?.map((metric, i) => {
      const cells = results.map((result, j) => {
        const value = result[i].value;
        const { delta, rate } = difference(metric.value, value);
        const trend = delta === null || !delta ? "" : delta > 0 ? "↑" : "↓";
        const diff =
          delta === null
            ? "—"
            : metric.unit === "%"
              ? format(delta * 100, "") + " p.p."
              : format(delta, metric.unit);
        return {
          value,
          text: format(value, metric.unit),
          diff: j ? diff : "Base",
          rate: j && rate !== null ? percent(rate) : "—",
          trend,
          color: Math.sign((delta ?? 0) * metric.direction),
        };
      });
      return { ...metric, cells };
    }) ?? [];
  const active = data[index];
  const max = Math.max(
    1,
    ...(active?.cells.map((cell) => Math.abs(cell.value ?? 0)) ?? []),
  );
  const insights = selected.slice(1).flatMap((group, i) => {
    const notes: string[] = [];
    for (const label of ["Fotos vendidas", "Lucro por dia", "Lucro por hora"]) {
      const cell = data.find((row) => row.label === label)?.cells[i + 1];
      if (cell?.trend && cell.rate !== "—")
        notes.push(label + " " + cell.trend + " " + cell.rate.replace("-", ""));
    }
    const trend = (label: string) =>
      data.find((row) => row.label === label)?.cells[i + 1].trend;
    if (trend("Faturamento bruto") === "↑" && trend("Margem") === "↓")
      notes.push("O faturamento cresceu e a margem caiu.");
    if (trend("Horas de edição") === "↓" && trend("Fotos vendidas") === "↑")
      notes.push("Menos horas de edição e mais vendas.");
    if (
      trend("Fotos publicadas") === "↓" &&
      trend("Vendidas / publicadas") === "↑"
    )
      notes.push("Menos publicações e maior proporção vendida.");
    return notes.length ? [group.label + " · " + notes.join(" · ")] : [];
  });
  async function download(type: "pdf" | "xlsx") {
    setBusy(true);
    setError(false);
    try {
      const { exportReport } = await import("@/modules/finance/reports");
      const dates = selected
        .flatMap((group) => group.items.map((e) => e.event_date))
        .sort();
      await exportReport(
        {
          filename: "comparador",
          title: "Comparador de Eventos",
          brand: { name: "Fotógrafo Esportivo Hub", logo: "" },
          range: { from: dates[0], until: dates.at(-1)! },
          highlights: [
            ["Período", windows[windowKey]],
            ["Referência", "Evento 1"],
          ],
          columns: ["Evento", "Indicador", "Valor", "Diferença", "Variação"],
          rows: selected.flatMap((group, j) =>
            data.map((row) => {
              const cell = row.cells[j];
              return [
                j + 1 + " · " + group.label,
                row.label,
                cell.text,
                cell.diff,
                cell.rate,
              ];
            }),
          ),
        },
        type,
      );
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <p>
        Filtre a lista e adicione duas ou mais coberturas. A primeira será a
        referência. As escolhas ficam salvas nesta tela ao trocar de ano.
      </p>
      <label>
        <input
          type="checkbox"
          checked={grouped}
          onChange={(e) => {
            setGrouped(e.target.checked);
            setIds([]);
          }}
        />{" "}
        Reunir rodadas por campeonato e edição
      </label>
      {grouped && (
        <p>
          Defina a série e a edição no Calendário, em Desempenho. A comparação
          inclui a edição inteira, inclusive rodadas fora do filtro.
        </p>
      )}
      <div className="ea-filters">
        {(["year", "sport", "city"] as const).map((key) => (
          <label className="ea-field" key={key}>
            {{ year: "Ano", sport: "Modalidade", city: "Cidade" }[key]}
            <select
              value={filters[key]}
              onChange={(e) =>
                setFilters({ ...filters, [key]: e.target.value })
              }
            >
              <option value="">Todos</option>
              {[
                ...new Set(
                  events.map((e) =>
                    key === "year" ? e.event_date.slice(0, 4) : e[key],
                  ),
                ),
              ]
                .sort()
                .map((value) => (
                  <option key={value}>{value}</option>
                ))}
            </select>
          </label>
        ))}
        {(["from", "until"] as const).map((key) => (
          <label className="ea-field" key={key}>
            {key === "from" ? "Início" : "Fim"}
            <input
              type="date"
              max={today}
              value={filters[key]}
              onChange={(e) =>
                setFilters({ ...filters, [key]: e.target.value })
              }
            />
          </label>
        ))}
      </div>
      <label className="ea-field">
        Adicionar à comparação
        <select value="" onChange={(e) => setIds([...ids, e.target.value])}>
          <option value="" disabled>
            {choices.length
              ? "Escolher evento ou edição"
              : "Nenhum evento neste período"}
          </option>
          {choices.map((group) => (
            <option
              key={group.key}
              value={group.key}
              disabled={ids.includes(group.key)}
            >
              {group.label} · {group.items.length} registro(s)
            </option>
          ))}
        </select>
      </label>
      <div className="ea-rank-controls">
        {selected.map((group, i) => (
          <button
            type="button"
            key={group.key}
            aria-label={"Remover " + group.label}
            onClick={() => setIds(ids.filter((id) => id !== group.key))}
          >
            {i === 0 ? "Base · " : ""}
            {group.label} ×
          </button>
        ))}
      </div>
      {selected.length >= 2 && active && (
        <>
          <div className="ea-rank-controls">
            <label className="ea-field">
              Após a publicação
              <select
                value={windowKey}
                onChange={(e) => {
                  setWindow(e.target.value as keyof typeof windows);
                  setIndex(0);
                }}
              >
                {Object.entries(windows).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ea-field">
              Indicador do gráfico
              <select
                value={index}
                onChange={(e) => setIndex(Number(e.target.value))}
              >
                {data.map((metric, i) => (
                  <option key={metric.label} value={i}>
                    {metric.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="ea-cards">
            {selected.map((group, i) => (
              <article className="ea-card ea-panel" key={group.key}>
                <span>{group.label}</span>
                <strong>{active.cells[i].text}</strong>
                <i
                  style={{
                    height: 6,
                    width:
                      (Math.abs(active.cells[i].value ?? 0) / max) * 100 + "%",
                    background:
                      (active.cells[i].value ?? 0) < 0
                        ? "var(--danger)"
                        : "var(--accent)",
                  }}
                />
                <small>
                  {active.cells[i].diff} · {active.cells[i].rate}
                </small>
              </article>
            ))}
          </div>
          <p>
            Diferenças em relação à base. Traço indica dado ausente ou cálculo
            indisponível. Dias correspondem às datas distintas do Calendário.
            Receita por competência, antes da baixa.
          </p>
          {windowKey !== "sold" && (
            <p>
              Somente vendas acumuladas registradas em Desempenho para o
              intervalo completo. Valores financeiros não têm histórico por dia
              de venda.
            </p>
          )}
          <div className="comparison-scroll" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Indicador</th>
                  {selected.map((group) => (
                    <th key={group.key}>{group.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.label}>
                    <th scope="row">{row.label}</th>
                    {row.cells.map((cell, j) => (
                      <td key={selected[j].key}>
                        {cell.text}
                        {j > 0 && (
                          <small data-sign={cell.color}>
                            {cell.trend} {cell.diff} · {cell.rate}
                          </small>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2>Insights da comparação</h2>
          {insights.length ? (
            insights.map((note, i) => <p key={i}>{note}</p>)
          ) : (
            <p>Sem variações comparáveis com os dados disponíveis.</p>
          )}
          <div className="ea-rank-controls">
            <button disabled={busy} onClick={() => download("pdf")}>
              Baixar PDF
            </button>
            <button disabled={busy} onClick={() => download("xlsx")}>
              Baixar Excel
            </button>
          </div>
          {error && <p role="alert">Falha ao exportar. Tente novamente.</p>}
        </>
      )}
    </>
  );
}
