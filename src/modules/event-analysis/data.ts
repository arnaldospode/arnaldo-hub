import "server-only";
import { createSupabase } from "@/lib/supabase/server";
import { financeRows } from "@/modules/finance/data";
import { coverageRows, type EntryInput, type EventInput } from "./model";

export async function loadEventAnalysis(userId: string, today: string) {
  const db = await createSupabase();
  const [events, entries] = await Promise.all([
    financeRows<EventInput>(db, "calendar_events", "id,title,event_date,sport,city,platform,status,earnings,fuel,food,lodging,extras,workflow", userId, "id"),
    financeRows<EntryInput>(db, "finance_entries", "event_id,kind,state,gross,fee,category,platform", userId, "id"),
  ]);
  return events.error || entries.error ? null : coverageRows(events.rows, entries.rows, today);
}
