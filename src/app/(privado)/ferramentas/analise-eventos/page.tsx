import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { calendarToday } from "@/modules/calendar/dates";
import { loadEventAnalysis } from "@/modules/event-analysis/data";
import { EventAnalysis } from "@/modules/event-analysis/view";

export const metadata = { title: "Análise de Eventos" };

export default async function EventAnalysisPage() {
  const user = await requireUser();
  const today = calendarToday();
  const events = await loadEventAnalysis(user.id, today);
  if (!events) return <section><h1>Análise de Eventos</h1><p role="alert">Não foi possível carregar as coberturas.</p>
    <Link href="/painel">Voltar ao painel</Link></section>;
  return <EventAnalysis events={events} today={today} />;
}
