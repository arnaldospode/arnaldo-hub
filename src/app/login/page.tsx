import type { Metadata } from "next";
import { LockKeyhole } from "lucide-react";
import { redirect } from "next/navigation";
import { Brand } from "@/components/brand";
import { HubArt } from "@/components/hub-art";
import { ThemeToggle } from "@/components/theme-toggle";
import { getUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await getUser()) redirect("/painel");

  return (
    <main className="login-page">
      <section className="login-side">
        <header className="login-header"><Brand /><ThemeToggle /></header>
        <div className="login-content">
          <span className="section-icon"><LockKeyhole size={22} /></span>
          <h1>Bem-vindo de volta.</h1>
          <p>Entre com seu e-mail e senha para acessar o Arnaldo Hub.</p>
          <LoginForm />
        </div>
        <footer className="login-footer"><LockKeyhole size={14} /> Acesso privado</footer>
      </section>
      <aside className="login-showcase">
        <div className="showcase-copy">
          <h2>Suas ferramentas.<br /><em>Em um só lugar.</em></h2>
          <p>Sua central de ferramentas pessoais e profissionais.</p>
        </div>
        <HubArt />
      </aside>
    </main>
  );
}
