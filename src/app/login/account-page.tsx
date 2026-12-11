import Link from "next/link";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";
import type { ReactNode } from "react";

export function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  return <main className="login-side auth-account">
    <header className="login-header"><Brand /><ThemeToggle /></header>
    <section className="login-content">
      <h1>{title}</h1>
      {children}
      <Link className="auth-link" href="/login">Voltar ao login</Link>
    </section>
  </main>;
}
