import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, LayoutGrid, Sparkles } from "lucide-react";
import { HubArt } from "@/components/hub-art";
import { requireUser } from "@/lib/auth";
import { tools } from "@/modules/tools";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const user = await requireUser();
  const { erro } = await searchParams;
  const fullName: unknown = user.user_metadata?.full_name;
  const firstName = typeof fullName === "string" ? fullName.trim().split(/\s+/)[0] : "";

  return (
    <>
      {erro === "sair" && <p className="form-error" role="alert">Não foi possível encerrar a sessão. Tente novamente.</p>}
      <section className="dashboard-hero">
        <div className="hero-copy">
          <span className="hero-label"><Sparkles size={15} /> Seu espaço de trabalho</span>
          <h1>{firstName ? `Olá, ${firstName}!` : "Bem-vindo ao Hub."}</h1>
          <p>Suas ferramentas de fotografia esportiva em um só lugar.</p>
        </div>
        <HubArt />
      </section>

      <section className="tools-section" aria-labelledby="tools-title">
        <div className="section-heading">
          <span className="heading-icon"><LayoutGrid size={20} /></span>
          <h2 id="tools-title">Minhas ferramentas</h2>
        </div>
        <div className="tool-grid">
          {Object.values(tools).map(({ title, description, href, icon: Icon, status }) => (
            <Link key={href} href={href} className="tool-card">
              <div className="tool-card-top"><span className="section-icon"><Icon size={23} /></span><span className="status"><span />{status}</span></div>
              <h3>{title}</h3>
              <p>{description}</p>
              <span className="tool-card-action">Ver ferramenta <ArrowRight size={16} /></span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
