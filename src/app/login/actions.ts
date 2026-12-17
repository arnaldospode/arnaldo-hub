"use server";

import { redirect } from "next/navigation";
import { resolveAccount } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";

export async function signIn(_state: string, form: FormData) {
  const email = form.get("email");
  const password = form.get("password");

  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return "Preencha seu e-mail e sua senha.";
  }

  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    if (error.status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
    if (!error.status || error.status >= 500) return "Serviço de login indisponível. Tente novamente em instantes.";
    return "Não foi possível entrar. Confira seu e-mail e sua senha.";
  }

  const account = await resolveAccount(supabase, data.user);
  if (!account) {
    await supabase.auth.signOut({ scope: "local" });
    return "Esta conta ainda não tem acesso ao Fotógrafo Esportivo Hub.";
  }

  redirect(account.state.access ? "/painel" : "/assinatura");
}

export async function signOut() {
  const supabase = await createSupabase();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  redirect(error ? "/painel?erro=sair" : "/login");
}
