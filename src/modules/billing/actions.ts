"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccount } from "@/lib/auth";
import { legalUrls, paymentPath } from "./config";
import { firstChargeDate } from "./model";
<<<<<<< HEAD
import { syncSubscription } from "./sync";
=======
import { confirmSubscription } from "./sync";
>>>>>>> claude/assinatura-dupla
import { asaas, billingDB, callbackOrigin, checkoutUrl, gateway } from "./server";

function result(value: string): never {
  redirect(paymentPath + "?retorno=" + value);
}

export async function beginCheckout() {
  const { user } = await requireAccount();
  const callback = callbackOrigin();
  const { terms, privacy } = legalUrls();
  if (!terms || !privacy || !callback || !gateway()) result("indisponivel");

  // A paid checkout that was not confirmed yet must not lead to a second subscription.
<<<<<<< HEAD
  if (await syncSubscription(user.id)) result("atualizado");
=======
  // Without an answer from Asaas nothing new is opened.
  let confirmed: boolean;
  try {
    confirmed = await confirmSubscription(user.id);
  } catch (error) {
    console.error("Novo checkout bloqueado sem resposta do Asaas.", error instanceof Error ? error.name : "");
    result("semresposta");
  }
  if (confirmed) result("atualizado");
>>>>>>> claude/assinatura-dupla

  let destination: string;
  try {
    const db = billingDB();
    const now = new Date();
    const expired = await db.from("billing_subscriptions").update({ cancelled_at: now.toISOString() })
      .eq("user_id", user.id).is("provider_subscription", null).is("cancelled_at", null)
      .lte("checkout_expires_at", now.toISOString());
    if (expired.error) throw expired.error;
    const [config, trial, open] = await Promise.all([
      db.from("billing_configuration").select("price_cents").single(),
      db.from("billing_trials").select("expires_at").eq("user_id", user.id).maybeSingle(),
      db.from("billing_subscriptions").select("*").eq("user_id", user.id).is("cancelled_at", null).maybeSingle(),
    ]);
    if (config.error || trial.error || open.error) throw new Error("Consulta indisponível");
    if (open.data) {
      if (!open.data.checkout_id || open.data.provider_subscription) throw new Error("Checkout indisponível");
      destination = checkoutUrl(open.data.checkout_id);
    } else {
      const reservation = await db.from("billing_subscriptions").insert({
        user_id: user.id, price_cents: config.data.price_cents,
        checkout_expires_at: new Date(now.getTime() + 3600000).toISOString(),
      }).select("id").single();
      if (reservation.error) throw reservation.error;
      const url = (value: string) => new URL(paymentPath + "?retorno=" + value, callback).href;
      const session = await asaas("/checkouts", z.object({ id: z.uuid() }), "POST", {
        billingTypes: ["CREDIT_CARD"], chargeTypes: ["RECURRENT"], minutesToExpire: 60,
        callback: { successUrl: url("enviado"), cancelUrl: url("cancelado"), expiredUrl: url("expirado") },
        items: [{ name: "Fotógrafo Esportivo Hub", description: "Assinatura mensal", quantity: 1, value: config.data.price_cents / 100 }],
        subscription: { cycle: "MONTHLY", nextDueDate: firstChargeDate(now, trial.data?.expires_at) },
      });
      const linked = await db.from("billing_subscriptions").update({ checkout_id: session.id }).eq("id", reservation.data.id);
      if (linked.error) throw linked.error;
      destination = checkoutUrl(session.id);
    }
  } catch {
    result("erro");
  }
  redirect(destination);
}

export async function cancelSubscription(form: FormData) {
  const { user } = await requireAccount();
  if (!gateway() || form.get("confirm") !== "on") result("indisponivel");
  try {
    const db = billingDB();
    const { data, error } = await db.from("billing_subscriptions").select("id,provider_subscription")
      .eq("user_id", user.id).is("cancelled_at", null).single();
    const provider = z.string().regex(/^sub_[a-zA-Z0-9_-]+$/).parse(data?.provider_subscription);
    if (error || !data) throw new Error("Assinatura indisponível");
    await asaas("/subscriptions/" + provider, z.object({ deleted: z.literal(true), id: z.literal(provider) }), "DELETE");
    const updated = await db.from("billing_subscriptions").update({ cancelled_at: new Date().toISOString() }).eq("id", data.id);
    if (updated.error) throw updated.error;
  } catch {
    result("erro");
  }
  revalidatePath(paymentPath);
  result("encerrado");
}
