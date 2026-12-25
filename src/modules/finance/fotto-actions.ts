"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { parseDate } from "@/modules/calendar/dates";

const cents = z.number().int().min(0).max(9000000000);
const batch = z.object({
  received: z.boolean(),
  orders: z.array(z.object({
    order_id: z.string().regex(/^[A-Za-z0-9-]{4,40}$/), event_key: z.string().min(1).max(200),
    event_name: z.string().trim().min(1).max(160), paid_on: z.string().refine(value => !!parseDate(value)),
    gross: cents, net: cents, photos: z.number().int().min(0).max(100000), paid: z.boolean(),
  }).refine(order => order.net <= order.gross)).min(1).max(1000),
});
type Result = { ok: true; entries: number } | { error: string };

function refresh() {
  for (const path of ["/ferramentas/financeiro", "/ferramentas/calendario", "/ferramentas/analise-eventos", "/ferramentas/comparador-eventos", "/painel"]) revalidatePath(path);
}

export async function importFotto(raw: unknown): Promise<Result> {
  await requireUser();
  const parsed = batch.safeParse(raw);
  if (!parsed.success) return { error: "O arquivo tem valores inválidos. Exporte as vendas novamente na Fotto." };
  const db = await createSupabase();
  const { data, error } = await db.rpc("fotto_import", parsed.data);
  if (error) {
    console.error("Falha ao importar vendas da Fotto:", error.code);
    return { error: "A importação parou antes do fim. Envie o mesmo arquivo de novo para continuar, sem risco de duplicar." };
  }
  refresh();
  return { ok: true, entries: Number(data) };
}

export async function undoFotto(): Promise<Result> {
  await requireUser();
  const db = await createSupabase();
  const { data, error } = await db.rpc("fotto_undo");
  if (error) return { error: "Não foi possível desfazer a importação." };
  refresh();
  return { ok: true, entries: Number(data) };
}
