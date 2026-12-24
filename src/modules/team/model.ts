import { z } from "zod";
import { dateKey, parseDate, prettyDate, shiftDays, weekStart } from "@/modules/calendar/dates";

export const teamPath = "/ferramentas/equipe";
export const confirmations = { pendente: "Aguardando", confirmado: "Confirmado", recusado: "Não vai" } as const;
export type Confirmation = keyof typeof confirmations;
export const roles = ["Fotógrafo", "Fotógrafo auxiliar", "Editor", "Vendas", "Motorista", "Apoio"];

export type Member = { id: string; name: string; role: string; phone: string; rate: number; notes: string; active: boolean };
export type Assignment = {
  id: string; event_id: string; member_id: string; role: string; arrival: string | null; place: string;
  fee: number; confirmation: Confirmation; notes: string; expense_id: string | null;
};
export type TeamEvent = { id: string; title: string; event_date: string; event_time: string | null; city: string; venue: string; status: string };

const text = (max: number) => z.string().trim().max(max);
const cents = z.number().int().min(0).max(2147483647);
export const digits = (value: string) => value.replace(/\D/g, "");

export const memberSchema = z.object({
  name: text(120).min(1), role: text(80), rate: cents, notes: text(1000),
  phone: z.string().transform(digits).refine(value => value === "" || (value.length >= 10 && value.length <= 15)),
});
export const assignmentSchema = z.object({
  event_id: z.uuid(), member_id: z.uuid(), role: text(80), place: text(160), fee: cents, notes: text(500),
  arrival: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable(),
});

export function weekDays(value: string | undefined, today: string) {
  const start = weekStart(parseDate(value ?? "") ?? new Date(today + "T00:00:00Z"));
  return Array.from({ length: 7 }, (_, index) => dateKey(shiftDays(start, index)));
}

export const time = (value: string | null) => value ? value.slice(0, 5) : "";
export const address = (event: Pick<TeamEvent, "venue" | "city">) => [event.venue, event.city].filter(Boolean).join(", ");
export const initials = (name: string) => {
  const words = name.trim().split(/\s+/);
  return ((words[0]?.[0] ?? "") + (words.length > 1 ? words.at(-1)![0] : "")).toUpperCase();
};
export const longDate = (value: string) => prettyDate(value, { weekday: "long", day: "numeric", month: "long" });

// Other active events of the same person on the same day.
export function sameDay(member: string, event: TeamEvent, events: TeamEvent[], assignments: Assignment[]) {
  return events.filter(other => other.id !== event.id && other.event_date === event.event_date && other.status !== "cancelado"
    && assignments.some(item => item.event_id === other.id && item.member_id === member && item.confirmation !== "recusado"));
}

function eventLines(event: TeamEvent) {
  const where = address(event);
  return [`*${event.title}*`, longDate(event.event_date) + (event.event_time ? `, ${time(event.event_time)}` : ""), where && `Local: ${where}`,
    where && `Mapa: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`];
}

export function personalMessage(member: Member, item: Assignment, event: TeamEvent) {
  const first = member.name.trim().split(/\s+/)[0];
  if (event.status === "cancelado") return `Oi, ${first}! O evento ${event.title}, de ${longDate(event.event_date)}, foi cancelado.`;
  const details = [...eventLines(event), item.arrival && `Chegar às: ${time(item.arrival)}`,
    item.place && `Posição: ${item.place}`, item.role && `Função: ${item.role}`, item.notes].filter(Boolean);
  return [`Oi, ${first}! Você está na escala:`, "", ...details, "", "Me confirma se pode ir?"]
    .join("\n").replace(/\n{3,}/g, "\n\n");
}

export function groupMessage(event: TeamEvent, items: Assignment[], members: Member[]) {
  const people = items.filter(item => item.confirmation !== "recusado").map(item => {
    const details = [item.role, item.arrival && `chega às ${time(item.arrival)}`, item.place].filter(Boolean).join(", ");
    return `• ${members.find(member => member.id === item.member_id)?.name ?? ""}${details ? `: ${details}` : ""}`;
  });
  return [...eventLines(event).filter(Boolean), "", "Equipe:", ...people].join("\n");
}

export function whatsapp(phone: string, message: string) {
  const number = phone.length <= 11 && phone.length >= 10 ? "55" + phone : phone;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
export function prettyPhone(phone: string) {
  const match = phone.match(/^(?:55)?(\d{2})(\d{4,5})(\d{4})$/);
  return match ? `(${match[1]}) ${match[2]}-${match[3]}` : phone;
}
