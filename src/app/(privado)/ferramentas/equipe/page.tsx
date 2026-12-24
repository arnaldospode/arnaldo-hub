import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { calendarToday } from "@/modules/calendar/dates";
import { weekDays, type Assignment, type Member, type TeamEvent } from "@/modules/team/model";
import { Team } from "@/modules/team/team";
import "./team.css";

export const metadata: Metadata = { title: "Gestão de Equipe" };

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ semana?: string | string[] }> }) {
  const user = await requireUser();
  const { semana } = await searchParams;
  const today = calendarToday();
  const days = weekDays(typeof semana === "string" ? semana : undefined, today);
  const db = await createSupabase();
  const columns = "id,title,event_date,event_time,city,venue,status";
  const [members, events, next] = await Promise.all([
    db.from("team_members").select("id,name,role,phone,rate,notes,active").eq("user_id", user.id).order("name").returns<Member[]>(),
    db.from("calendar_events").select(columns).eq("user_id", user.id).gte("event_date", days[0]).lte("event_date", days[6])
      .order("event_date").order("event_time", { nullsFirst: false }).order("id").returns<TeamEvent[]>(),
    db.from("calendar_events").select("title,event_date").eq("user_id", user.id).neq("status", "cancelado")
      .gt("event_date", days[6] > today ? days[6] : today).order("event_date").limit(1).maybeSingle(),
  ]);
  const ids = events.data?.map(event => event.id) ?? [];
  const assignments = ids.length ? await db.from("team_assignments")
    .select("id,event_id,member_id,role,arrival,place,fee,confirmation,notes,expense_id").eq("user_id", user.id).in("event_id", ids)
    .order("arrival", { nullsFirst: false }).order("id").returns<Assignment[]>() : { data: [], error: null };
  const failed = !!(members.error || events.error || assignments.error);
  return <Team members={members.data ?? []} events={events.data ?? []} assignments={assignments.data ?? []} days={days} today={today} next={next.data} failed={failed} />;
}
