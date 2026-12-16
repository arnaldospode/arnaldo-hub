import type { Metadata } from "next";
import { parseDate, prettyDate } from "@/modules/calendar/dates";
import { createSupabase } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { QuickEditor } from "@/modules/editor/quick/editor";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/instrument-serif/latin-400.css";
import "./quick.css";

export const metadata: Metadata = { title: "Editor de Artes" };

const eventIdPattern = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export default async function EditorPage({ searchParams }: {
  searchParams: Promise<{ evento?: string | string[] }>;
}) {
  const user = await requireUser();
  const { evento } = await searchParams;
  if (evento === undefined) return <QuickEditor />;
  if (typeof evento !== "string" || !eventIdPattern.test(evento)) {
    return <QuickEditor eventUnavailable />;
  }

  const supabase = await createSupabase();
  const { data: event, error } = await supabase.from("calendar_events")
    .select("title,event_date,venue,city")
    .eq("id", evento)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error || !event || !parseDate(event.event_date)) return <QuickEditor eventUnavailable />;

  const calendarHref = `/ferramentas/calendario?data=${event.event_date}&evento=${evento}&aba=geral`;
  return <QuickEditor key={evento} calendarHref={calendarHref} eventDetails={{
    event: event.title,
    date: prettyDate(event.event_date, { day: "numeric", month: "long", year: "numeric" }),
    venue: event.venue.trim() || event.city.trim(),
  }} />;
}
