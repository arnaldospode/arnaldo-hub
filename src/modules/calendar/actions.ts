"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { normalizeEventColor } from "./colors";
import { parseDate } from "./dates";
import { validateWorkflow } from "./workflow";
import { parseMoney, statuses, type CalendarEvent } from "./model";

const path = "/ferramentas/calendario";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
type Result = { ok: true } | { ok: false; error: string };

function value(form: FormData, name: string) {
  const input = form.get(name);
  return typeof input === "string" ? input.trim() : "";
}

export async function saveEvent(form: FormData): Promise<Result> {
  const user = await requireUser();
  const id = value(form, "id");
  const title = value(form, "title");
  const event_date = value(form, "event_date");
  const event_time = value(form, "event_time");
  const status = value(form, "status") as CalendarEvent["status"];
  const sport = value(form, "sport");
  const city = value(form, "city");
  const venue = value(form, "venue");
  const platform = value(form, "platform");
  const notes = value(form, "notes");
  let workflow;
  try {
    workflow = validateWorkflow(JSON.parse(value(form, "workflow") || "{}"));
  } catch {
    workflow = null;
  }
  if (!workflow) return { ok: false, error: "Revise as tarefas, os horários, os links HTTP/HTTPS e os valores de desempenho." };
  const colorInput = value(form, "color");
  const color = normalizeEventColor(colorInput);

  if (colorInput && !color) {
    return { ok: false, error: "Informe um código HEX válido para a cor do evento." };
  }

  if (!title || !parseDate(event_date) || !Object.hasOwn(statuses, status) || (id && !uuid.test(id))) {
    return { ok: false, error: "Informe o nome, uma data válida e o status do evento." };
  }
  if (event_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(event_time)) {
    return { ok: false, error: "Informe um horário válido." };
  }
  if (title.length > 160 || venue.length > 160 || [sport, city, platform].some(item => item.length > 120) || notes.length > 3000) {
    return { ok: false, error: "Um dos campos excede o limite de caracteres." };
  }

  const earnings = parseMoney(value(form, "earnings") || "0");
  const fuel = parseMoney(value(form, "fuel") || "0");
  const food = parseMoney(value(form, "food") || "0");
  const lodging = parseMoney(value(form, "lodging") || "0");
  const labels = form.getAll("expenseLabel");
  const amounts = form.getAll("expenseAmount");
  const extras = labels.map((label, index) => ({
    label: typeof label === "string" ? label.trim() : "",
    amount: typeof amounts[index] === "string" ? parseMoney(amounts[index].trim()) : null,
  }));

  if (
    earnings === null || fuel === null || food === null || lodging === null ||
    labels.length !== amounts.length || extras.length > 30 ||
    extras.some(item => !item.label || item.label.length > 120 || item.amount === null)
  ) {
    return { ok: false, error: "Revise os valores e as descrições dos gastos. Use até duas casas decimais." };
  }

  const supabase = await createSupabase();
  const fields = {
    title, sport, event_date, event_time: event_time || null, city, venue, platform, status, color,
    notes, earnings, fuel, food, lodging, extras, workflow,
  };
  const operation = id
    ? supabase.from("calendar_events").update(fields).eq("id", id).eq("user_id", user.id)
    : supabase.from("calendar_events").insert({ ...fields, user_id: user.id });
  const { error } = await operation.select("id").single();
  if (error?.code === "P0409") return { ok: false, error: "Este evento tem valores já recebidos ou pagos. Estorne a baixa no Financeiro antes de alterar esses valores." };
  if (error) return { ok: false, error: "Não foi possível salvar o evento. Tente novamente." };
  revalidatePath(path);
  revalidatePath("/painel");
  return { ok: true };
}

export async function deleteEvent(id: string): Promise<Result> {
  const user = await requireUser();
  if (!uuid.test(id)) return { ok: false, error: "Evento inválido." };
  const supabase = await createSupabase();
  const { error } = await supabase.from("calendar_events").delete().eq("id", id).eq("user_id", user.id).select("id").single();
  if (error) return { ok: false, error: "Não foi possível excluir o evento." };
  revalidatePath(path);
  revalidatePath("/painel");
  return { ok: true };
}

export async function moveEvent(id: string, from: string, to: string): Promise<Result> {
  const user = await requireUser();
  if (!uuid.test(id) || !parseDate(from) || !parseDate(to) || from === to) {
    return { ok: false, error: "Escolha outra data válida para o evento." };
  }
  const supabase = await createSupabase();
  const { data, error } = await supabase.from("calendar_events").update({ event_date: to })
    .eq("id", id).eq("user_id", user.id).eq("event_date", from).select("id").maybeSingle();
  if (error || !data) return { ok: false, error: "Não foi possível reagendar. Atualize o calendário e tente novamente." };
  revalidatePath(path);
  revalidatePath("/painel");
  revalidatePath("/ferramentas/financeiro");
  return { ok: true };
}
