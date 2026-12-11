import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { accountName, readProfile } from "@/modules/profile/data";
import { greeting } from "@/modules/profile/model";
import { tools } from "@/modules/tools";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const user = await requireUser();
  const { erro } = await searchParams;
  const { profile } = await readProfile(user.id);
  const firstName = accountName(user,profile).split(/\s+/)[0];

  return (
    <>
      {erro === "sair" && <p className="form-error" role="alert">Não foi possível encerrar a sessão. Tente novamente.</p>}
      <section className="dashboard-hero">
        <div className="hero-copy">
          <h1>{`${greeting()}, ${firstName}!`}</h1>
          <p>Suas ferramentas de fotografia esportiva em um só lugar.</p>
        </div>
      </section>

      <section className="tools-section" aria-labelledby="tools-title">
        <div className="section-heading">
          <h2 id="tools-title">Minhas ferramentas</h2>
        </div>
        <div className="tool-grid">
          {Object.values(tools).map(({ title, description, href, icon: Icon }) => (
            <Link key={href} href={href} className="tool-card">
              <span className="section-icon"><Icon size={21} aria-hidden="true" /></span>
              <div><h3>{title}</h3><p>{description}</p></div>
              <ArrowUpRight className="tool-card-arrow" size={17} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
