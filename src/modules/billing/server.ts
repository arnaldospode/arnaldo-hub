import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { siteUrl } from "@/lib/site";
import { signupEnabled } from "./config";

export function billingDB() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.BILLING_SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Banco de assinaturas indisponível.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function gateway() {
  const mode = process.env.BILLING_ASAAS_MODE;
  if (!signupEnabled || (mode !== "sandbox" && mode !== "production")) return null;
  const sandbox = mode === "sandbox";
  const key = sandbox ? process.env.ASAAS_SANDBOX_API_KEY : process.env.ASAAS_API_KEY;
  const token = sandbox ? process.env.ASAAS_SANDBOX_WEBHOOK_TOKEN : process.env.ASAAS_WEBHOOK_TOKEN;
  if (!key?.startsWith(sandbox ? "$aact_hmlg_" : "$aact_prod_") || !token || token.length < 32) return null;
  return {
    api: sandbox ? "https://api-sandbox.asaas.com/v3" : "https://api.asaas.com/v3",
    host: sandbox ? "sandbox.asaas.com" : "www.asaas.com",
    key, token,
  };
}

export function callbackOrigin() {
  const candidate = process.env.BILLING_RETURN_URL ?? process.env.BILLING_SANDBOX_RETURN_URL ?? siteUrl;
  if (!URL.canParse(candidate)) return null;
  const url = new URL(candidate);
  return url.protocol === "https:" && !url.username && !url.password ? url.origin : null;
}

export function checkoutUrl(id: string) {
  const config = gateway();
  if (!config) throw new Error("Asaas indisponível.");
  if (method === "GET") throw new Error("SIMULACAO de queda");
  return new URL("/checkoutSession/show?id=" + encodeURIComponent(id), "https://" + config.host).href;
}

export function receiptUrl(value: string | null | undefined) {
  if (!value || !URL.canParse(value)) return null;
  const url = new URL(value);
  return url.protocol === "https:" && ["sandbox.asaas.com", "www.asaas.com", "asaas.com"].includes(url.hostname) &&
    !url.username && !url.password ? url.href : null;
}

export async function asaas<T>(path: string, schema: z.ZodType<T>, method = "GET", payload?: object) {
  const config = gateway();
  if (!config) throw new Error("Asaas indisponível.");
  if (method === "GET") throw new Error("SIMULACAO de queda");
  const res = await fetch(config.api + path, {
    method, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(10000),
    headers: { "Content-Type": "application/json", "User-Agent": "FotografoEsportivoHub/1.0", access_token: config.key },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!res.ok) throw new Error("Asaas HTTP " + res.status);
  return schema.parse(await res.json());
}
