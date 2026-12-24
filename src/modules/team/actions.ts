"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { assignmentSchema, confirmations, memberSchema, teamPath } from "./model";

type Result = { error?: string };
const uid = z.uuid();
const unavailable = { error: "Não foi possível salvar. Atualize a página e tente novamente." };
const done = (): Result => { revalidatePath(teamPath); return {}; };

export async function saveMember(input: unknown, id?: string): Promise<Result> {
  const user = await requireUser();
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success || (id && !uid.safeParse(id).success)) return { error: "Confira o nome, o telefone com DDD e o valor." };
  const db = await createSupabase();
  const query = id ? db.from("team_members").update(parsed.data).eq("user_id", user.id).eq("id", id)
    : db.from("team_members").insert({ ...parsed.data, user_id: user.id });
  const { error } = await query.select("id").single();
  return error ? unavailable : done();
}

export async function setMemberActive(id: string, active: boolean): Promise<Result> {
  const user = await requireUser();
  if (!uid.safeParse(id).success || typeof active !== "boolean") return unavailable;
  const db = await createSupabase();
  const { error } = await db.from("team_members").update({ active }).eq("user_id", user.id).eq("id", id).select("id").single();
  return error ? unavailable : done();
}

export async function deleteMember(id: string): Promise<Result> {
  const user = await requireUser();
  if (!uid.safeParse(id).success) return unavailable;
  const db = await createSupabase();
  const { error } = await db.from("team_members").delete().eq("user_id", user.id).eq("id", id).select("id").single();
  if (error?.code === "23503" || error?.code === "23001") return { error: "Esta pessoa já esteve em alguma escala. Arquive para manter o histórico." };
  return error ? unavailable : done();
}

export async function saveAssignment(input: unknown, id?: string): Promise<Result> {
  const user = await requireUser();
  const parsed = assignmentSchema.safeParse(input);
  if (!parsed.success || (id && !uid.safeParse(id).success)) return { error: "Escolha a pessoa e confira o horário e o valor." };
  const db = await createSupabase();
  if (!id) {
    const { error } = await db.from("team_assignments").insert({ ...parsed.data, user_id: user.id }).select("id").single();
    return error?.code === "23505" ? { error: "Esta pessoa já está na escala deste evento." } : error ? unavailable : done();
  }
  const { role, arrival, place, notes, fee } = parsed.data;
  const { data: current } = await db.from("team_assignments").select("fee,expense_id").eq("user_id", user.id).eq("id", id).single();
  if (!current) return unavailable;
  if (current.expense_id && current.fee !== fee) return { error: "O pagamento já está no Financeiro. Altere o valor por lá." };
  const { error } = await db.from("team_assignments").update({ role, arrival, place, notes, fee }).eq("user_id", user.id).eq("id", id).select("id").single();
  return error ? unavailable : done();
}

export async function setConfirmation(id: string, confirmation: string): Promise<Result> {
  const user = await requireUser();
  if (!uid.safeParse(id).success || !Object.hasOwn(confirmations, confirmation)) return unavailable;
  const db = await createSupabase();
  const { error } = await db.from("team_assignments").update({ confirmation }).eq("user_id", user.id).eq("id", id).select("id").single();
  return error ? unavailable : done();
}

export async function removeAssignment(id: string): Promise<Result> {
  const user = await requireUser();
  if (!uid.safeParse(id).success) return unavailable;
  const db = await createSupabase();
  const { error } = await db.from("team_assignments").delete().eq("user_id", user.id).eq("id", id).select("id").single();
  return error ? unavailable : done();
}

export async function postExpense(id: string): Promise<Result> {
  await requireUser();
  if (!uid.safeParse(id).success) return unavailable;
  const db = await createSupabase();
  const { error } = await db.rpc("team_post_expense", { assignment: id });
  if (error) return { error: "Não foi possível lançar no Financeiro. Tente novamente." };
  for (const path of ["/ferramentas/financeiro", "/ferramentas/calendario", "/painel"]) revalidatePath(path);
  return done();
}
