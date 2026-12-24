import type { CoverageForecast, Workflow } from "./workflow";

export const statuses = {
  planejado: "Planejado",
  confirmado: "Confirmado",
  fotografado: "Fotografado",
  em_edicao: "Em edição",
  pronto_publicacao: "Pronto para publicação",
  publicado: "Publicado",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
} as const;

export type EventStatus = keyof typeof statuses;
export type Expense = { label: string; amount: number };
export type CalendarEvent = {
  id: string;
  title: string;
  sport: string;
  event_date: string;
  event_time: string | null;
  city: string;
  venue: string;
  platform: string;
  status: EventStatus;
  color: string | null;
  notes: string;
  earnings: number;
  fuel: number;
  food: number;
  lodging: number;
  extras: Expense[];
  workflow: Workflow;
  linkedFinance?: { earnings: number; fees: number; expenses: number } | null;
};

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

export function money(cents: number) {
  return currency.format(cents / 100);
}

export function totalExpenses(event: Pick<CalendarEvent, "fuel" | "food" | "lodging" | "extras">) {
  return event.fuel + event.food + event.lodging + event.extras.reduce((sum, expense) => sum + expense.amount, 0);
}

export function parseMoney(value: string) {
  if (!/^\d{1,8}([.,]\d{1,2})?$/.test(value)) return null;
  const [reais, cents = ""] = value.replace(",", ".").split(".");
  const total = Number(reais) * 100 + Number(cents.padEnd(2, "0"));
  return total <= 2147483647 ? total : null;
}

export function eventResult(event: Pick<CalendarEvent, "earnings" | "fuel" | "food" | "lodging" | "extras" | "workflow" | "linkedFinance">) {
  const performance = event.workflow.performance ?? {};
  const earnings = event.earnings + (event.linkedFinance?.earnings ?? 0);
  const commission = (performance.commission ?? 0) + (event.linkedFinance?.fees ?? 0);
  const received = earnings - commission;
  const expenses = totalExpenses(event) + (event.linkedFinance?.expenses ?? 0);
  const profit = received - expenses;
  const hours = (performance.coverage ?? 0) + (performance.editing ?? 0) + (performance.travel ?? 0);
  const ratio = (value: number | undefined, denominator: number | undefined) =>
    value !== undefined && denominator && denominator > 0 ? value / denominator : null;
  return {
    gross: earnings, commission, received, expenses, profit, hours,
    profitPerHour: ratio(profit, hours),
    ticket: ratio(earnings, performance.orders),
    salesRatio: ratio(performance.sold, performance.published),
  };
}

// A cancelled event brings no sale, but its expenses still count.
export function periodResult(event: Parameters<typeof eventResult>[0] & Pick<CalendarEvent, "status">) {
  if (event.status !== "cancelado") return eventResult(event);
  const { performance, ...workflow } = event.workflow;
  return eventResult({ ...event, earnings: 0, workflow: { ...workflow, performance: { ...performance, commission: 0 } } });
}

export function compareCoverage(forecast: CoverageForecast, actual: ReturnType<typeof eventResult>) {
  const received = forecast.gross - forecast.commission;
  const profit = received - forecast.expenses;
  const planned = { ...forecast, received, profit };
  const impacts = [
    { label: "Vendas abaixo da previsão", amount: forecast.gross - actual.gross },
    { label: "Comissões acima da previsão", amount: actual.commission - forecast.commission },
    { label: "Despesas acima da previsão", amount: actual.expenses - forecast.expenses },
  ];
  const largest = Math.max(...impacts.map(impact => impact.amount));
  return { planned, largestImpact: impacts.filter(impact => impact.amount > 0 && impact.amount === largest) };
}
