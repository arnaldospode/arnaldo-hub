"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { resolveAccount } from "@/lib/auth";
import { siteUrl } from "@/lib/site";
import { createSupabase } from "@/lib/supabase/server";
import { commercialSignup } from "@/modules/billing/config";

const signup = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.email().max(254),
  password: z.string().min(8).max(72).refine(value => new TextEncoder().encode(value).length <= 72),
  confirmation: z.string(),
  consent: z.literal("on"),
}).refine(value => value.password === value.confirmation);

export async function registerAccount(_state: string, form: FormData) {
  const legal = commercialSignup();
  if (!legal) return "Cadastro temporariamente indisponível.";
  const input = signup.safeParse(Object.fromEntries(form));
  if (!input.success) return "Confira o nome, o e-mail, as senhas e o aceite dos documentos.";
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.signUp({
    email: input.data.email,
    password: input.data.password,
    options: {
      emailRedirectTo: new URL("/login/confirmar-cadastro", siteUrl).href,
      data: { full_name: input.data.name, hub_consent: legal },
    },
  });
  if (data.session) {
    await supabase.auth.signOut({ scope: "local" });
    return "A confirmação por e-mail está indisponível. Entre em contato com o suporte.";
  }
  if (error?.status === 429) return "Aguarde alguns minutos para tentar novamente.";
  if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
    return "Não foi possível solicitar o cadastro. Confira os dados e tente novamente.";
  }
  return "Se o e-mail estiver disponível, você receberá um link para confirmar a conta.";
}

export async function confirmRegistration(_state: string, form: FormData) {
  const token = z.string().regex(/^[a-zA-Z0-9_-]{16,256}$/).safeParse(form.get("token_hash"));
  if (!token.success) return "Link inválido ou expirado.";
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: token.data, type: "email" });
  if (error || !data.user) return "Link inválido ou expirado. Se já confirmou a conta, entre com sua senha.";
  const account = await resolveAccount(supabase, data.user);
  if (!account) {
    await supabase.auth.signOut({ scope: "local" });
    return "O e-mail foi confirmado. O cadastro ainda não está disponível.";
  }
  redirect(account.state.access ? "/painel" : "/assinatura");
}
