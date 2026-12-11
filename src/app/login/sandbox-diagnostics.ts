import "server-only";

const productionProject = "lxuumeckwbytabumgmdq.supabase.co";

export function loginSandbox() {
  if (process.env.VERCEL_ENV === "production") return null;
  if (process.env.VERCEL_GIT_COMMIT_REF !== "preview/asaas-sandbox" &&
      process.env.BILLING_SANDBOX_ENABLED !== "true") return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const hostname = url && URL.canParse(url) ? new URL(url).hostname : "";
  const project = /^[a-z0-9]+\.supabase\.co$/.test(hostname) ? hostname : undefined;
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  const revision = sha && /^[a-f0-9]{40}$/.test(sha) ? sha.slice(0,7) : undefined;
  return {
    project, revision, productionTarget: hostname === productionProject,
    configured: !!hostname && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };
}

export function authDiagnostic(error: { status?: number; code?: string }) {
  if (error.status === 429) return "Limite de tentativas do Supabase";
  if (error.status === 401 || error.status === 403) return "Acesso recusado pelo Supabase (confira URL e chave Publishable)";
  if (error.code === "email_provider_disabled") return "Login por e-mail desativado no Supabase";
  if (!error.status || error.status >= 500) return "Falha de comunicação com Supabase Auth";
  return "Credenciais ou estado da conta recusados pelo Supabase";
}
