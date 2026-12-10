export const statuses = {
  planejado: "Planejado",
  confirmado: "Confirmado",
  realizado: "Realizado",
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
