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

const page = z.object({ data: z.array(paymentSchema), hasMore: z.boolean().nullish() });

// The checkoutSession filter returns no recurring charges, so a new checkout is
// located by its creation date and matched by the identifier in each charge.
async function findCharges(subscription: Subscription) {
  if (subscription.provider_subscription) {
    const list = await asaas("/subscriptions/" + encodeURIComponent(subscription.provider_subscription) + "/payments", page);
    return list.data.filter(item => item.subscription === subscription.provider_subscription);
  }
  const range = new URLSearchParams({
    billingType: "CREDIT_CARD", limit: "100",
    "dateCreated[ge]": calendarToday(new Date(subscription.created_at)),
    "dateCreated[le]": calendarToday(new Date(subscription.checkout_expires_at)),
  });
  for (let offset = 0; offset < 2000; offset += 100) {
    range.set("offset", String(offset));
    const list = await asaas("/payments?" + range, page);
    const found = list.data.filter(item => item.checkoutSession === subscription.checkout_id);
    if (found.length || !list.hasMore) return found;
  }
<<<<<<< HEAD
  return [];
=======
  throw new Error("Busca de cobranças incompleta.");
>>>>>>> claude/assinatura-dupla
}

// Asks Asaas about the open subscription only while there is something to confirm.
// Throws when the answer is unknown, so that callers never take it for "not paid".
export async function confirmSubscription(userId: string) {
  const db = billingDB();
  const open = await db.from("billing_subscriptions").select("*").eq("user_id", userId).is("cancelled_at", null).maybeSingle<Subscription>();
  if (open.error) throw open.error;
  if (!open.data?.checkout_id) return false;
  const known = await db.from("billing_payments").select("*").eq("subscription_id", open.data.id).returns<Payment[]>();
  if (known.error) throw known.error;
  if (!needsSync(known.data, calendarToday())) return false;
  const observedAt = new Date().toISOString();
  const charges = await findCharges(open.data);
  let changed = false;
  for (const item of charges) {
    const current = known.data.find(row => row.provider_id === item.id);
    if (current && (current.status === item.status || current.status === "REFUSED" && item.status === "PENDING")) continue;
    if (await storePayment(db, `consulta:${item.id}:${item.status}`, item, observedAt)) changed = true;
  }
  if (charges.length && !changed && !open.data.provider_subscription) throw new Error("Cobrança encontrada e não registrada.");
  return changed;
}

export async function syncSubscription(userId: string) {
  if (!gateway()) return false;
  try {
<<<<<<< HEAD
    const db = billingDB();
    const open = await db.from("billing_subscriptions").select("*").eq("user_id", userId).is("cancelled_at", null).maybeSingle<Subscription>();
    if (open.error || !open.data?.checkout_id) return false;
    const known = await db.from("billing_payments").select("*").eq("subscription_id", open.data.id).returns<Payment[]>();
    if (known.error || !needsSync(known.data, calendarToday())) return false;
    const observedAt = new Date().toISOString();
    const charges = await findCharges(open.data);
    let changed = false;
    for (const item of charges) {
      const current = known.data.find(row => row.provider_id === item.id);
      if (current && (current.status === item.status || current.status === "REFUSED" && item.status === "PENDING")) continue;
      if (await storePayment(db, `consulta:${item.id}:${item.status}`, item, observedAt)) changed = true;
    }
    return changed;
=======
    return await confirmSubscription(userId);
>>>>>>> claude/assinatura-dupla
  } catch (error) {
    console.error("Falha ao consultar o pagamento no Asaas.", error instanceof Error ? error.name : "");
    return false;
  }
}
