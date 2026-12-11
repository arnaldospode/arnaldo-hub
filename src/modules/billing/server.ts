import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

export const apiBase = "https://api-sandbox.asaas.com/v3";
const asaasHost = "sandbox.asaas.com";
export const paymentPath = "/perfil/assinatura";

export function isPilot(user: string) {
  return process.env.BILLING_SANDBOX_ENABLED === "true" &&
    (process.env.BILLING_SANDBOX_USERS ?? "").split(",").map(part=>part.trim()).includes(user);
}

export function billingDB() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.BILLING_SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Banco de assinaturas indisponível.");
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}

export function sandboxLegalPagesEnabled() {
  return process.env.VERCEL_ENV === "preview" &&
    process.env.VERCEL_GIT_COMMIT_REF === "preview/asaas-sandbox" &&
    process.env.BILLING_SANDBOX_ENABLED === "true";
}

export function legalUrls() {
  function link(value: string | undefined) {
    if (!value || !URL.canParse(value)) return null;
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : null;
  }
  const sandbox = sandboxLegalPagesEnabled();
  return {
    terms:link(process.env.BILLING_TERMS_URL) ?? (sandbox ? "/termos-de-uso" : null),
    privacy:link(process.env.BILLING_PRIVACY_URL) ?? (sandbox ? "/politica-de-privacidade" : null),
  };
}

export function checkoutUrl(id: string) {
  return new URL("/checkoutSession/show?id="+encodeURIComponent(id),"https://"+asaasHost).href;
}

export function receiptUrl(value: string | null | undefined) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && url.hostname === asaasHost && !url.username && !url.password ? url.href : null;
}

export async function asaas<T>(path: string, schema: z.ZodType<T>, method="GET", payload?: object) {
  const key = process.env.ASAAS_SANDBOX_API_KEY;
  if (!key?.startsWith("$aact_hmlg_")) throw new Error("Configure uma chave exclusiva do Sandbox do Asaas.");
  const res = await fetch(apiBase+path,{
    method, redirect:"error", cache:"no-store", signal:AbortSignal.timeout(10000),
    headers:{"Content-Type":"application/json","User-Agent":"FotografoEsportivoHub/1.0",access_token:key},
    body:payload ? JSON.stringify(payload) : undefined,
  });
  if (!res.ok) throw new Error("Asaas HTTP "+res.status);
  return schema.parse(await res.json());
}
