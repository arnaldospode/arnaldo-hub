import type { Regime } from "@/modules/finance/model";
import { dateKey, monthStart, prettyDate, shiftDays, shiftMonths } from "@/modules/calendar/dates";

export const chartPeriods = {
  current: "Este mês", previous: "Mês anterior", quarter: "Últimos 3 meses", semester: "Últimos 6 meses", year: "Este ano",
} as const;

export type ChartPeriod = keyof typeof chartPeriods;
export type DailyBalance = { date: string; revenue: number; expenses: number };

const dateOf = (key: string) => new Date(key + "T00:00:00Z");

export function chartRange(today: string, period: ChartPeriod, regime: Regime = "caixa") {
  const current = monthStart(dateOf(today));
  if (period === "previous") {
    return { start: dateKey(shiftMonths(current, -1)), end: dateKey(shiftDays(current, -1)) };
  }
  const start = {
    current: dateKey(current),
    quarter: dateKey(shiftMonths(current, -2)),
    semester: dateKey(shiftMonths(current, -5)),
    year: today.slice(0, 4) + "-01-01",
  }[period];
  const end = regime === "caixa" ? today : period === "year" ? today.slice(0, 4) + "-12-31" :
    dateKey(shiftDays(shiftMonths(current, 1), -1));
  return { start, end };
}

export function firstFinanceDate(today: string) {
  return [chartRange(today, "semester").start, chartRange(today, "year").start].sort()[0];
}

export function financeSeries(rows: DailyBalance[], today: string, period: ChartPeriod, regime: Regime = "caixa") {
  const { start, end } = chartRange(today, period, regime);
  const daily = period === "current" || period === "previous";
  const bucket = (date: string) => daily ? date : date.slice(0, 7) + "-01";
  const points = [];
  const balances = new Map<string, { revenue: number; expenses: number }>();
  for (const row of rows) {
    if (row.date < start || row.date > end) continue;
    const key = bucket(row.date);
    const value = balances.get(key) ?? { revenue: 0, expenses: 0 };
    value.revenue += row.revenue;
    value.expenses += row.expenses;
    balances.set(key, value);
  }

  for (let cursor = dateOf(start); dateKey(cursor) <= end; cursor = daily ? shiftDays(cursor, 1) : shiftMonths(cursor, 1)) {
    const date = dateKey(cursor);
    const { revenue, expenses } = balances.get(date) ?? { revenue: 0, expenses: 0 };
    const options: Intl.DateTimeFormatOptions = daily ? { day: "2-digit", month: "short" } : { month: "short" };
    const label = prettyDate(date, options);
    const fullLabel = prettyDate(date, daily ? { day: "numeric", month: "long", year: "numeric" } : { month: "long", year: "numeric" });
    points.push({ date, revenue, expenses, profit: revenue - expenses, label, fullLabel });
  }
  return points;
}

export function monthTotals(rows: DailyBalance[], today: string, period: "current" | "previous", regime: Regime = "caixa") {
  const points = financeSeries(rows, today, period, regime);
  return points.reduce((totals, point) => ({
    revenue: totals.revenue + point.revenue,
    expenses: totals.expenses + point.expenses,
    profit: totals.profit + point.profit,
  }), { revenue: 0, expenses: 0, profit: 0 });
}
