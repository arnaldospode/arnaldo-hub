import { dateKey, parseDate, prettyDate, shiftDays } from "@/modules/calendar/dates";
import { eventResult, money, type CalendarEvent } from "@/modules/calendar/model";
import { inRange, periodRange, previousRange, type Entry, type Range } from "@/modules/finance/model";

export type EventInput = Pick<CalendarEvent, "id" | "title" | "event_date" | "sport" | "city" | "platform" |
  "earnings" | "fuel" | "food" | "lodging" | "extras" | "workflow"> & { status: string };
export type EntryInput = Pick<Entry, "event_id" | "kind" | "state" | "gross" | "fee" | "category" | "platform">;
type Amounts = { gross: number; fees: number; expenses: number; profit: number };
export type AnalyzedEvent = Amounts & Pick<EventInput, "id" | "title" | "event_date" | "sport" | "city"> & {
  stats: NonNullable<EventInput["workflow"]["performance"]>; seriesName: string; edition: string; hours: number; platforms: string[]; categories: Record<string, number>;
};
export const periodLabels = { mes: "Este mês", mesAnterior: "Mês anterior", dias30: "Últimos 30 dias",
  dias90: "Últimos 90 dias", ano: "Este ano", personalizado: "Período personalizado" } as const;
export type AnalysisPeriod = keyof typeof periodLabels;
export type Filters = { sport: string; city: string; platform: string; event: string };
export const emptyFilters: Filters = { sport: "", city: "", platform: "", event: "" };
const label = (value: string | null | undefined) => value?.trim() || "Não informado";

export function coverageRows(events: EventInput[], entries: EntryInput[], today: string): AnalyzedEvent[] {
  const linked = new Map<string, EntryInput[]>();
  for (const entry of entries) {
    if (!entry.event_id || entry.state !== "pendente" || (entry.kind !== "receita" && entry.kind !== "despesa")) continue;
    const list = linked.get(entry.event_id) ?? [];
    list.push(entry);
    linked.set(entry.event_id, list);
  }
  return events.filter(event => event.status !== "cancelado" && event.event_date <= today).map(event => {
    const categories = new Map<string, number>();
    const addExpense = (name: string, value: number) => {
      if (value) categories.set(name, (categories.get(name) ?? 0) + value);
    };
    const values = { earnings: event.earnings ?? 0, fuel: event.fuel ?? 0, food: event.food ?? 0,
      lodging: event.lodging ?? 0, extras: event.extras ?? [], workflow: event.workflow ?? {} };
    addExpense("Combustível", values.fuel);
    addExpense("Alimentação", values.food);
    addExpense("Hospedagem", values.lodging);
    for (const item of values.extras) addExpense(label(item.label), item.amount);
    const linkedFinance = { earnings: 0, fees: 0, expenses: 0 };
    const platforms = new Set<string>();
    if (event.platform?.trim()) platforms.add(event.platform.trim());
    for (const entry of linked.get(event.id) ?? []) {
      if (entry.kind === "receita") {
        linkedFinance.earnings += entry.gross ?? 0;
        linkedFinance.fees += entry.fee ?? 0;
        if (entry.platform?.trim()) platforms.add(entry.platform.trim());
      } else {
        linkedFinance.expenses += entry.gross ?? 0;
        addExpense(label(entry.category), entry.gross ?? 0);
      }
    }
    const result = eventResult({ ...values, linkedFinance });
    return { stats: values.workflow.performance ?? {},
      seriesName: typeof values.workflow.seriesName === "string" ? values.workflow.seriesName.trim() : "",
      edition: typeof values.workflow.edition === "string" ? values.workflow.edition.trim() : "",
      id: event.id, title: label(event.title), event_date: event.event_date, sport: label(event.sport),
      city: label(event.city), platforms: [...platforms], categories: Object.fromEntries(categories),
      gross: result.gross, fees: result.commission, expenses: result.expenses, profit: result.profit, hours: result.hours };
  });
}

export function analysisRanges(period: AnalysisPeriod, today: string, custom: Range) {
  if (period === "personalizado" && (!parseDate(custom.from) || !parseDate(custom.until) ||
    custom.from > custom.until || custom.until > today)) return null;
  const current = period === "personalizado" ? custom : periodRange(period, today);
  const range = { ...current, until: current.until > today ? today : current.until };
  let previous = previousRange(range, period);
  if (period === "mes" || period === "ano") {
    const elapsed = (parseDate(range.until)!.getTime() - parseDate(range.from)!.getTime()) / 86400000;
    const equivalentEnd = dateKey(shiftDays(parseDate(previous.from)!, elapsed));
    if (equivalentEnd < previous.until) previous = { ...previous, until: equivalentEnd };
  }
  return { range, previous };
}

export function filteredEvents(events: AnalyzedEvent[], range: Range, filters: Filters) {
  return events.filter(event => inRange(event.event_date, range) && (!filters.sport || filters.sport === event.sport) &&
    (!filters.city || filters.city === event.city) &&
    (!filters.platform || (event.platforms.length ? event.platforms : ["Não informado"]).includes(filters.platform)) &&
    (!filters.event || filters.event === event.id));
}

