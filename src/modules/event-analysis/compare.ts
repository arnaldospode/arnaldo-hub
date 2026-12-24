import { groups, summarize, expenseTotals, type AnalyzedEvent } from "@/modules/event-analysis/model";
type Value = number | null;
const ratio = (a: Value, b: Value) => (a === null || !b ? null : a / b);
export function editions(events: AnalyzedEvent[], grouped: boolean) {
  return groups(
    [...new Map(events.map((e) => [e.id, e])).values()].sort((a, b) =>
      a.event_date.localeCompare(b.event_date),
    ),
    (e) =>
      grouped && e.seriesName && e.edition
        ? JSON.stringify([e.seriesName, e.edition]).toLowerCase()
        : e.id,
  ).map((group) => {
    const first = group.items[0];
    const title =
      grouped && first.seriesName && first.edition
        ? first.seriesName + " · " + first.edition
        : first.title;
    return {
      ...group,
      label:
        title +
        " · " +
        first.event_date.split("-").reverse().join("/") +
        " · " +
        first.city,
    };
  });
}
export function metrics(
  rows: AnalyzedEvent[],
  windowKey: "sold" | "sold7" | "sold15" | "sold30",
) {
  const sum = (key: keyof AnalyzedEvent["stats"]) => {
    let total = 0;
    for (const row of rows) {
      const value = row.stats[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
        return null;
      total += value;
    }
    return total;
  };
  const days = new Set(rows.map((e) => e.event_date)).size;
  const games = sum("games"),
    sold = sum(windowKey),
    published = sum("published"),
    orders = sum("orders");
  const count = (label: string, value: Value) => ({
    label,
    value,
    unit: "",
    direction: 0,
  });
  const gain = (label: string, value: Value, unit = "R$") => ({
    label,
    value,
    unit,
    direction: 1,
  });
  const cost = (label: string, value: number) => ({
    label,
    value,
    unit: "R$",
    direction: -1,
  });
  const sales = [
    gain("Fotos vendidas", sold, ""),
    gain("Vendas por dia", ratio(sold, days), ""),
    gain("Vendas por jogo ou prova", ratio(sold, games), ""),
  ];
  if (windowKey !== "sold") return sales;
  const totals = summarize(rows);
  const expenses = new Map(expenseTotals(rows));
  const fuel = expenses.get("Combustível") ?? 0,
    food = expenses.get("Alimentação") ?? 0,
    lodging = expenses.get("Hospedagem") ?? 0;
  const received = totals.gross - totals.fees;
  const hours =
    totals.timed === rows.length
      ? rows.reduce((acc, row) => acc + row.hours, 0)
      : null;
  return [
    gain("Lucro líquido", totals.profit),
    gain("Lucro por dia", ratio(totals.profit, days)),
    gain("Lucro por hora", ratio(totals.profit, hours)),
    gain("Margem", totals.margin, "%"),
    count("Dias de cobertura", days),
    count("Jogos ou provas", games),
    count("Horas de cobertura", sum("coverage")),
    count("Horas de edição", sum("editing")),
    count("Horas registradas", hours),
    count("Fotos produzidas", sum("produced")),
    count("Fotos publicadas", published),
    ...sales,
    gain("Vendidas / publicadas", ratio(sold, published), "%"),
    gain("Pedidos", orders, ""),
    gain("Faturamento bruto", totals.gross),
    cost("Comissões", totals.fees),
    gain("Receita após comissões", received),
    cost("Combustível", fuel),
    cost("Alimentação", food),
    cost("Hospedagem", lodging),
    cost("Outros custos", totals.expenses - fuel - food - lodging),
    cost("Despesas", totals.expenses),
    gain("Ticket médio bruto", ratio(totals.gross, orders)),
    gain("Receita por foto vendida", ratio(received, sold)),
  ];
}
export function difference(base: Value, value: Value) {
  const delta = base === null || value === null ? null : value - base;
  return {
    delta,
    rate: delta === null || base === null || base <= 0 ? null : delta / base,
  };
}
