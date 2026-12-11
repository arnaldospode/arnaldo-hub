"use server";

import { redirect } from "next/navigation";
import { hasHubAccess } from "@/lib/access";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createSupabase } from "@/lib/supabase/server";

export async function signIn(_state: string, form: FormData) {
  const email = form.get("email");
  const password = form.get("password");

  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return "Preencha seu e-mail e sua senha.";
  }

  const sandbox = process.env.VERCEL_GIT_COMMIT_REF === "preview/asaas-sandbox" ||
    process.env.BILLING_SANDBOX_ENABLED === "true";
  const project = sandbox ? new URL(getSupabaseConfig().url).hostname : undefined;
  if (project === "lxuumeckwbytabumgmdq.supabase.co") {
    console.warn("[sandbox-auth] login bloqueado: a prévia aponta para o Supabase de produção", { project });
    return "A prévia está com a configuração do banco incorreta. Avise o responsável pelo ambiente de teste.";
  }

  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (sandbox) {
    const code = error?.code && /^[a-z0-9_]{1,64}$/.test(error.code) ? error.code : undefined;
    const status = error?.status;
    const outcome = error ? "auth_rejected" : hasHubAccess(data.user) ? "authenticated" : "hub_access_denied";
    console.info("[sandbox-auth]", { project, outcome, status, code });
  }
  if (error) {
    if (error.status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
    if (!error.status || error.status >= 500) return "Serviço de login indisponível. Tente novamente em instantes.";
    return "Não foi possível entrar. Confira seu e-mail e sua senha.";
  }

  if (!hasHubAccess(data.user)) {
    await supabase.auth.signOut({ scope: "local" });
    return "Esta conta ainda não tem acesso ao Arnaldo Hub.";
  }

  redirect("/painel");
}

export async function signOut() {
  const supabase = await createSupabase();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  redirect(error ? "/painel?erro=sair" : "/login");
}