export function summarize(events: AnalyzedEvent[]) {
  let gross = 0, fees = 0, expenses = 0, profit = 0, hours = 0, knownProfit = 0, timed = 0;
  for (const event of events) {
    gross += event.gross;
    fees += event.fees;
    expenses += event.expenses;
    profit += event.profit;
    if (event.hours > 0) {
      hours += event.hours;
      knownProfit += event.profit;
      timed++;
    }
  }
  return { count: events.length, gross, fees, revenue: gross - fees, expenses, profit, average: events.length ? profit / events.length : null,
    margin: gross > 0 ? profit / gross : null, hourly: hours > 0 ? knownProfit / hours : null, timed };
}

export type Metric = "gross" | "profit" | "margin" | "average";
export const metricLabels: Record<Metric, string> = {
  gross: "Faturamento", profit: "Lucro líquido", margin: "Margem de lucro", average: "Lucro médio por evento",
};
export const percent = (value: number) => new Intl.NumberFormat("pt-BR", {
  style: "percent", maximumFractionDigits: 1,
}).format(value);
export const metricValue = (value: number | null, metric: Metric) =>
  value === null ? "—" : metric === "margin" ? percent(value) : money(value);

export function groups(events: AnalyzedEvent[], key: (row: AnalyzedEvent) => string) {
  const grouped = new Map<string, AnalyzedEvent[]>();
  for (const event of events) {
    const value = key(event);
    const list = grouped.get(value) ?? [];
    list.push(event);
    grouped.set(value, list);
  }
  return [...grouped].map(([key, items]) => ({ key, items, ...summarize(items) }));
}
export type Group = ReturnType<typeof groups>[number];
export const weekday = (event: AnalyzedEvent) => prettyDate(event.event_date, { weekday: "long" });
export const platformGroup = (event: AnalyzedEvent) =>
  event.platforms.length > 1 ? "Múltiplas plataformas" : event.platforms[0] ?? "Não informado";
export const recurringKey = (event: AnalyzedEvent) =>
  JSON.stringify([event.title.normalize("NFKC").toLocaleLowerCase("pt-BR").replace(/\s+/g, " "), event.sport.toLocaleLowerCase("pt-BR"), event.city.toLocaleLowerCase("pt-BR")]);

export function expenseTotals(events: AnalyzedEvent[]) {
  const costs = new Map<string, number>();
  for (const event of events) for (const [category, amount] of Object.entries(event.categories)) {
    costs.set(category, (costs.get(category) ?? 0) + amount);
  }
  return [...costs].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"));
}

export function change(current: number | null, previous: number | null) {
  return current === null || previous === null || previous === 0 ? null : (current - previous) / Math.abs(previous);
}

export function insights(current: AnalyzedEvent[], previous: AnalyzedEvent[]) {
  const messages: string[] = [];
  if (!current.length) return messages;
  const minimum = 3;
  const losses = current.filter(item => item.profit < 0).sort((a, b) => a.profit - b.profit);
  if (losses.length) messages.push(`${losses[0].title} teve prejuízo de ${money(-losses[0].profit)}. ${losses.length} de ${current.length} eventos ficaram no negativo.`);
  const sports = groups(current, event => event.sport).filter(group => group.count >= minimum && group.key !== "Não informado")
    .sort((a, b) => b.average! - a.average!);
  if (sports.length >= 2) {
    const [best, next] = sports;
    if (best.average! > next.average! && next.average! > 0) messages.push(
      `${best.key} teve lucro médio ${percent(change(best.average, next.average)!)} maior que ${next.key} (${best.count} × ${next.count} eventos).`);
  }
  for (const [dimension, grouping, metric] of [
    ["Dia da semana", weekday, "average"], ["Cidade", (event: AnalyzedEvent) => event.city, "margin"],
  ] as const) {
    const eligible = groups(current, grouping).filter(group => group.key !== "Não informado" && group.count >= minimum && group[metric] !== null)
      .sort((a, b) => b[metric]! - a[metric]!);
    const [best, next] = eligible;
    if (best && next && best[metric]! > next[metric]!) messages.push(
      `${dimension} com melhor resultado na amostra: ${best.key} · ${metricValue(best[metric], metric)} (${best.count} de ${current.length} eventos).`);
  }
  if (current.length >= minimum && previous.length >= minimum) {
    const fuel = (rows: AnalyzedEvent[]) => rows.reduce((sum, row) => sum + (row.categories.Combustível ?? 0), 0);
    for (const [title, now, before] of [
      ["O gasto com combustível", fuel(current), fuel(previous)],
      ["O lucro médio por evento", summarize(current).average, summarize(previous).average],
    ] as const) {
      const delta = change(now, before);
      if (delta !== null && Math.abs(delta) >= .01) messages.push(
        `${title} ${delta > 0 ? "subiu" : "caiu"} ${percent(Math.abs(delta))} em relação ao período anterior (${current.length} × ${previous.length} eventos).`);
    }
  }
  return messages;
}
