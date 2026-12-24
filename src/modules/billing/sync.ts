import "server-only";
import { z } from "zod";
import { calendarToday, parseDate } from "@/modules/calendar/dates";
import { needsSync, type Payment, type Subscription } from "./model";
import { asaas, billingDB, gateway, receiptUrl } from "./server";

const id = (prefix: string) => z.string().max(100).regex(new RegExp("^" + prefix + "_[a-zA-Z0-9_-]+$"));
const date = z.string().refine(value => parseDate(value) !== null);
export const paymentSchema = z.object({
  id: id("pay"), subscription: id("sub").nullish(), checkoutSession: z.uuid().nullish(),
  billingType: z.string(), status: z.string().max(50), value: z.number().positive().max(1000000),
  netValue: z.number().nonnegative().max(1000000).nullish(),
  dueDate: date, paymentDate: date.nullish(), transactionReceiptUrl: z.string().nullish(),
});
type AsaasPayment = z.infer<typeof paymentSchema>;

// Returns null when the charge does not belong to a card subscription.
export async function storePayment(db: ReturnType<typeof billingDB>, eventKey: string, payment: AsaasPayment, observedAt: string, status = payment.status) {
  if (!payment.subscription || payment.billingType !== "CREDIT_CARD") return null;
  const { data, error } = await db.rpc("billing_sync_payment", {
    event_key: eventKey, checkout_key: payment.checkoutSession ?? null, subscription_key: payment.subscription,
    payment: {
      provider_id: payment.id, amount_cents: Math.round(payment.value * 100),
      net_cents: payment.netValue == null ? null : Math.round(payment.netValue * 100), status,
      due_date: payment.dueDate, paid_at: payment.paymentDate ?? null,
      receipt_url: receiptUrl(payment.transactionReceiptUrl), updated_at: observedAt,
    },
  });
  if (error) throw error;
  return data === true;
}

// Asks Asaas about the open subscription only while there is something to confirm.
export async function syncSubscription(userId: string) {
  if (!gateway()) return false;
  try {
    const db = billingDB();
    const open = await db.from("billing_subscriptions").select("*").eq("user_id", userId).is("cancelled_at", null).maybeSingle<Subscription>();
    if (open.error || !open.data?.checkout_id) return false;
    const known = await db.from("billing_payments").select("*").eq("subscription_id", open.data.id).returns<Payment[]>();
    if (known.error || !needsSync(known.data, calendarToday())) return false;
    const observedAt = new Date().toISOString();
    const query = open.data.provider_subscription ? "subscription=" + encodeURIComponent(open.data.provider_subscription)
      : "checkoutSession=" + encodeURIComponent(open.data.checkout_id);
    const raw = await asaas("/payments?limit=100&" + query, z.object({ data: z.array(z.record(z.string(), z.unknown())) }));
    console.info("DIAG", JSON.stringify({ total: raw.data.length, itens: raw.data.map(item => ({ sessao: item.checkoutSession === open.data?.checkout_id ? "igual" : typeof item.checkoutSession, assinatura: !!item.subscription, tipo: item.billingType, status: item.status, valor: item.value, erro: paymentSchema.safeParse(item).error?.issues.map(i => i.path.join(".") + ":" + i.code) })) }));
    if (!raw.data.length) {
      const any = z.object({ data: z.array(z.record(z.string(), z.unknown())) });
      const day = open.data.created_at.slice(0, 10);
      const recent = await asaas("/payments?limit=20&billingType=CREDIT_CARD&" + encodeURIComponent("dateCreated[ge]") + "=" + day, any);
      const subs = await asaas("/subscriptions?limit=5", any);
      const show = (item: Record<string, unknown>) => Object.fromEntries(Object.entries(item).filter(([key]) => /session|checkout|external|subscription|status|billingType|^value|dateCreated|dueDate|^object$/i.test(key)));
      console.info("DIAG2", JSON.stringify({ pag: recent.data.map(show), ass: subs.data.map(show), esperado: open.data.checkout_id }));
    }
    const list = { data: z.array(paymentSchema).parse(raw.data) };
    let changed = false;
    for (const item of list.data) {
      const matches = open.data.provider_subscription ? item.subscription === open.data.provider_subscription : item.checkoutSession === open.data.checkout_id;
      const current = known.data.find(row => row.provider_id === item.id);
      if (!matches || (current && (current.status === item.status || current.status === "REFUSED" && item.status === "PENDING"))) continue;
      if (await storePayment(db, `consulta:${item.id}:${item.status}`, item, observedAt)) changed = true;
    }
    return changed;
  } catch (error) {
    console.error("Falha ao consultar o pagamento no Asaas.", error instanceof Error ? error.message.slice(0, 300) : (error as { code?: string })?.code);
    return false;
  }
}
