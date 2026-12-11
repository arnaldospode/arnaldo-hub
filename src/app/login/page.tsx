import type { Metadata } from "next";
import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { HubArt } from "@/components/hub-art";
import { ThemeToggle } from "@/components/theme-toggle";
import { getUser } from "@/lib/auth";
import { LoginForm } from "./login-form";
import { loginSandbox } from "./sandbox-diagnostics";

export const metadata: Metadata = { title: "Entrar", alternates: { canonical: "/login" } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ senha?: string }> }) {
  const sandbox = loginSandbox();
  if ((!sandbox || (sandbox.configured && !sandbox.productionTarget)) && await getUser()) redirect("/painel");

  const { senha } = await searchParams;

  return (
    <main className="login-page">
      <section className="login-side">
        <header className="login-header"><Brand /><ThemeToggle /></header>
        <div className="login-content">
          <span className="section-icon"><LockKeyhole size={22} /></span>
          <h1>Bem-vindo de volta.</h1>
          <p>Entre com seu e-mail e senha para acessar o Arnaldo Hub.</p>
          {senha === "alterada" && <p role="status">Senha salva. Entre com sua nova senha.</p>}
          {sandbox && <p>Prévia Asaas Sandbox{sandbox.revision && ` · versão ${sandbox.revision}`}{sandbox.project && ` · ${sandbox.project}`}</p>}
          <LoginForm />
          <Link className="auth-link" href="/login/recuperar">Esqueci minha senha</Link>
        </div>
        <footer className="login-footer"><LockKeyhole size={14} /> Acesso privado</footer>
      </section>
      <aside className="login-showcase">
        <div className="showcase-copy">
          <h2>Seu trabalho, em foco.</h2>
          <p>Planeje coberturas, crie artes e acompanhe seus resultados.</p>
        </div>
        <HubArt />
      </aside>
    </main>
  );
}
