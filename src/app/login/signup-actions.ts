"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { resolveAccount } from "@/lib/auth";
import { siteUrl } from "@/lib/site";
import { createSupabase } from "@/lib/supabase/server";
import { commercialSignup } from "@/modules/billing/config";

const signup = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().pipe(z.email().max(254)),
  password: z.string().min(8).max(72).refine(value => new TextEncoder().encode(value).length <= 72),
  confirmation: z.string(),
  consent: z.literal("on"),
}).refine(value => value.password === value.confirmation);

export type SignupState = { status: "idle" } | { status: "error"; message: string } | { status: "sent"; email: string };
const failed = (message: string): SignupState => ({ status: "error", message });
const confirmationUrl = () => new URL("/login/confirmar-cadastro", siteUrl).href;

export async function registerAccount(_state: SignupState, form: FormData): Promise<SignupState> {
  const legal = commercialSignup();
  if (!legal) return failed("Cadastro temporariamente indisponível.");
  const input = signup.safeParse(Object.fromEntries(form));
  if (!input.success) return failed("Confira o nome, o e-mail, as senhas e o aceite dos documentos.");
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.signUp({
    email: input.data.email,
    password: input.data.password,
    options: {
      emailRedirectTo: confirmationUrl(),
      data: { full_name: input.data.name, hub_consent: legal },
    },
  });
  if (data.session) {
    await supabase.auth.signOut({ scope: "local" });
    return failed("A confirmação por e-mail está indisponível. Entre em contato com o suporte.");
  }
  if (error?.status === 429) return failed("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
  if (error?.code === "weak_password") return failed("Essa senha é fácil de descobrir. Escolha outra.");
  if (error && error.code !== "user_already_exists" && error.code !== "email_exists") {
    return failed("Não foi possível criar a conta agora. Seus dados continuam aqui, tente novamente em instantes.");
  }
  // The same answer for existing accounts, so the form does not reveal who is registered.
  return { status: "sent", email: input.data.email };
}

export async function resendConfirmation(address: string) {
  const email = z.email().max(254).safeParse(address);
  if (!commercialSignup() || !email.success) return "Não foi possível reenviar o link.";
  const supabase = await createSupabase();
  const { error } = await supabase.auth.resend({ type: "signup", email: email.data, options: { emailRedirectTo: confirmationUrl() } });
  if (error?.status === 429) return "Muitos envios seguidos. Aguarde alguns minutos.";
  if (error && (!error.status || error.status >= 500)) return "Não foi possível reenviar agora. Tente novamente em instantes.";
  return "Link reenviado. Use o e-mail mais recente.";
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
