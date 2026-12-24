import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, Bell, CalendarDays, Radar, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { accountName, readProfile } from "@/modules/profile/data";
import { greeting } from "@/modules/profile/model";
import { tools } from "@/modules/tools";

import { createSupabase } from "@/lib/supabase/server";
import { prettyDate } from "@/modules/calendar/dates";
import { validateWorkflow } from "@/modules/calendar/workflow";
import { money } from "@/modules/calendar/model";
import { financeOverview, overviewPeriod, radarOverview, scheduleOverview } from "@/modules/dashboard/data";
import { dashboardFinance } from "@/modules/dashboard/finance-data";
import { FinancialSummary } from "@/modules/dashboard/financial-summary";
import styles from "./overview.module.css";

const calendar = "/ferramentas/calendario";
const radar = "/ferramentas/radar";
const finance = "/ferramentas/financeiro";
const shortDate = (date: string) => prettyDate(date.slice(0, 10), { day: "numeric", month: "short" });
const eventHref = (id: string, date: string, tab: string) => calendar + "?" + new URLSearchParams({ evento: id, data: date, aba: tab });

async function Overview({ userId }: { userId: string }) {
  const db = await createSupabase();
  const { today, until } = overviewPeriod();
  const [agenda, payments, nearby] = await Promise.all([
    scheduleOverview(db, userId, today, until),
    financeOverview(db, userId, today, until),
    radarOverview(db, userId, today),
  ]);
  const next = agenda.next;
  const tasks = validateWorkflow(next?.workflow)?.tasks ?? [];
  return <div className={styles.grid}>
    <article className={styles.card}>
      <h2><CalendarDays size={19} aria-hidden="true" />Próxima cobertura</h2>
      {next ? <>
        <strong>{next.title}</strong>
        <p>{[shortDate(next.event_date), next.event_time?.slice(0, 5), next.venue, next.city].filter(Boolean).join(" · ")}</p>
        <Link className={styles.action} href={eventHref(next.id, next.event_date, "checklist")}>
          Abrir checklist{tasks.length > 0 && ` (${tasks.filter(task => task.done).length}/${tasks.length})`}
        </Link>
      </> : <>
        <p>{next === undefined ? "Agenda indisponível no momento." : "Nenhuma cobertura programada."}</p>
        <Link className={styles.action} href={next === undefined ? calendar : calendar + "?novo=1"}>
          {next === undefined ? "Abrir calendário" : "Cadastrar evento"}
        </Link>
      </>}
    </article>
    <article className={styles.card}>
      <h2><Bell size={19} aria-hidden="true" />Próximos 7 dias</h2>
      {agenda.pending === null ? <p>Lembretes indisponíveis no momento.</p> : agenda.pending.length === 0 ? <p>Nenhum lembrete programado.</p> :
        <ul>{agenda.pending.map((item, index) => <li key={item.id + "-" + index}>
          <Link href={eventHref(item.id, item.eventDate, "lembretes")}>{item.label || item.title}</Link>
          <small>{shortDate(item.when)} · {item.when.slice(11, 16)} · {item.title}</small>
        </li>)}</ul>}
      <h3><Wallet size={15} aria-hidden="true" /> Contas a pagar e receber</h3>
      {payments === null ? <p>Vencimentos indisponíveis no momento.</p> : payments.length === 0 ? <p>Nenhum vencimento em aberto.</p> :
        <ul>{payments.map(item => <li key={item.id}><strong>{item.title}</strong>
          <small>{shortDate(item.due)} · {item.kind === "receita" ? "A receber" : "A pagar"} · {money(item.amount)}</small>
        </li>)}</ul>}
      <Link className={styles.action} href={finance}>Abrir financeiro</Link>
    </article>
    <article className={styles.card}>
      <h2><Radar size={19} aria-hidden="true" />Eventos perto de você</h2>
      {nearby === null ? <p>Radar indisponível no momento.</p> : !nearby.configured ? <p>Defina sua localização para ver eventos em até 100 km em linha reta.</p> :
        nearby.events.length === 0 ? <p>Nenhum evento com localização verificada nos próximos 30 dias.</p> :
        <ul>{nearby.events.map(({ event, km }) => <li key={event.id}>
          <strong>{event.title}</strong>
          <small>{shortDate(event.event_date)} · {event.city}/{event.state} · {Math.round(km ?? 0)} km em linha reta</small>
        </li>)}</ul>}
      <Link className={styles.action} href={radar + (nearby && !nearby.configured ? "?ver=localizacao" : "?ver=sugeridos")}>
        {nearby && !nearby.configured ? "Configurar localização" : "Ver eventos sugeridos"}
      </Link>
    </article>
  </div>;
}

async function MonthlyFinance({ userId }: { userId: string }) {
  const db = await createSupabase();
  const { today } = overviewPeriod();
  const rows = await dashboardFinance(db, userId, today);
  return <FinancialSummary rows={rows} today={today} />;
}

export const metadata: Metadata = { title: "Visão geral" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const user = await requireUser();
  const { erro } = await searchParams;
  const { profile } = await readProfile(user.id);
  const firstName = accountName(user,profile).split(/\s+/)[0];

  return (
    <>
      {erro === "sair" && <p className="form-error" role="alert">Não foi possível encerrar a sessão. Tente novamente.</p>}
      <section className={`dashboard-hero ${styles.compactHero}`}>
        <div className="hero-copy">
          <h1>{`${greeting()}, ${firstName}!`}</h1>
          <p>Acompanhe sua agenda, os próximos vencimentos e eventos na sua região.</p>
        </div>
      </section>

      <Suspense fallback={<p className={styles.loading} role="status">Carregando resumo financeiro…</p>}>
        <MonthlyFinance userId={user.id} />
      </Suspense>

      <Suspense fallback={<p className={styles.loading} role="status">Carregando sua visão geral…</p>}>
        <Overview userId={user.id} />
      </Suspense>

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
