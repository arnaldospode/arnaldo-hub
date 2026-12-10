"use client";

import { useId, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { prettyDate } from "./dates";
import { eventPalette, normalizeEventColor } from "./colors";
import { statuses, type CalendarEvent } from "./model";
import {
  defaultColor, emptyFilters, filterFields, filterKeys, filterValue, periods, presetRange,
  type CalendarFilters as FilterState, type DateRange, type FilterField, type Period,
} from "./filters";

type Props = {
  filters: FilterState;
  events: CalendarEvent[];
  today: string;
  count: number;
  visibleCount: number;
  onChange: (filters: FilterState) => void;
  onPeriod: (range: DateRange, preset?: Period) => void;
};

function optionLabel(key: FilterField, value: string) {
  if (key === "status") return statuses[value as keyof typeof statuses] ?? value;
  if (key === "color") return value === defaultColor ? "Cor padrão" : eventPalette.find(([, hex]) => hex === value)?.[0] ?? value.toUpperCase();
  return value;
}

function FilterSwatch({ value }: { value: string }) {
  const color = normalizeEventColor(value);
  return <span className="cal-filter-swatch" style={color ? { backgroundColor: color } : undefined} aria-hidden="true" />;
}

function periodLabel({ from, until }: DateRange) {
  const format = (value: string) => prettyDate(value, { day: "2-digit", month: "2-digit", year: "numeric" });
  if (from && until) return from === until ? format(from) : `${format(from)} – ${format(until)}`;
  return from ? `A partir de ${format(from)}` : `Até ${format(until)}`;
}

export function CalendarFilters({ filters, events, today, count, visibleCount, onChange, onPeriod }: Props) {
  const panelId = useId();
  const [expanded, setExpanded] = useState(false);
  const hasPeriod = Boolean(filters.from || filters.until);
  const invalidPeriod = Boolean(filters.from && filters.until && filters.from > filters.until);
  const active = filterKeys.flatMap(key => filters[key].map(value => ({ key, value })));
  const activeCount = active.length + Number(hasPeriod) + Number(Boolean(filters.search.trim()));

  function toggle(key: FilterField, value: string) {
    const values = filters[key];
    onChange({ ...filters, [key]: values.includes(value) ? values.filter(item => item !== value) : [...values, value] });
  }

  return (
    <section className="cal-panel cal-filters" aria-label="Filtros do calendário">
      <div className="cal-filter-toolbar">
        <label className="cal-filter-search">
          <Search size={17} aria-hidden="true" />
          <input type="search" value={filters.search} aria-label="Buscar por evento, cidade ou local"
            placeholder="Evento, cidade ou local" onChange={event => onChange({ ...filters, search: event.target.value })} />
        </label>
        <button type="button" className="cal-button cal-filter-toggle" aria-expanded={expanded} aria-controls={panelId} onClick={() => setExpanded(!expanded)}>
          <SlidersHorizontal size={16} aria-hidden="true" /> Filtros{activeCount > 0 && <span>{activeCount}</span>}
        </button>
      </div>

      <div id={panelId} className="cal-filter-controls" data-expanded={expanded}>
        <div className="cal-filter-presets" role="group" aria-label="Atalhos de período">
          {periods.map(([key, label]) => {
            const range = presetRange(key, today);
            const pressed = filters.from === range.from && filters.until === range.until;
            return <button key={key} type="button" className="cal-button" aria-pressed={pressed}
              onClick={() => onPeriod(range, key)}>{label}</button>;
          })}
        </div>
        <div className="cal-filter-options" hidden={!expanded}>
          <div className="cal-filter-grid">
            {filterKeys.map(key => {
              const available = key === "status" ? Object.keys(statuses) : events.map(event => filterValue(event, key)).filter(Boolean);
              const options = [...new Set([...available, ...filters[key]])];
              if (key !== "status") options.sort((a, b) => optionLabel(key, a).localeCompare(optionLabel(key, b), "pt-BR"));
              return (
                <details className="cal-facet" name={panelId} key={key}>
                  <summary>{filterFields[key]}{filters[key].length > 0 && <span>{filters[key].length}</span>}</summary>
                  <div className="cal-facet-options">
                    {options.length === 0 && <p>Sem opções cadastradas.</p>}
                    {options.map(value => (
                      <label className="cal-facet-option" key={value}>
                        <input type="checkbox" checked={filters[key].includes(value)} onChange={() => toggle(key, value)} />
                        {key === "color" && <FilterSwatch value={value} />}
                        <span>{optionLabel(key, value)}</span>
                      </label>
                    ))}
                  </div>
                </details>
              );
            })}
          </div>
          <div className="cal-filter-dates" role="group" aria-label="Período personalizado">
            <label>De<input type="date" min="1900-01-01" max="9998-12-31" value={filters.from}
              onChange={event => onPeriod({ from: event.target.value, until: filters.until })} /></label>
            <label>Até<input type="date" min="1900-01-01" max="9998-12-31" value={filters.until}
              onChange={event => onPeriod({ from: filters.from, until: event.target.value })} /></label>
          </div>
        </div>
      </div>

      {invalidPeriod && <p className="form-error" role="alert">A data final deve ser igual ou posterior à data inicial.</p>}
      {activeCount > 0 && (
        <ul className="cal-filter-chips" aria-label="Filtros ativos">
          {filters.search.trim() && <li><button type="button" aria-label="Remover busca" onClick={() => onChange({ ...filters, search: "" })}>
            Busca: {filters.search.trim()} <X size={14} aria-hidden="true" />
          </button></li>}
          {hasPeriod && <li><button type="button" aria-label="Remover período" onClick={() => onPeriod({ from: "", until: "" })}>
            {periodLabel(filters)} <X size={14} aria-hidden="true" />
          </button></li>}
          {active.map(({ key, value }) => (
            <li key={`${key}:${value}`}><button type="button" aria-label={`Remover ${optionLabel(key, value)} de ${filterFields[key]}`} onClick={() => toggle(key, value)}>
              {key === "color" && <FilterSwatch value={value} />} {optionLabel(key, value)} <X size={14} aria-hidden="true" />
            </button></li>
          ))}
        </ul>
      )}
      <div className="cal-filter-footer">
        <span role="status" aria-live="polite">{count === 1 ? "1 evento encontrado" : `${count} eventos encontrados`}
          {visibleCount !== count && ` · ${visibleCount} nesta visualização`}</span>
        {activeCount > 0 && <button className="cal-filter-clear" type="button" onClick={() => onChange(emptyFilters)}>Limpar todos os filtros</button>}
      </div>
    </section>
  );
}
