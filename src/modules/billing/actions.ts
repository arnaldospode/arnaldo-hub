"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { calendarToday } from "@/modules/calendar/dates";
import { asaas, billingDB, checkoutUrl, isPilot, legalUrls, paymentPath, sandboxLegalPagesEnabled } from "./server";

function result(value: string): never {
  redirect(paymentPath+"?retorno="+value);
}

export async function startTrial() {
  const user = await requireUser();
  if (!isPilot(user.id)) result("indisponivel");
  try {
    const db = billingDB();
    const { data, error } = await db.from("billing_configuration").select("trial_days").single();
    if (error || !data.trial_days) throw new Error("Trial indisponível");
    const now = Date.now();
    const write = await db.from("billing_trials").upsert({
      user_id:user.id, started_at:new Date(now).toISOString(),
      expires_at:new Date(now+data.trial_days*86400000).toISOString(),
    },{onConflict:"user_id",ignoreDuplicates:true});
    if (write.error) throw write.error;
  } catch {
    result("erro");
  }
  result("teste");
}

export async function beginCheckout() {
  const user = await requireUser();
  const { terms, privacy } = legalUrls();
  if (!isPilot(user.id)) result("indisponivel");
  if (!terms || !privacy) result("documentos");
  const callbackUrl = z.url({protocol:/^https$/});
  const configuredCallback = callbackUrl.safeParse(process.env.BILLING_SANDBOX_RETURN_URL);
  const previewHost = process.env.VERCEL_BRANCH_URL;
  const callback = !configuredCallback.success && sandboxLegalPagesEnabled() &&
    previewHost && /^[a-z0-9-]+\.vercel\.app$/.test(previewHost)
    ? callbackUrl.safeParse(`https://${previewHost}`)
    : configuredCallback;
  if (!callback.success) result("url-retorno");
  if (!process.env.ASAAS_SANDBOX_API_KEY?.startsWith("$aact_hmlg_")) result("chave-asaas");
  if ((process.env.ASAAS_SANDBOX_WEBHOOK_TOKEN?.length ?? 0)<32) result("token-webhook");
  let destination: string;
  try {
    const db = billingDB();
    const [config, trial, open] = await Promise.all([
      db.from("billing_configuration").select("price_cents").single(),
      db.from("billing_trials").select("expires_at").eq("user_id",user.id).maybeSingle(),
      db.from("billing_subscriptions").select("*").eq("user_id",user.id).is("cancelled_at",null).maybeSingle(),
    ]);
    if (config.error || trial.error || open.error) throw new Error("Consulta indisponível");
    if (trial.data && Date.parse(trial.data.expires_at)>Date.now()) throw new Error("Teste em andamento");
    if (open.data) {
      if (!open.data.checkout_id || open.data.provider_subscription ||
          Date.parse(open.data.checkout_expires_at)<=Date.now()) throw new Error("Checkout indisponível");
      destination = checkoutUrl(open.data.checkout_id);
    } else {
      const reservation = await db.from("billing_subscriptions").insert({
        user_id:user.id, price_cents:config.data.price_cents,
        checkout_expires_at:new Date(Date.now()+3600000).toISOString(),
      }).select("id").single();
      if (reservation.error) throw reservation.error;
      const url = (value: string) => new URL(paymentPath+"?retorno="+value,callback.data).href;
      const session = await asaas("/checkouts",z.object({id:z.uuid()}),"POST",{
        billingTypes:["CREDIT_CARD"], chargeTypes:["RECURRENT"], minutesToExpire:60,
        callback:{successUrl:url("enviado"),cancelUrl:url("cancelado"),expiredUrl:url("expirado")},
        items:[{name:"Fotógrafo Esportivo Hub",description:"Assinatura mensal de teste",quantity:1,value:config.data.price_cents/100}],
        subscription:{cycle:"MONTHLY",nextDueDate:calendarToday()},
      });
      const linked = await db.from("billing_subscriptions").update({checkout_id:session.id}).eq("id",reservation.data.id);
      if (linked.error) throw linked.error;
      destination = checkoutUrl(session.id);
    }
  } catch {
    result("erro");
  }
  redirect(destination);
}

export async function cancelSubscription(form: FormData) {
  const user = await requireUser();
  if (!isPilot(user.id) || form.get("confirm")!=="on") result("indisponivel");
  try {
    const db = billingDB();
    const { data, error } = await db.from("billing_subscriptions").select("id,provider_subscription")
      .eq("user_id",user.id).is("cancelled_at",null).single();
    const provider = z.string().regex(/^sub_[a-zA-Z0-9]+$/).parse(data?.provider_subscription);
    if (error || !data) throw new Error("Assinatura indisponível");
    await asaas("/subscriptions/"+provider,z.object({deleted:z.literal(true),id:z.literal(provider)}),"DELETE");
    const updated = await db.from("billing_subscriptions").update({cancelled_at:new Date().toISOString()}).eq("id",data.id);
    if (updated.error) throw updated.error;
  } catch {
    result("erro");
  }
  revalidatePath(paymentPath);
  result("encerrado");
}
