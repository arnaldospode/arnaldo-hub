import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { parseDate } from "@/modules/calendar/dates";
import { asaas, billingDB, receiptUrl } from "@/modules/billing/server";

const id = (prefix: string) => z.string().max(100).regex(new RegExp("^"+prefix+"_[a-zA-Z0-9_-]+$"));
const date = z.string().refine(value=>parseDate(value)!==null);
const event = z.object({
  id:z.string().min(1).max(150), event:z.string().max(100),
  payment:z.object({id:id("pay")}).optional(),
  checkout:z.object({id:z.uuid()}).optional(),
});
const payment = z.object({
  id:id("pay"), subscription:id("sub").nullish(), checkoutSession:z.uuid().nullish(),
  billingType:z.string(), status:z.string().max(50), value:z.number().positive().max(1000000),
  netValue:z.number().nonnegative().max(1000000).nullish(),
  dueDate:date, paymentDate:date.nullish(), transactionReceiptUrl:z.string().nullish(),
});

function digest(value: string) {
  return createHash("sha256").update(value).digest();
}

async function readEvent(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const decoder = new TextDecoder();
  let count = 0;
  let body = "";
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      count += part.value.length;
      if (count > 65536) {
        await reader.cancel();
        return null;
      }
      body += decoder.decode(part.value,{stream:true});
    }
    return event.parse(JSON.parse(body+decoder.decode()));
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const token = process.env.ASAAS_SANDBOX_WEBHOOK_TOKEN;
  if (process.env.BILLING_SANDBOX_ENABLED!=="true" || !token || token.length<32) return new Response(null,{status:503});
  const received = request.headers.get("asaas-access-token");
  if (!received || !timingSafeEqual(digest(token),digest(received))) return new Response(null,{status:401});
  const notice = await readEvent(request);
  if (!notice) return new Response(null,{status:400});
  try {
    const db = billingDB();
    if (["CHECKOUT_CANCELED","CHECKOUT_EXPIRED"].includes(notice.event) && notice.checkout) {
      const result = await db.from("billing_subscriptions").update({cancelled_at:new Date().toISOString()})
        .eq("checkout_id",notice.checkout.id).is("provider_subscription",null).is("cancelled_at",null);
      if (result.error) throw result.error;
    } else if (notice.event.startsWith("PAYMENT_") && notice.payment) {
      const canonical = await asaas("/payments/"+notice.payment.id,payment);
      if (canonical.id!==notice.payment.id) throw new Error("Identificador divergente");
      if (canonical.subscription && canonical.billingType==="CREDIT_CARD") {
        const result = await db.rpc("billing_sync_payment",{
          event_key:notice.id, checkout_key:canonical.checkoutSession??null,subscription_key:canonical.subscription,
          payment:{
            provider_id:canonical.id,amount_cents:Math.round(canonical.value*100),
            net_cents:canonical.netValue==null?null:Math.round(canonical.netValue*100),
            status:notice.event==="PAYMENT_CREDIT_CARD_CAPTURE_REFUSED" && canonical.status==="PENDING"?"REFUSED":canonical.status,
            due_date:canonical.dueDate,paid_at:canonical.paymentDate??null,
            receipt_url:receiptUrl(canonical.transactionReceiptUrl),updated_at:new Date().toISOString(),
          },
        });
        if (result.error || (!result.data && canonical.checkoutSession)) throw new Error("Vínculo da cobrança pendente");
      }
    }
  } catch {
    console.error("Falha na sincronização do Asaas Sandbox.");
    return new Response(null,{status:503});
  }
  return new Response(null,{status:204});
}
