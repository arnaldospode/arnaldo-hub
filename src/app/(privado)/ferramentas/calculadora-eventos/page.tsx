import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { EventCalculator } from "@/modules/event-calculator/calculator";
import { preferencesSchema, simulationSchema, type CalendarOption, type SavedSimulation } from "@/modules/event-calculator/model";
import "./calculator.css";

export const metadata = { title: "Calculadora de Eventos" };

async function collectRows<Row>(read: (start: number, end: number) => PromiseLike<{ data: Row[] | null; error: unknown }>) {
  const batchSize = 500;
  const rows: Row[] = [];
  for (let start = 0; ; start += batchSize) {
    const { data, error } = await read(start, start + batchSize - 1);
    if (error || !data) return { rows, ready: false };
    rows.push(...data);
    if (data.length < batchSize) return { rows, ready: true };
  }
}

export default async function CalculatorPage() {
  const user = await requireUser();
  const db = await createSupabase();
  const owner = user.id;
  const [saved, preferences, calendar] = await Promise.all([
    collectRows((start, end) => db.from("event_simulations").select("id,data,updated_at,event_id").eq("user_id", owner)
      .order("updated_at", { ascending: false }).order("id").range(start, end)),
    db.from("event_calculator_preferences").select("data").eq("user_id", owner).maybeSingle(),
    collectRows((start, end) => db.from("calendar_events").select("id,title,event_date").eq("user_id", owner)
      .order("event_date", { ascending: false }).order("id").range(start, end).returns<CalendarOption[]>()),
  ]);
  const simulations: SavedSimulation[] = saved.rows.flatMap(row => {
    const draft = simulationSchema.safeParse(row.data);
    return draft.success ? [{ ...row, data: draft.data }] : [];
  });
  return <EventCalculator simulations={simulations} preferences={preferencesSchema.safeParse(preferences.data?.data).data}
    events={calendar.rows} persistenceReady={saved.ready && !preferences.error} calendarReady={calendar.ready} />;
}
