import "server-only";
import { createSupabase } from "@/lib/supabase/server";
import { calendarToday, dateKey, shiftDays } from "@/modules/calendar/dates";
import { reminderTime, validateWorkflow } from "@/modules/calendar/workflow";
import { paidIndex, remaining, type Entry, type Payment } from "@/modules/finance/model";
import { defaultFilters, settingsFields, suggestEvents, type RadarEvent } from "@/modules/radar/model";

type DB = Awaited<ReturnType<typeof createSupabase>>;
type EventRow = { id: string; title: string; event_date: string; event_time: string | null; city: string; venue: string; workflow: unknown };

const eventColumns = "id,title,event_date,event_time,city,venue,workflow";

export async function scheduleOverview(db: DB, userId: string, today: string, until: string) {
  const upcoming = db.from("calendar_events").select(eventColumns).eq("user_id", userId)
    .in("status", ["planejado", "confirmado"]).gte("event_date", today)
    .order("event_date").order("event_time", { nullsFirst: false }).order("id").limit(1).maybeSingle().returns<EventRow | null>();
  const reminders = async () => {
    const items: { id: string; eventDate: string; title: string; label: string; when: string }[] = [];
    for (let start = 0; ; start += 500) {
      const result = await db.from("calendar_events").select(eventColumns).eq("user_id", userId)
        .neq("status", "cancelado").not("workflow->reminders", "is", null).order("id")
        .range(start, start + 499).returns<EventRow[]>();
      if (result.error) return null;
      for (const event of result.data) {
        for (const reminder of validateWorkflow(event.workflow)?.reminders ?? []) {
          if (reminder.done) continue;
          const when = reminderTime(reminder, event.event_date, event.event_time);
          if (when.slice(0, 10) >= today && when.slice(0, 10) <= until) {
            items.push({ id: event.id, eventDate: event.event_date, title: event.title, label: reminder.title, when });
          }
        }
      }
      if (result.data.length < 500) return items.sort((a, b) => a.when.localeCompare(b.when)).slice(0, 3);
    }
  };
  const [next, pending] = await Promise.all([upcoming, reminders()]);
  return { next: next.error ? undefined : next.data, pending };
}

export async function financeOverview(db: DB, userId: string, today: string, until: string) {
  const pending: { id: string; title: string; due: string; amount: number; kind: string }[] = [];
  for (let start = 0; pending.length < 3; start += 100) {
    const entries = await db.from("finance_entries").select("id,kind,description,due,state,gross,fee")
      .eq("user_id", userId).neq("state", "cancelado").in("kind", ["receita", "despesa"])
      .gte("due", today).lte("due", until).order("due").order("id").range(start, start + 99).returns<Entry[]>();
    if (entries.error) return null;
    if (!entries.data.length) break;
    const payments: Payment[] = [];
    for (let offset = 0; ; offset += 500) {
      const result = await db.from("finance_payments").select("id,entry_id,amount,paid_on,account_id")
        .eq("user_id", userId).in("entry_id", entries.data.map(entry => entry.id))
        .order("id").range(offset, offset + 499).returns<Payment[]>();
      if (result.error) return null;
      payments.push(...result.data);
      if (result.data.length < 500) break;
    }
    const byEntry = paidIndex(payments);
    for (const entry of entries.data) {
      const amount = remaining(entry, byEntry.get(entry.id) ?? []);
      if (amount > 0) pending.push({ id: entry.id, title: entry.description, due: entry.due, amount, kind: entry.kind });
      if (pending.length === 3) return pending;
    }
    if (entries.data.length < 100) break;
  }
  return pending;
}

export async function radarOverview(db: DB, userId: string, today: string) {
  const profile = await db.from("radar_profiles").select("settings").eq("user_id", userId).maybeSingle();
  if (profile.error) return null;
  const settings = settingsFields.safeParse(profile.data?.settings).data;
  if (!settings?.origin) return { configured: false, events: [] };
  const rows: RadarEvent[] = [];
  const through = dateKey(shiftDays(new Date(today + "T00:00:00Z"), 30));
  for (let start = 0; ; start += 500) {
    const result = await db.from("radar_events").select("*").eq("published", true)
      .gte("event_date", today).lte("event_date", through).not("latitude", "is", null).not("longitude", "is", null)
      .order("event_date").order("id").range(start, start + 499).returns<RadarEvent[]>();
    if (result.error) return null;
    rows.push(...result.data);
    if (result.data.length < 500) break;
  }
  return { configured: true, events: suggestEvents(rows, defaultFilters, settings, new Set(), today).slice(0, 3) };
}

export function overviewPeriod() {
  const today = calendarToday();
  return { today, until: dateKey(shiftDays(new Date(today + "T00:00:00Z"), 6)) };
}
