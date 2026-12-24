import { calendarToday, parseDate, shiftDays, shiftMonths, dateKey } from "@/modules/calendar/dates";

export interface Subscription {
  id: string;
  checkout_id: string | null;
  provider_subscription: string | null;
  price_cents: number;
  created_at: string;
  checkout_expires_at: string;
  cancelled_at: string | null;
}

export interface Payment {
  provider_id: string;
  subscription_id: string;
  amount_cents: number;
  net_cents: number | null;
  status: string;
  due_date: string;
  paid_at: string | null;
  receipt_url: string | null;
}

export function nextDue(date: string) {
  const value = parseDate(date);
  return value ? dateKey(shiftMonths(value, 1)) : null;
}

export function accessState({ today, now, subscription, payments, trial, allowed }: {
  today: string; now: string; subscription?: Subscription; payments: Payment[]; trial?: string; allowed: boolean;
}) {
  if (allowed) return "Acesso autorizado";
  const current = payments.filter(item => item.subscription_id === subscription?.id);
  const paidThrough = current.filter(item => ["CONFIRMED","RECEIVED"].includes(item.status))
    .map(item => nextDue(item.due_date) ?? "").sort().at(-1);
  if (paidThrough && today < paidThrough) return subscription?.cancelled_at ? "Cancelada · período pago disponível" : "Ativa";
  if (trial && trial > now) return "Período de teste";
  if (subscription?.cancelled_at) return "Cancelada";
  if (!subscription) return trial ? "Teste encerrado" : "Sem assinatura";
  const latest = [...current].sort((a,b)=>b.due_date.localeCompare(a.due_date))[0];
  if (latest?.status === "REFUSED") return "Pagamento recusado";
  if (latest?.status === "OVERDUE" || paidThrough) return "Vencida";
  return "Pagamento pendente";
}

export function firstChargeDate(now: Date, trial?: string | null) {
  const end = trial ? new Date(trial) : null;
  if (!end || end <= now || Number.isNaN(end.getTime())) return calendarToday(now);
  // Asaas receives a calendar date. Round up to the next local day to avoid charging before the trial ends.
  return dateKey(shiftDays(parseDate(calendarToday(end))!, 1));
}

export function trialDaysLeft(expiresAt: string, now = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 86_400_000));
}

export function needsSync(payments: Pick<Payment, "status" | "due_date">[], today: string) {
  return !payments.some(item => ["CONFIRMED", "RECEIVED"].includes(item.status) && today < (nextDue(item.due_date) ?? ""));
}
