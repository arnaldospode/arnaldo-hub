import { parseDate, shiftDays, shiftMonths, dateKey } from "@/modules/calendar/dates";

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

export function accessState({ today, now, subscription, payments, trial, graceDays, allowed }: {
  today: string; now: string; subscription?: Subscription; payments: Payment[]; trial?: string; graceDays: number; allowed: boolean;
}) {
  if (allowed) return "Acesso autorizado";
  const current = payments.filter(item => item.subscription_id === subscription?.id);
  const paidThrough = current.filter(item => ["CONFIRMED","RECEIVED"].includes(item.status))
    .map(item => nextDue(item.due_date) ?? "").sort().at(-1);
  if (subscription?.cancelled_at) return paidThrough && today < paidThrough ? "Cancelada · período pago disponível" : "Cancelada";
  if (paidThrough && today < paidThrough) return "Ativa";
  if (trial && trial > now) return "Período de teste";
  if (!subscription) return trial ? "Teste encerrado" : "Sem assinatura";
  if (paidThrough && graceDays > 0) {
    const cutoff = dateKey(shiftDays(parseDate(paidThrough)!,graceDays));
    if (today < cutoff) return "Prazo de tolerância";
  }
  const latest = [...current].sort((a,b)=>b.due_date.localeCompare(a.due_date))[0];
  if (latest?.status === "REFUSED") return "Pagamento recusado";
  if (latest?.status === "OVERDUE" || paidThrough) return "Vencida";
  return "Pagamento pendente";
}
