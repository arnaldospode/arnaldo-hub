"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { calendarToday, parseDate } from "./dates";
import { proposeEvents, type FottoGroup, type FottoProposal } from "./fotto";

const items = z.array(z.object({
  keys: z.array(z.string().min(1).max(200)).min(1).max(200), title: z.string().trim().min(1).max(160),
  sport: z.string().trim().max(120), date: z.string().refine(value => !!parseDate(value)),
})).min(1).max(500);

function refresh() {
  for (const path of ["/ferramentas/calendario", "/ferramentas/financeiro", "/ferramentas/analise-eventos", "/ferramentas/comparador-eventos", "/painel"]) revalidatePath(path);
}

export async function listFottoEvents(): Promise<{ proposals: FottoProposal[]; created: number; today: string } | { error: string }> {
  const user = await requireUser();
  const db = await createSupabase();
  const [groups, created] = await Promise.all([
    db.rpc("fotto_unlinked"),
    db.from("calendar_events").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("origin", "fotto"),
  ]);
  if (groups.error || created.error) return { error: "Não foi possível consultar as vendas da Fotto." };
  return { proposals: proposeEvents(groups.data as FottoGroup[]), created: created.count ?? 0, today: calendarToday() };
}

export async function createFottoEvents(raw: unknown): Promise<{ total: number } | { error: string }> {
  await requireUser();
  const parsed = items.safeParse(raw);
  if (!parsed.success || parsed.data.some(item => item.date > calendarToday())) return { error: "Revise os nomes e as datas dos eventos." };
  const db = await createSupabase();
  const { data, error } = await db.rpc("fotto_create_events", { items: parsed.data });
  if (error) return { error: "Não foi possível criar os eventos. Nenhum foi gravado." };
  refresh();
  return { total: Number(data) };
}

export async function undoFottoEvents(): Promise<{ total: number } | { error: string }> {
  await requireUser();
  const db = await createSupabase();
  const { data, error } = await db.rpc("fotto_undo_events");
  if (error) return { error: "Não foi possível remover os eventos." };
  refresh();
  return { total: Number(data) };
}
