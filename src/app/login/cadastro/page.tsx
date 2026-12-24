import { redirect } from "next/navigation";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { HubArt } from "@/components/hub-art";
import { ThemeToggle } from "@/components/theme-toggle";
import { getAccount } from "@/lib/auth";
import { commercialSignup } from "@/modules/billing/config";
import { SignupForm } from "../signup-form";

export const metadata = { title: "Criar conta grátis" };

export default async function SignupPage() {
  const account = await getAccount();
  if (account) redirect(account.state.access ? "/painel" : "/assinatura");
  const legal = commercialSignup();
  return <main className="login-page">
    <section className="login-side">
      <header className="login-header"><Brand /><ThemeToggle /></header>
      <div className="login-content">
        {legal ? <SignupForm terms={legal.terms} privacy={legal.privacy} /> : <>
          <h1>Crie sua conta</h1>
          <p>As novas contas ainda estão em fase de preparação. Se você já tem uma conta ou recebeu um convite, entre normalmente.</p>
          <Link className="auth-link" href="/login">Voltar ao login</Link>
        </>}
      </div>
      <span />
    </section>
    <aside className="login-showcase">
      <div className="showcase-copy">
        <h2>Como funcionam os 7 dias</h2>
        <ol className="signup-steps">
          <li><strong>Você confirma o e-mail</strong><span>O teste só começa depois disso.</span></li>
          <li><strong>Usa todas as ferramentas</strong><span>Calendário, Financeiro, Radar, Editor de Artes e as demais.</span></li>
          <li><strong>No fim, decide se continua</strong><span>Seus eventos, projetos e lançamentos ficam guardados.</span></li>
        </ol>
      </div>
      <HubArt />
    </aside>
  </main>;
}
