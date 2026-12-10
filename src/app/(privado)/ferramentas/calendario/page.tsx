import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { calendarToday, dateKey, monthStart, parseDate, shiftDays, shiftMonths, views, weekStart, type CalendarView } from "@/modules/calendar/dates";
import type { CalendarEvent } from "@/modules/calendar/model";
import { Calendar } from "@/modules/calendar/calendar";
import "./calendar.css";

export const metadata: Metadata = { title: "Calendário" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ data?: string; visao?: string }> }) {
  const user = await requireUser();
  const params = await searchParams;
  const today = calendarToday();
  const selected = parseDate(typeof params.data === "string" ? params.data : "") ?? new Date(today + "T00:00:00Z");
  const view = typeof params.visao === "string" && Object.hasOwn(views, params.visao) ? params.visao as CalendarView : "mes";
  const first = dateKey(monthStart(selected));
  const nextMonth = dateKey(shiftMonths(monthStart(selected), 1));
  const gridStart = view === "semana" ? weekStart(selected) : weekStart(monthStart(selected));
  const gridEnd = shiftDays(gridStart, view === "semana" ? 7 : 42);
  const from = view === "lista" ? first : [first, dateKey(gridStart)].sort()[0];
  const until = view === "lista" ? nextMonth : [nextMonth, dateKey(gridEnd)].sort()[1];
  const supabase = await createSupabase();
  const columns = "id,title,sport,event_date,event_time,city,venue,platform,status,color,notes,earnings,fuel,food,lodging,extras";
  const query = () => supabase.from("calendar_events").select(columns).eq("user_id", user.id)
    .order("event_date").order("event_time", { nullsFirst: false }).order("id");

  const upcomingPromise = query().gte("event_date", today).in("status", ["planejado", "confirmado"]).limit(6).returns<CalendarEvent[]>().then(result => result);
  const events: CalendarEvent[] = [];
  let error = false;
  const batchSize = 500;
  for (let start = 0; ; start += batchSize) {
    const result = await query().gte("event_date", from).lt("event_date", until).range(start, start + batchSize - 1).returns<CalendarEvent[]>();
    if (result.error) {
      console.error("Falha ao consultar calendário:", result.error.code);
      error = true;
      break;
    }
    events.push(...result.data);
    if (result.data.length < batchSize) break;
  }
  const upcoming = await upcomingPromise;
  if (upcoming.error) console.error("Falha ao consultar próximos eventos:", upcoming.error.code);

  return (
    <Calendar
      selected={dateKey(selected)} view={view} today={today}
      events={error ? [] : events} upcoming={upcoming.data ?? []}
      loadError={error || Boolean(upcoming.error)}
    />
  );
}
