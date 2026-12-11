"use server";

import { redirect } from "next/navigation";
import { hasHubAccess } from "@/lib/access";
import { createSupabase } from "@/lib/supabase/server";

import { authDiagnostic, loginSandbox } from "./sandbox-diagnostics";

type LoginState = { message: string; diagnostic?: string };

export async function signIn(_state: LoginState, form: FormData): Promise<LoginState> {
  const sandbox = loginSandbox();
  function fail(message: string, detail: string, status?: number) {
    if (!sandbox) return { message };
    const diagnostic = [detail, status && `HTTP ${status}`].filter(Boolean).join(" · ");
    console.info("[sandbox-auth]", { project:sandbox.project, revision:sandbox.revision, diagnostic });
    return { message, diagnostic };
  }

  const email = form.get("email");
  const password = form.get("password");

  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return fail("Preencha seu e-mail e sua senha.", "Formulário incompleto");
  }

  if (sandbox && (!sandbox.configured || sandbox.productionTarget)) {
    return fail("A prévia está com a configuração do banco incorreta.",
      sandbox.productionTarget ? "A prévia aponta para o banco de produção" : "URL ou chave Publishable ausente ou inválida");
  }

  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) {
    const detail = authDiagnostic(error);
    if (error.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos e tente novamente.", detail, error.status);
    if (!error.status || error.status >= 500) return fail("Serviço de login indisponível. Tente novamente em instantes.", detail, error.status);
    return fail("Não foi possível entrar. Confira seu e-mail e sua senha.", detail, error.status);
  }

  if (!hasHubAccess(data.user)) {
    await supabase.auth.signOut({ scope: "local" });
    return fail("Esta conta ainda não tem acesso ao Arnaldo Hub.", "Supabase autenticou a conta, mas o Hub recusou o acesso");
  }

  redirect("/painel");
}

export async function signOut() {
  const supabase = await createSupabase();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  redirect(error ? "/painel?erro=sair" : "/login");
}
