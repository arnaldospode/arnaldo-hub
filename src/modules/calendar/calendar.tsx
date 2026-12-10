"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Bell, Camera, CalendarDays, CircleCheck, Clock3, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Plus, Wallet } from "lucide-react";
import { calendarUrl, dateKey, monthStart, parseDate, prettyDate, shiftDays, shiftMonths, views, weekStart, type CalendarView } from "./dates";
import { normalizeEventColor } from "./colors";
import { localClock, reminderKinds, reminderTime } from "./workflow";
import { CalendarFilters } from "./calendar-filters";
import { emptyFilters, matchingEvents, viewRange, withinRange, type DateRange, type Period } from "./filters";
import { EventForm } from "./event-form";
import { eventResult, money, statuses, type CalendarEvent } from "./model";

const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function Calendar({ selected, view, today, clock, events, loadError, initialEvent, initialSection = 1 }: {
  selected: string;
  view: CalendarView;
  today: string;
  events: CalendarEvent[];
  clock: string;
  loadError: boolean;
  initialEvent?: CalendarEvent;
  initialSection?: number;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<{ date: string; event?: CalendarEvent; duplicate?: boolean; section?: number } | null>(() => initialEvent ? { date: initialEvent.event_date, event: initialEvent, section: initialSection } : null);
  const [filters, setFilters] = useState(emptyFilters);
  const [now, setNow] = useState(clock);
  const [notice, setNotice] = useState("");
  const date = new Date(selected + "T00:00:00Z");
  const month = selected.slice(0, 7);
  const first = view === "semana" ? weekStart(date) : weekStart(monthStart(date));
  const last = shiftDays(first, 6);
  const days = Array.from({ length: view === "semana" ? 7 : 42 }, (_, index) => dateKey(shiftDays(first, index)));
  const customPeriod = Boolean(filters.from || filters.until);
  const visibleRange = viewRange(date, view);
  const activeRange = customPeriod ? filters : visibleRange;
  const matching = matchingEvents(events, filters);
  const period = matching.filter(event => withinRange(event.event_date, activeRange));
  const shown = view === "lista" ? period : period.filter(event => withinRange(event.event_date, visibleRange));
  const byDay = new Map<string, CalendarEvent[]>();
  for (const event of shown) {
    const group = byDay.get(event.event_date) ?? [];
    group.push(event);
    byDay.set(event.event_date, group);
  }
  const totals = period.reduce((sum, event) => {
    const result = eventResult(event);
    return {
      pending: sum.pending + Number(!["publicado", "finalizado", "cancelado"].includes(event.status)),
      published: sum.published + Number(["publicado", "finalizado"].includes(event.status)),
      revenue: sum.revenue + result.received, expenses: sum.expenses + result.expenses,
      profit: sum.profit + result.profit, sold: sum.sold + (event.workflow.performance?.sold ?? 0),
    };
  }, { pending: 0, published: 0, revenue: 0, expenses: 0, profit: 0, sold: 0 });
  const cards = [
    { label: "Eventos encontrados", value: String(period.length), icon: CalendarDays },
    { label: "Pendentes", value: String(totals.pending), icon: Clock3 },
    { label: "Publicados", value: String(totals.published), icon: CircleCheck },
    { label: "Receitas após comissões", value: money(totals.revenue), icon: ArrowUpRight },
    { label: "Total de despesas", value: money(totals.expenses), icon: ArrowDownLeft },
    { label: "Lucro líquido", value: money(totals.profit), icon: Wallet },
    { label: "Fotos vendidas", value: String(totals.sold), icon: Camera },
    { label: "Média de lucro por evento", value: period.length ? money(totals.profit / period.length) : "—", icon: Wallet },
  ];
  const upcoming = matching.filter(event => (!customPeriod || withinRange(event.event_date, filters)) && event.event_date >= today && ["planejado", "confirmado"].includes(event.status)).slice(0, 6);
  const notificationLimit = dateKey(shiftDays(new Date(now.slice(0, 10) + "T00:00:00Z"), 7));
  const notifications = events.flatMap(event => event.status === "cancelado" ? [] :
    (event.workflow.reminders ?? []).flatMap(reminder => {
      if (reminder.done) return [];
      const when = reminderTime(reminder, event.event_date, event.event_time);
      return when.slice(0, 10) <= notificationLimit ? [{ event, reminder, when }] : [];
    })).sort((a, b) => a.when.localeCompare(b.when));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(localClock()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (draft && !dialog.current?.open) dialog.current?.showModal();
  }, [draft]);

  function open(date: string, event?: CalendarEvent, section?: number) {
    setNotice("");
    setDraft({ date, event, section });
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

  function changePeriod(range: DateRange, preset?: Period) {
    if ((range.from && !parseDate(range.from)) || (range.until && !parseDate(range.until))) return;
    setFilters(current => ({ ...current, ...range }));
    if ((!range.from && !range.until) || (range.from && range.until && range.from > range.until)) return;

    let target = selected;
    if (preset === "hoje" || preset === "semana" || preset === "mes") target = today;
    else if (preset === "proximo") target = range.from;
    else if (preset === "anteriores") {
      target = matching.findLast(event => event.event_date <= range.until)?.event_date ?? range.until;
    } else if (!withinRange(target, range)) {
      target = range.from && target < range.from ? range.from : range.until;
    }
    if (target !== selected) router.push(calendarUrl(new Date(target + "T00:00:00Z"), view), { scroll: false });
  }

  function navigation(amount: number) {
    return view === "semana" ? shiftDays(date, amount * 7) : shiftMonths(date, amount);
  }

  return (
    <section className="calendar-page">
      <header className="cal-heading">
        <div><h1>Calendário</h1><p>Organize suas coberturas e acompanhe os resultados do período.</p></div>
        <button type="button" className="primary-button cal-new" disabled={loadError} onClick={() => open(selected)}><Plus size={18} /> Novo evento</button>
      </header>

      {notice && <p className="cal-notice" role="status">{notice}</p>}
      {loadError && <p className="form-error" role="alert">Não foi possível carregar o calendário. <button type="button" className="cal-retry" onClick={() => router.refresh()}>Tentar novamente</button></p>}

      {!loadError && <CalendarFilters filters={filters} events={events} today={today}
        count={period.length} visibleCount={shown.length} onChange={setFilters} onPeriod={changePeriod} />}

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
            <div className="cal-event-list">{shown.length ? shown.map(event => eventRow(event)) : <p>Nenhum evento neste período.</p>}</div>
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

        {!loadError && <aside className="cal-side">
          <section className="cal-panel cal-upcoming">
            <h2>Próximos eventos</h2>
            <div className="cal-event-list">{upcoming.length ? upcoming.map(event => eventRow(event)) : <p>Nenhum evento agendado.</p>}</div>
          </section>
          <section className="cal-panel cal-upcoming">
            <h2 className="cal-reminder-heading"><Bell size={16} /> Lembretes e prazos</h2>
            <div className="cal-event-list cal-notifications">{notifications.length ? notifications.map(({ event, reminder, when }, index) =>
              <button type="button" className="cal-event-row" key={`${event.id}-${index}`} onClick={() => open(event.event_date, event, 4)}>
                <span className="cal-event-copy"><strong>{reminder.title || reminderKinds[reminder.kind]}</strong>
                  <small>{event.title} · {prettyDate(when.slice(0, 10), { day: "2-digit", month: "2-digit" })} às {when.slice(11)}</small>
                </span>
                <span className={when <= now ? "cal-overdue" : "cal-status"}>{when <= now ? "Atrasado" : "Próximo"}</span>
              </button>
            ) : <p>Nenhum lembrete próximo ou atrasado.</p>}</div>
          </section>
        </aside>}
      </div>

      <dialog className="cal-dialog" ref={dialog} aria-labelledby="calendar-dialog-title" onClose={() => setDraft(null)}>
        {draft && <EventForm key={draft.duplicate ? "duplicate" : draft.event?.id ?? "new"} {...draft}
          onDuplicate={event => setDraft({ date: "", event, duplicate: true })}
          onClose={close} onSaved={saved} />}
      </dialog>
    </section>
  );
}
