"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { calculateCoverage, preferencesSchema, simulationSchema } from "./model";

const path = "/ferramentas/calculadora-eventos";
const uuid = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;

export async function saveSimulation(input: unknown, id?: string, revision?: string) {
  const user = await requireUser();
  const parsed = simulationSchema.safeParse(input);
  if (!parsed.success) return { error: "Confira modalidade, cidade, data e os limites dos valores informados." };
  if (parsed.data.expenses.some(expense => !expense.name)) return { error: "Dê um nome a cada despesa personalizada." };
  if (id && (!uuid.test(id) || !revision)) return { error: "Simulação inválida." };

  const db = await createSupabase();
  const fields = { data: parsed.data, updated_at: new Date().toISOString() };
  const operation = id
    ? db.from("event_simulations").update(fields).eq("user_id", user.id).eq("id", id).eq("updated_at", revision)
    : db.from("event_simulations").insert({ ...fields, user_id: user.id });
  const { data, error } = await operation.select("id,data,updated_at,event_id").single();
  if (error) return { error: "Não foi possível salvar. Se a simulação mudou em outro dispositivo, abra-a novamente pelo histórico." };
  revalidatePath(path);
  return { simulation: data };
}

export async function deleteSimulation(id: string) {
  const user = await requireUser();
  if (!uuid.test(id)) return { error: "Simulação inválida." };
  const db = await createSupabase();
  const { error } = await db.from("event_simulations").delete().eq("user_id", user.id).eq("id", id);
  if (error) return { error: "Não foi possível excluir a simulação." };
  revalidatePath(path);
  return {};
}

export async function saveCalculatorPreferences(input: unknown) {
  const user = await requireUser();
  const parsed = preferencesSchema.safeParse(input);
  if (!parsed.success) return { error: "Confira os valores escolhidos como padrão." };
  const db = await createSupabase();
  const { error } = await db.from("event_calculator_preferences").upsert({ user_id: user.id, data: parsed.data });
  if (error) return { error: "Não foi possível salvar os valores padrão." };
  revalidatePath(path);
  return {};
}

export async function sendSimulationForecast(id: string, target: string | null) {
  const user = await requireUser();
  if (!uuid.test(id) || (target !== null && !uuid.test(target))) return { error: "Simulação ou evento inválido." };
  const db = await createSupabase();
  const { data, error } = await db.from("event_simulations").select("data,updated_at")
    .eq("id", id).eq("user_id", user.id).single();
  const parsed = simulationSchema.safeParse(data?.data);
  if (error || !parsed.success) return { error: "Abra e salve a simulação antes de enviá-la ao Calendário." };
  const result = calculateCoverage(parsed.data);
  if (result.missingConsumption) return { error: "Informe o consumo do veículo para calcular a previsão completa." };
  if ([result.gross, result.commission, result.expenses].some(value => !Number.isSafeInteger(value) || value > 2147483647)) {
    return { error: "Os valores estimados excedem o limite de uma previsão do Calendário." };
  }

  const response = await db.rpc("send_simulation_forecast", {
    simulation_id: id, expected_updated_at: data.updated_at, target_event_id: target,
    gross_cents: result.gross, commission_cents: result.commission, expenses_cents: result.expenses,
  });
  if (response.error || typeof response.data !== "string") {
    return { error: "Não foi possível enviar a previsão. Confira se o evento existe e tente novamente." };
  }
  revalidatePath(path);
  revalidatePath("/ferramentas/calendario");
  revalidatePath("/painel");
  return { eventId: response.data };
}
