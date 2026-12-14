import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { calendarToday, dateKey, parseDate, views, type CalendarView } from "@/modules/calendar/dates";
import type { CalendarEvent } from "@/modules/calendar/model";
import { Calendar } from "@/modules/calendar/calendar";
import { localClock, validateWorkflow } from "@/modules/calendar/workflow";
import { linkedEventTotals } from "@/modules/finance/data";
import "./calendar.css";

export const metadata: Metadata = { title: "Calendário" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ data?: string; visao?: string; evento?: string; aba?: string; novo?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const today = calendarToday();
  const selected = parseDate(typeof params.data === "string" ? params.data : "") ?? new Date(today + "T00:00:00Z");
  const view = typeof params.visao === "string" && Object.hasOwn(views, params.visao) ? params.visao as CalendarView : "mes";
  const supabase = await createSupabase();
  const linked = linkedEventTotals(supabase, user.id);
  const columns = "id,title,sport,event_date,event_time,city,venue,platform,status,color,notes,earnings,fuel,food,lodging,extras,workflow";
  const events: CalendarEvent[] = [];
  let error = false;
  const batchSize = 500;
  for (let start = 0; ; start += batchSize) {
    const result = await supabase.from("calendar_events").select(columns).eq("user_id", user.id)
      .order("event_date").order("event_time", { nullsFirst: false }).order("id")
      .range(start, start + batchSize - 1).returns<(Omit<CalendarEvent, "status"> & { status: CalendarEvent["status"] | "realizado" })[]>();
    if (result.error) {
      console.error("Falha ao consultar calendário:", result.error.code);
      error = true;
      break;
    }
    events.push(...result.data.map(event => ({
      ...event,
      status: event.status === "realizado" ? "fotografado" as const : event.status,
      workflow: validateWorkflow(event.workflow) ?? {},
    })));
    if (result.data.length < batchSize) break;
  }
  const amounts = await linked;
  for (const event of events) event.linkedFinance = amounts ? amounts.get(event.id) : null;
  const initialEvent = events.find(event => event.id === params.evento);
  return <Calendar key={initialEvent?.id ?? (params.novo === "1" ? "novo-" + dateKey(selected) : "calendario")} initialNew={!error && params.novo === "1"} initialEvent={error ? undefined : initialEvent} initialSection={params.aba === "geral" ? 0 : params.aba === "lembretes" ? 4 : params.aba === "checklist" ? 2 : 1} selected={dateKey(selected)} view={view} today={today} clock={localClock()} events={error ? [] : events} loadError={error} />;
}
