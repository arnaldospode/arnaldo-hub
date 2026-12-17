"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { resolveAccount } from "@/lib/auth";
import { siteUrl } from "@/lib/site";
import { createSupabase } from "@/lib/supabase/server";

export async function requestRecovery(_state: string, form: FormData) {
  const email = z.email().max(254).safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return "Informe um e-mail válido.";
  const supabase = await createSupabase();
  await supabase.auth.resetPasswordForEmail(email.data, {
    redirectTo: new URL("/login/confirmar", siteUrl).href,
  });
  return "Se houver uma conta elegível, você receberá o link por e-mail.";
}

export async function setAccountPassword(_state: string, form: FormData) {
  const input = z.object({
    token_hash: z.string().regex(/^[a-zA-Z0-9_-]{16,256}$/),
    type: z.enum(["invite", "recovery"]),
    password: z.string().min(8).max(72),
  }).safeParse(Object.fromEntries(form));
  if (!input.success || Buffer.byteLength(input.data.password, "utf8") > 72 ||
    input.data.password !== form.get("confirmation")) {
    return "Informe uma senha de 8 a 72 bytes e repita a mesma senha.";
  }

  const { token_hash, type, password } = input.data;
  const supabase = await createSupabase();
  const { data, error } = await supabase.auth.verifyOtp({ token_hash, type });
  if (error || !data.user) return "Link inválido ou expirado. Solicite um novo link.";
  if (!(await resolveAccount(supabase, data.user))) {
    // A confirmação da conta é independente da aprovação administrativa do Hub.
    if (type === "invite") {
      const { error: passwordError } = await supabase.auth.updateUser({ password });
      await supabase.auth.signOut({ scope: "local" });
      return passwordError ? "Não foi possível salvar a senha. Solicite um novo link." :
        "Conta confirmada. Aguarde a autorização do administrador para entrar.";
    }
    await supabase.auth.signOut({ scope: "local" });
    return "Esta conta ainda não tem acesso ao Fotógrafo Esportivo Hub.";
  }
  const { error: passwordError } = await supabase.auth.updateUser({ password });
  await supabase.auth.signOut({ scope: "local" });
  if (passwordError) return "Não foi possível salvar a senha. Solicite um novo link e tente outra senha.";
  redirect("/login?senha=alterada");
}
