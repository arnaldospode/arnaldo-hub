import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { calendarToday } from "@/modules/calendar/dates";
import { loadEventAnalysis } from "@/modules/event-analysis/data";
import { Comparator } from "@/modules/event-analysis/comparator";
import "@/modules/event-analysis/view.css";

export const metadata = { title: "Comparador de Eventos" };

export default async function ComparatorPage() {
  const user = await requireUser();
  const today = calendarToday();
  const events = await loadEventAnalysis(user.id, today);
  if (!events) return <section><h1>Comparador de Eventos</h1><p role="alert">Não foi possível carregar as coberturas.</p>
    <Link href="/painel">Voltar ao painel</Link></section>;
  return (
    <section className="ea-page">
      <header className="ea-header"><h1>Comparador de Eventos</h1></header>
      {events.length < 2 ? (
        <div className="ea-panel ea-empty">
          <p>Para comparar, você precisa de pelo menos dois eventos com data até hoje.</p>
          <Link href="/ferramentas/calendario">Abrir Calendário</Link>
        </div>
      ) : (
        <div className="ea-panel ea-section compare">
          <Comparator events={events} today={today} />
        </div>
      )}
    </section>
  );
}
