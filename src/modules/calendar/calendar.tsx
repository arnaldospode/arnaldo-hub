"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Plus, Wallet } from "lucide-react";
import { calendarUrl, dateKey, monthStart, prettyDate, shiftDays, shiftMonths, views, weekStart, type CalendarView } from "./dates";
import { normalizeEventColor } from "./colors";
import { EventForm } from "./event-form";
import { money, statuses, totalExpenses, type CalendarEvent } from "./model";

const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function Calendar({ selected, view, today, events, upcoming, loadError }: {
  selected: string;
  view: CalendarView;
  today: string;
  events: CalendarEvent[];
  upcoming: CalendarEvent[];
  loadError: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<{ date: string; event?: CalendarEvent } | null>(null);
  const [notice, setNotice] = useState("");
  const date = new Date(selected + "T00:00:00Z");
  const month = selected.slice(0, 7);
  const first = view === "semana" ? weekStart(date) : weekStart(monthStart(date));
  const last = shiftDays(first, 6);
  const days = Array.from({ length: view === "semana" ? 7 : 42 }, (_, index) => dateKey(shiftDays(first, index)));
  const byDay = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const group = byDay.get(event.event_date) ?? [];
    group.push(event);
    byDay.set(event.event_date, group);
  }
  const monthly = events.filter(event => event.event_date.startsWith(month));
  const gains = monthly.reduce((sum, event) => sum + event.earnings, 0);
  const costs = monthly.reduce((sum, event) => sum + totalExpenses(event), 0);
  const cards = [
    { label: "Eventos do mês", value: String(monthly.length), icon: CalendarDays },
    { label: "Total de ganhos", value: money(gains), icon: ArrowUpRight },
    { label: "Total de gastos", value: money(costs), icon: ArrowDownLeft },
    { label: "Lucro líquido", value: money(gains - costs), icon: Wallet },
  ];

  useEffect(() => {
    if (draft && !dialog.current?.open) dialog.current?.showModal();
  }, [draft]);

  function open(date: string, event?: CalendarEvent) {
    setNotice("");
    setDraft({ date, event });
  }

  function close() {
    dialog.current?.close();
    setDraft(null);
  }

  function saved(message: string, destination?: string) {
    close();
    setNotice(message);
    if (destination && (view === "semana" ? destination < dateKey(first) || destination > dateKey(last) : !destination.startsWith(month))) {
      router.push(calendarUrl(new Date(destination + "T00:00:00Z"), view));
    } else {
      router.refresh();
    }
  }

  function eventRow(event: CalendarEvent, compact = false) {
    const when = prettyDate(event.event_date, { day: "2-digit", month: "short" });
    const color = event.color ? normalizeEventColor(event.color) : null;
    return (
      <button
        type="button" key={event.id}
        className={compact ? "cal-chip" : "cal-event-row"} data-status={event.status}
        title={`${event.title} · ${statuses[event.status]}`}
        onClick={() => open(event.event_date, event)}
      >
        <span className="cal-dot" aria-hidden="true" data-custom={color ? true : undefined}
          style={color ? { backgroundColor: color } : undefined} />
        <span className="cal-event-copy"><strong>{event.title}</strong>
          {!compact && <small>{[when, event.event_time?.slice(0, 5), event.sport, event.city].filter(Boolean).join(" · ")}</small>}
        </span>
        {!compact && <span className="cal-status">{statuses[event.status]}</span>}
      </button>
    );
  }

  function navigation(amount: number) {
    return view === "semana" ? shiftDays(date, amount * 7) : shiftMonths(date, amount);
  }

  return (
    <section className="calendar-page">
      <header className="cal-heading">
        <div><h1>Calendário</h1><p>Organize suas coberturas e acompanhe os resultados do mês.</p></div>
        <button type="button" className="primary-button cal-new" disabled={loadError} onClick={() => open(selected)}><Plus size={18} /> Novo evento</button>
      </header>

      {notice && <p className="cal-notice" role="status">{notice}</p>}
      {loadError && <p className="form-error" role="alert">Não foi possível carregar o calendário. <button type="button" className="cal-retry" onClick={() => router.refresh()}>Tentar novamente</button></p>}

      {!loadError && <div className="cal-metrics">
        {cards.map(({ label, value, icon: Icon }) => <div className="cal-metric" key={label}>
          <span><Icon size={16} aria-hidden="true" /> {label}</span><strong>{value}</strong>
        </div>)}
      </div>}

      <div className="cal-layout">
        <div className="cal-panel">
          <div className="cal-toolbar">
            <h2>{view === "semana"
              ? `${prettyDate(dateKey(first), { day: "numeric", month: "short" })} – ${prettyDate(dateKey(last), { day: "numeric", month: "short", year: "numeric" })}`
              : prettyDate(selected, { month: "long", year: "numeric" })}</h2>
            <div className="cal-nav">
              <Link className="icon-button" aria-label="Ano anterior" title="Ano anterior" href={calendarUrl(shiftMonths(date, -12), view)}><ChevronsLeft size={16} /></Link>
              <Link className="icon-button" aria-label="Período anterior" title="Período anterior" href={calendarUrl(navigation(-1), view)}><ChevronLeft size={17} /></Link>
              <Link className="cal-button" href={calendarUrl(new Date(today + "T00:00:00Z"), view)}>Hoje</Link>
              <Link className="icon-button" aria-label="Próximo período" title="Próximo período" href={calendarUrl(navigation(1), view)}><ChevronRight size={17} /></Link>
              <Link className="icon-button" aria-label="Próximo ano" title="Próximo ano" href={calendarUrl(shiftMonths(date, 12), view)}><ChevronsRight size={16} /></Link>
            </div>
            <nav className="cal-views" aria-label="Visualização do calendário">
              {Object.entries(views).map(([key, label]) => (
                <Link href={calendarUrl(date, key as CalendarView)} aria-current={key === view ? "page" : undefined} key={key}>{label}</Link>
              ))}
            </nav>
          </div>

          {!loadError && (view === "lista" ? (
            <div className="cal-event-list">{monthly.length ? monthly.map(event => eventRow(event)) : <p>Nenhum evento neste mês.</p>}</div>
          ) : (
            <div className={`cal-grid cal-grid-${view}`}>
              {weekdays.map(day => <span className="cal-weekday" key={day}>{day}</span>)}
              {days.map((day, index) => (
                <div className="cal-day" key={day} data-outside={view === "mes" && !day.startsWith(month)}>
                  <button type="button" className="cal-day-number" aria-current={day === today ? "date" : undefined}
                    aria-label={`Novo evento em ${prettyDate(day, { dateStyle: "long" })}`} onClick={() => open(day)}>
                    {Number(day.slice(-2))}
                  </button>
                  {view === "semana" && <span className="cal-mobile-weekday">{weekdays[index]}</span>}
                  <div className="cal-day-events">{byDay.get(day)?.map(event => eventRow(event, true))}</div>
                </div>
              ))}
            </div>
          ))}
        </div>

        {!loadError && <aside className="cal-panel cal-upcoming">
          <h2>Próximos eventos</h2>
          <div className="cal-event-list">{upcoming.length ? upcoming.map(event => eventRow(event)) : <p>Nenhum evento agendado.</p>}</div>
        </aside>}
      </div>

      <dialog className="cal-dialog" ref={dialog} aria-labelledby="calendar-dialog-title" onClose={() => setDraft(null)}>
        {draft && <EventForm {...draft} onClose={close} onSaved={saved} />}
      </dialog>
    </section>
  );
}
