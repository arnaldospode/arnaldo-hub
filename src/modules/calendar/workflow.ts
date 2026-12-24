import { states } from "@/modules/profile/model";
import { parseDate } from "./dates";

export const suggestedTasks = [
  "Preparar equipamentos", "Carregar baterias", "Preparar cartões de memória",
  "Realizar cobertura fotográfica", "Fazer backup das fotos", "Selecionar fotografias",
  "Editar fotografias", "Publicar na plataforma", "Divulgar a galeria",
  "Conferir resultados financeiros",
];

export const linkKinds = {
  galeria: "Galeria de fotos", vendas: "Plataforma de vendas", inscricao: "Inscrição do evento", outro: "Outro",
} as const;

export const reminderKinds = {
  evento: "Antecedência do evento", edicao: "Prazo para edição",
  publicacao: "Prazo para publicação", personalizado: "Lembrete personalizado",
} as const;

export const performanceFields = {
  games: "Jogos ou provas", produced: "Fotos produzidas",
  sold7: "Fotos vendidas nos primeiros 7 dias", sold15: "Fotos vendidas nos primeiros 15 dias",
  sold30: "Fotos vendidas nos primeiros 30 dias",
  athletes: "Atletas fotografados", published: "Fotos publicadas", sold: "Fotos vendidas",
  orders: "Pedidos", commission: "Comissões das plataformas (R$)",
  coverage: "Horas de cobertura", editing: "Horas de edição", travel: "Horas de deslocamento",
} as const;

export type Task = { title: string; done: boolean };
export type EventLink = { kind: keyof typeof linkKinds; title: string; url: string };
export type Reminder = { kind: keyof typeof reminderKinds; title: string; when: string; hours: number; done: boolean };
export type Performance = Partial<Record<keyof typeof performanceFields, number>>;
export const forecastFields = { gross: "Vendas brutas", commission: "Comissões", expenses: "Despesas" } as const;
export type CoverageForecast = Record<keyof typeof forecastFields, number>;
export type Workflow = { seriesName?: string; edition?: string; state?: (typeof states)[number]; tasks?: Task[]; links?: EventLink[]; reminders?: Reminder[]; performance?: Performance; forecast?: CoverageForecast };

const datetime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/;
const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const line = (value: unknown, max = 160): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const bounded = (value: unknown, max: number, integer = true): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max && (!integer || Number.isInteger(value));

export function safeLink(value: string) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function validateWorkflow(raw: unknown): Workflow | null {
  if (!object(raw)) return null;
  const { state, tasks = [], links = [], reminders = [], performance = {}, forecast } = raw;
  const validState = states.find(uf => uf === state);
  if (state !== undefined && state !== "" && !validState) return null;
  if (!Array.isArray(tasks) || !Array.isArray(links) || !Array.isArray(reminders) || !object(performance)) return null;
  if (tasks.length > 50 || links.length > 20 || reminders.length > 20) return null;

  const checkedTasks: Task[] = [];
  for (const task of tasks) {
    if (!object(task) || !line(task.title) || typeof task.done !== "boolean") return null;
    checkedTasks.push({ title: task.title.trim(), done: task.done });
  }
  const checkedLinks: EventLink[] = [];
  for (const link of links) {
    if (!object(link) || typeof link.kind !== "string" || !Object.hasOwn(linkKinds, link.kind) ||
      !line(link.title) || !line(link.url, 1500)) return null;
    const url = safeLink(link.url);
    if (!url || url.length > 1500) return null;
    checkedLinks.push({ kind: link.kind as EventLink["kind"], title: link.title.trim(), url });
  }
  const checkedReminders: Reminder[] = [];
  for (const reminder of reminders) {
    if (!object(reminder) || typeof reminder.kind !== "string" || !Object.hasOwn(reminderKinds, reminder.kind) ||
      typeof reminder.title !== "string" || reminder.title.length > 160 ||
      typeof reminder.done !== "boolean" || typeof reminder.when !== "string" ||
      !bounded(reminder.hours, 8760)) return null;
    if (reminder.kind !== "evento" && (!datetime.test(reminder.when) || !parseDate(reminder.when.slice(0, 10)))) return null;
    checkedReminders.push({
      kind: reminder.kind as Reminder["kind"], title: reminder.title.trim(),
      when: reminder.kind === "evento" ? "" : reminder.when,
      hours: reminder.kind === "evento" ? reminder.hours : 0, done: reminder.done,
    });
  }
  const checkedPerformance: Performance = {};
  for (const [key, value] of Object.entries(performance)) {
    if (!Object.hasOwn(performanceFields, key) || !bounded(value, 2147483647, !["coverage", "editing", "travel"].includes(key))) return null;
    checkedPerformance[key as keyof Performance] = value;
  }
  const { seriesName = "", edition = "" } = raw;
  if (typeof seriesName !== "string" || typeof edition !== "string" || seriesName.length > 100 || edition.length > 80) return null;
  const snapshots = [checkedPerformance.sold7, checkedPerformance.sold15, checkedPerformance.sold30, checkedPerformance.sold]
    .filter((value): value is number => value !== undefined);
  if (snapshots.some((value, index) => index > 0 && value < snapshots[index - 1])) return null;
  let checkedForecast: CoverageForecast | undefined;
  if (forecast !== undefined) {
    if (!object(forecast) || !bounded(forecast.gross, 2147483647) ||
      !bounded(forecast.commission, 2147483647) || !bounded(forecast.expenses, 2147483647)) return null;
    checkedForecast = { gross: forecast.gross, commission: forecast.commission, expenses: forecast.expenses };
  }
  return {
    ...(checkedForecast ? { forecast: checkedForecast } : {}),
    ...(validState ? { state: validState } : {}),
    ...(raw.tasks === undefined ? {} : { tasks: checkedTasks }),
    links: checkedLinks,
    reminders: checkedReminders,
    seriesName: seriesName.trim(), edition: edition.trim(), performance: checkedPerformance,
  };
}

export function reminderTime(reminder: Reminder, date: string, time: string | null) {
  if (reminder.kind !== "evento") return reminder.when;
  const event = new Date(`${date}T${time?.slice(0, 5) ?? "09:00"}Z`);
  return new Date(event.getTime() - reminder.hours * 3600000).toISOString().slice(0, 16);
}

const clock = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
});

export function localClock() {
  return clock.format(new Date()).replace(" ", "T");
}
