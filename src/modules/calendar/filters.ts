import { dateKey, monthStart, shiftDays, shiftMonths, weekStart, type CalendarView } from "./dates";
import type { CalendarEvent } from "./model";

export const filterFields = {
  sport: "Modalidades",
  platform: "Plataformas",
  status: "Status",
  color: "Cores",
  city: "Cidades",
} as const;

export type FilterField = keyof typeof filterFields;
export type DateRange = { from: string; until: string };
export type CalendarFilters = Record<FilterField, string[]> & DateRange & { search: string };
export const emptyFilters: CalendarFilters = { sport: [], platform: [], status: [], color: [], city: [], from: "", until: "", search: "" };
export const filterKeys = Object.keys(filterFields) as FilterField[];
export const defaultColor = "padrao";

export const periods = [
  ["hoje", "Hoje"],
  ["semana", "Esta semana"],
  ["mes", "Este mês"],
  ["proximo", "Próximo mês"],
  ["anteriores", "Eventos anteriores"],
] as const;
export type Period = typeof periods[number][0];

export function presetRange(preset: Period, today: string): DateRange {
  const current = new Date(today + "T00:00:00Z");
  switch (preset) {
    case "hoje": return { from: today, until: today };
    case "anteriores": return { from: "", until: dateKey(shiftDays(current, -1)) };
    case "semana": return viewRange(current, "semana");
    case "mes": return viewRange(current, "mes");
    case "proximo": return viewRange(shiftMonths(current, 1), "mes");
  }
}

export function viewRange(date: Date, view: CalendarView): DateRange {
  const start = view === "semana" ? weekStart(date) : monthStart(date);
  const end = view === "semana" ? shiftDays(start, 6) : shiftDays(shiftMonths(start, 1), -1);
  return { from: dateKey(start), until: dateKey(end) };
}

export function withinRange(date: string, range: DateRange) {
  return (!range.from || date >= range.from) && (!range.until || date <= range.until);
}

export function filterValue(event: CalendarEvent, key: FilterField) {
  return event[key] ?? defaultColor;
}

function searchText(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase("pt-BR");
}

export function matchingEvents(events: CalendarEvent[], filters: CalendarFilters) {
  const words = searchText(filters.search).trim().split(/\s+/).filter(Boolean);
  return events.filter(event => {
    if (!filterKeys.every(key => !filters[key].length || filters[key].includes(filterValue(event, key)))) return false;
    if (!words.length) return true;
    const haystack = searchText([event.title, event.city, event.venue].join(" "));
    return words.every(word => haystack.includes(word));
  });
}
