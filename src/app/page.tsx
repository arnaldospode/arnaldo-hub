import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowRight, CalendarDays, Camera, ChartNoAxesColumnIncreasing, Images, Radar } from "lucide-react";
import styles from "./landing.module.css";

const description = "Organize coberturas, encontre eventos, crie artes e acompanhe seus resultados em uma central feita para fotógrafos esportivos.";

export const metadata: Metadata = {
  title: { absolute: "Fotógrafo Esportivo Hub" },
  description,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  openGraph: { title: "Fotógrafo Esportivo Hub", description, type: "website", url: "/", images: ["/sports-editorial.webp"] },
};

const features = [
  { title: "Calendário", icon: CalendarDays, description: "Organize as datas das coberturas, os prazos de entrega e as tarefas de cada evento." },
  { title: "Radar de Eventos", icon: Radar, description: "Descubra eventos esportivos, salve favoritos e leve oportunidades para o calendário." },
  { title: "Editor de Artes", icon: Images, description: "Crie peças para divulgar suas coberturas, galerias e entregas nas redes sociais." },
  { title: "Financeiro", icon: ChartNoAxesColumnIncreasing, description: "Acompanhe receitas, despesas e o lucro de cada cobertura." },
];

export default function Home() {
  return (
    <div className={styles.landing}>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <Link className={styles.brand} href="/" aria-label="Fotógrafo Esportivo Hub, início">
            <span className={styles.mark}><Camera size={20} aria-hidden="true" /></span>
            <span>Fotógrafo <strong>Esportivo Hub</strong></span>
          </Link>
          <nav className={styles.nav} aria-label="Navegação do site">
            <a className={styles.navSection} href="#recursos">Recursos</a>
            <a className={styles.navSection} href="#plano">Plano</a>
            <Link className={styles.outline} href="/login">Entrar</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className={styles.wrap + " " + styles.hero} aria-labelledby="landing-title">
          <div className={styles.heroCopy}>
            <p className={styles.label}>Para fotógrafos esportivos</p>
            <h1 id="landing-title">Sua rotina de cobertura, em um só lugar.</h1>
            <p className={styles.lead}>Encontre eventos, organize suas coberturas, divulgue suas fotos e acompanhe o lucro de cada trabalho.</p>
            <div className={styles.actions}>
              <a className={styles.primary} href="#plano">Conhecer o plano <ArrowRight size={18} aria-hidden="true" /></a>
              <a className={styles.secondary} href="#recursos">Ver recursos <ArrowDown size={16} aria-hidden="true" /></a>
            </div>
          </div>
          <figure className={styles.photo}>
            <Image src="/sports-editorial.webp" alt="Jogador de futebol correndo em direção à bola sob os refletores" fill unoptimized preload sizes="(max-width: 760px) 92vw, 50vw" />
          </figure>
        </section>

        <section className={styles.wrap + " " + styles.features} id="recursos" aria-labelledby="features-title">
          <h2 id="features-title">Ferramentas para cada cobertura</h2>
          <div className={styles.grid}>
            {features.map(({ title, description: detail, icon: Icon }) => (
              <article className={styles.card} key={title}>
                <span className={styles.featureIcon}><Icon size={21} aria-hidden="true" /></span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.wrap + " " + styles.plan} id="plano" aria-labelledby="plan-title">
          <div>
            <p className={styles.label}>Plano mensal</p>
            <h2 id="plan-title">Acesso completo ao Hub</h2>
            <p className={styles.lead}>Calendário, Radar de Eventos, Editor de Artes e Financeiro em um único plano.</p>
          </div>
          <div className={styles.price}>
            <p><strong>R$ 19,99</strong><span> / mês</span></p>
            <p>Contratação em breve.</p>
            <Link className={styles.outline} href="/login">Já tenho acesso <ArrowRight size={17} aria-hidden="true" /></Link>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.wrap}>
          <strong>Fotógrafo Esportivo Hub</strong>
          <Link href="/login">Entrar na plataforma</Link>
        </div>
      </footer>
    </div>
  );
}
