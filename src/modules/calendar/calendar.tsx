"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownLeft, ArrowUpRight, Bell, Camera, CalendarDays, CircleCheck, Clock3, ChevronLeft, ChevronRight, Plus, Wallet } from "lucide-react";
import { calendarUrl, dateKey, monthStart, parseDate, prettyDate, shiftDays, shiftMonths, views, weekStart, type CalendarView } from "./dates";
import { normalizeEventColor } from "./colors";
import { localClock, reminderKinds, reminderTime } from "./workflow";
import { CalendarFilters } from "./calendar-filters";
import { emptyFilters, matchingEvents, viewRange, withinRange, type DateRange, type Period } from "./filters";
import { moveEvent } from "./actions";
import { EventForm } from "./event-form";
import { FottoLogo } from "@/components/fotto-logo";
import { FottoEvents } from "./fotto-events";
import { periodResult, money, statuses, type CalendarEvent } from "./model";

const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

export function Calendar({ selected, view, today, clock, events, loadError, initialEvent, initialSection = 1, initialNew = false }: {
  selected: string;
  view: CalendarView;
  today: string;
  events: CalendarEvent[];
  clock: string;
  loadError: boolean;
  initialEvent?: CalendarEvent;
  initialSection?: number;
  initialNew?: boolean;
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<{ date: string; event?: CalendarEvent; duplicate?: boolean; section?: number } | null>(() => initialEvent ? { date: initialEvent.event_date, event: initialEvent, section: initialSection } : initialNew ? { date: selected } : null);
  const [filters, setFilters] = useState(emptyFilters);
  const [now, setNow] = useState(clock);
  const [notice, setNotice] = useState("");
  const [importing, setImporting] = useState(false);
  const [focusedDay, setFocusedDay] = useState<{ period: string; day: string }>();
  const drag = useRef<{ event: CalendarEvent; pointer: number; x: number; y: number; moved: boolean } | null>(null);
  const draggedClick = useRef(false);
  const movePending = useRef(false);
  const [dropDay, setDropDay] = useState<string>();
  const [moveError, setMoveError] = useState("");
  const activeDay = focusedDay?.period === selected ? focusedDay.day : selected;
  const date = new Date(selected + "T00:00:00Z");
  const month = selected.slice(0, 7);
  const first = view === "semana" ? weekStart(date) : weekStart(monthStart(date));
  const last = shiftDays(first, 6);
  const daysInMonth = shiftDays(shiftMonths(monthStart(date), 1), -1).getUTCDate();
  const gridDays = Math.ceil((daysInMonth + (monthStart(date).getUTCDay() + 6) % 7) / 7) * 7;
  const days = Array.from({ length: view === "semana" ? 7 : gridDays }, (_, index) => dateKey(shiftDays(first, index)));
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
  const dayEvents = matching.filter(event => event.event_date === activeDay && (!customPeriod || withinRange(activeDay, filters)));
  const totals = period.reduce((sum, event) => {
    const result = periodResult(event);
    return {
      pending: sum.pending + Number(!["publicado", "finalizado", "cancelado"].includes(event.status)),
      published: sum.published + Number(["publicado", "finalizado"].includes(event.status)),
      revenue: sum.revenue + result.received, expenses: sum.expenses + result.expenses,
      profit: sum.profit + result.profit, sold: sum.sold + (event.workflow.performance?.sold ?? 0),
    };
  }, { pending: 0, published: 0, revenue: 0, expenses: 0, profit: 0, sold: 0 });
  const monthTotals = matching.filter(event => event.event_date.startsWith(month)).reduce((sum, event) => {
    const result = periodResult(event);
    return { gross: sum.gross + result.gross, fees: sum.fees + result.commission, revenue: sum.revenue + result.received, expenses: sum.expenses + result.expenses, profit: sum.profit + result.profit };
  }, { gross: 0, fees: 0, revenue: 0, expenses: 0, profit: 0 });
  const cards = [
    { label: "Eventos encontrados", value: String(period.length), icon: CalendarDays },
    { label: "Pendentes", value: String(totals.pending), icon: Clock3 },
    { label: "Publicados", value: String(totals.published), icon: CircleCheck },
    { monthlyFinance: true, label: "Receitas após comissões", value: money(totals.revenue), icon: ArrowUpRight },
    { monthlyFinance: true, label: "Total de despesas", value: money(totals.expenses), icon: ArrowDownLeft },
    { monthlyFinance: true, label: "Lucro líquido", value: money(totals.profit), icon: Wallet },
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

  function refreshDate(message: string, destination?: string) {
    if (destination) setFocusedDay({ period: selected, day: destination });
    setNotice(message);
    if (destination && (view === "semana" ? destination < dateKey(first) || destination > dateKey(last) : !destination.startsWith(month))) {
      router.push(calendarUrl(new Date(destination + "T00:00:00Z"), view));
    } else {
      router.refresh();
    }
  }

  function saved(message: string, destination?: string) {
    close();
    refreshDate(message, destination);
  }

  function dragStart(pointer: PointerEvent<HTMLButtonElement>, event: CalendarEvent) {
    if (pointer.button !== 0 || drag.current || movePending.current) return;
    draggedClick.current = false;
    drag.current = { event, pointer: pointer.pointerId, x: pointer.clientX, y: pointer.clientY, moved: false };
    pointer.currentTarget.setPointerCapture(pointer.pointerId);
  }

  function dropTarget(pointer: PointerEvent<HTMLButtonElement>) {
    return document.elementFromPoint(pointer.clientX, pointer.clientY)?.closest<HTMLElement>("[data-calendar-day]")?.dataset.calendarDay;
  }

  function dragMove(pointer: PointerEvent<HTMLButtonElement>) {
    const current = drag.current;
    if (!current || current.pointer !== pointer.pointerId) return;
    if (!current.moved && Math.hypot(pointer.clientX - current.x, pointer.clientY - current.y) < 7) return;
    current.moved = true;
    setDropDay(dropTarget(pointer));
  }

  function dragEnd(pointer: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const current = drag.current;
    if (!current || current.pointer !== pointer.pointerId) return;
    drag.current = null;
    setDropDay(undefined);
    draggedClick.current = current.moved;
    const destination = !cancelled && current.moved ? dropTarget(pointer) : undefined;
    if (destination && destination !== current.event.event_date) void reschedule(current.event, destination);
  }

  async function reschedule(event: CalendarEvent, destination: string) {
    movePending.current = true;
    setNotice("");
    setMoveError("");
    try {
      const result = await moveEvent(event.id, event.event_date, destination);
      if (result.ok) refreshDate("Evento reagendado.", destination);
      else setMoveError(result.error);
    } catch {
      setMoveError("A conexão foi interrompida. Atualize o calendário para conferir a data.");
    } finally {
      movePending.current = false;
    }
  }

  function eventRow(event: CalendarEvent, compact = false, upcomingRow = false) {
    const when = prettyDate(event.event_date, { day: "2-digit", month: "short" });
    const color = event.color ? normalizeEventColor(event.color) : null;
    return (
      <button
        type="button" key={event.id}
        className={compact ? "cal-chip cal-movable" : "cal-event-row"} data-status={event.status}
        title={`${event.title} · ${statuses[event.status]}`}
        onPointerDown={compact ? pointer => dragStart(pointer, event) : undefined}
        onPointerMove={compact ? dragMove : undefined}
        onPointerUp={compact ? pointer => dragEnd(pointer) : undefined}
        onPointerCancel={compact ? pointer => dragEnd(pointer, true) : undefined}
        onLostPointerCapture={compact ? pointer => dragEnd(pointer, true) : undefined}
        onClick={pointer => {
          if (compact && pointer.detail > 0 && draggedClick.current) {
            draggedClick.current = false;
            return;
          }
          open(event.event_date, event);
        }}
      >
        <span className="cal-dot" aria-hidden="true" data-custom={color ? true : undefined}
          style={color ? { backgroundColor: color } : undefined} />
        <span className="cal-event-copy"><strong>{event.title}</strong>
          {!compact && <small>{[when, event.event_time?.slice(0, 5) ?? "Sem horário", upcomingRow ? null : event.sport, event.city].filter(Boolean).join(" · ")}</small>}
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
        <div className="cal-heading-actions"><button type="button" className="cal-button" disabled={loadError} onClick={() => setImporting(true)}><FottoLogo /> Trazer da Fotto</button>
          <button type="button" className="primary-button cal-new" disabled={loadError} onClick={() => open(activeDay)}><Plus size={18} /> Novo evento</button></div>
      </header>

      {moveError && <p className="form-error" role="alert">{moveError}</p>}
      {notice && <p className="cal-notice" role="status">{notice}</p>}
      {loadError && <p className="form-error" role="alert">Não foi possível carregar o calendário. <button type="button" className="cal-retry" onClick={() => router.refresh()}>Tentar novamente</button></p>}

      {!loadError && <CalendarFilters filters={filters} events={events} today={today}
        count={period.length} visibleCount={shown.length} onChange={setFilters} onPeriod={changePeriod} />}

      <div className="cal-layout">
        <div className="cal-panel">
          <div className="cal-toolbar">
            <div className="cal-period-nav">
              <div className="cal-nav">
                <Link scroll={false} className="icon-button" aria-label={view === "semana" ? "Semana anterior" : "Mês anterior"} href={calendarUrl(navigation(-1), view)}><ChevronLeft size={18} /></Link>
                <Link scroll={false} className="icon-button" aria-label={view === "semana" ? "Próxima semana" : "Próximo mês"} href={calendarUrl(navigation(1), view)}><ChevronRight size={18} /></Link>
              </div>
              <h2>{view === "semana"
                ? `${prettyDate(dateKey(first), { day: "numeric", month: "short" })} – ${prettyDate(dateKey(last), { day: "numeric", month: "short", year: "numeric" })}`
                : prettyDate(selected, { month: "long", year: "numeric" })}</h2>
            </div>
            <div className="cal-nav">
              <Link scroll={false} className="cal-button" href={calendarUrl(new Date(today + "T00:00:00Z"), view)} onClick={() => setFocusedDay({ period: today, day: today })}>Hoje</Link>
              <label className="cal-jump"><span>Ir para data</span><input type="date" aria-label="Ir para data" value={activeDay} min="1900-01-01" max="9998-12-31" onChange={event => {
                const target = parseDate(event.target.value);
                if (target) {
                  const day = dateKey(target);
                  setFocusedDay({ period: day, day });
                  router.push(calendarUrl(target, view), { scroll: false });
                }
              }} /></label>
            </div>
            <nav className="cal-views" aria-label="Visualização do calendário">
              {Object.entries(views).map(([key, label]) => (
                <Link scroll={false} href={calendarUrl(new Date(activeDay + "T00:00:00Z"), key as CalendarView)} aria-current={key === view ? "page" : undefined} key={key}>{label}</Link>
              ))}
            </nav>
          </div>

          {!loadError && view !== "lista" && (
            <p className="cal-grid-hint"><Plus size={14} aria-hidden="true" /><span>Clique no número do dia para adicionar um evento.</span></p>
          )}
          {!loadError && (view === "lista" ? (
            <div className="cal-event-list">{shown.length ? shown.map(event => eventRow(event)) : <p>Nenhum evento neste período.</p>}</div>
          ) : (
            <div className={`cal-grid cal-grid-${view}`}>
              {weekdays.map(day => <span className="cal-weekday" key={day}>{day}</span>)}
              {days.map((day, index) => (
                <div className="cal-day" key={day} data-calendar-day={day} data-drop={day === dropDay} data-today={day === today} data-outside={view === "mes" && !day.startsWith(month)} data-selected={day === activeDay}>
                  <button type="button" className="cal-day-select" aria-pressed={day === activeDay}
                    aria-label={`Selecionar ${prettyDate(day, { dateStyle: "long" })}`}
                    onClick={() => setFocusedDay({ period: selected, day })} />
                  <button type="button" className="cal-day-number" title="Adicionar evento nesta data" aria-current={day === today ? "date" : undefined}
                    aria-label={`Novo evento em ${prettyDate(day, { dateStyle: "long" })}`} onClick={() => { setFocusedDay({ period: selected, day }); open(day); }}>
                    {Number(day.slice(-2))}
                    <Plus className="cal-day-add-mark" size={11} aria-hidden="true" />
                  </button>
                  {view === "semana" && <span className="cal-mobile-weekday">{weekdays[index]}</span>}
                  <div className="cal-day-events">{(byDay.get(day) ?? []).slice(0, 2).map(event => eventRow(event, true))}
                    {(byDay.get(day)?.length ?? 0) > 2 && <button type="button" className="cal-day-more" aria-label={`Ver todos os eventos de ${prettyDate(day, { dateStyle: "long" })}`} onClick={() => setFocusedDay({ period: selected, day })}>+{(byDay.get(day)?.length ?? 0) - 2}</button>}
                  </div>
                </div>
              ))}
            </div>
          ))}
          {!loadError && view !== "lista" && <section className="cal-day-agenda" aria-labelledby="cal-active-day">
            <div className="cal-agenda-heading">
              <h2 id="cal-active-day"><span>Agenda do dia</span> {prettyDate(activeDay, { weekday: "long", day: "numeric", month: "long" })}</h2>
              <button type="button" className="cal-button" onClick={() => open(activeDay)}><Plus size={16} /> Novo nesta data</button>
            </div>
            <div className="cal-event-list">{dayEvents.length ? dayEvents.map(event => eventRow(event)) : <p>Nenhum evento para esta data com os filtros atuais.</p>}</div>
          </section>}
        </div>

        {!loadError && <aside className="cal-side">
          <section className="cal-panel cal-upcoming">
            <h2>Próximos eventos</h2>
            <div className="cal-event-list">{upcoming.length ? upcoming.map(event => eventRow(event, false, true)) : <p>Nenhum evento agendado.</p>}</div>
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

      {!loadError && <section className="cal-panel cal-month-finance" aria-labelledby="cal-month-finance">
        <h2 id="cal-month-finance">Financeiro <span>{prettyDate(selected, { month: "long", year: "numeric" })}</span></h2>
        <dl>
          {monthTotals.fees > 0 && <>
            <div><dt>Faturamento bruto</dt><dd>{money(monthTotals.gross)}</dd></div>
            <div><dt>Comissões</dt><dd>{money(monthTotals.fees)}</dd></div>
          </>}
          <div><dt>Receitas líquidas</dt><dd>{money(monthTotals.revenue)}</dd></div>
          <div><dt>Despesas</dt><dd>{money(monthTotals.expenses)}</dd></div>
          <div><dt>Lucro</dt><dd>{money(monthTotals.profit)}</dd></div>
        </dl>
      </section>}
      {!loadError && <details className="cal-panel cal-summary"><summary>Resumo do período <span>{period.length} {period.length === 1 ? "evento" : "eventos"} · {money(totals.profit)} de lucro</span></summary><div className="cal-metrics">
        {cards.filter(card => customPeriod || view === "semana" || !card.monthlyFinance).map(({ label, value, icon: Icon }) => <div className="cal-metric" key={label}>
          <span><Icon size={16} aria-hidden="true" /> {label}</span><strong>{value}</strong>
        </div>)}
      </div></details>}

      {importing && <FottoEvents onClose={() => setImporting(false)} onDone={message => { setImporting(false); setNotice(message); router.refresh(); }} />}
      <dialog className="cal-dialog" ref={dialog} aria-labelledby="calendar-dialog-title" onClose={() => setDraft(null)}>
        {draft && <EventForm key={draft.duplicate ? "duplicate" : draft.event?.id ?? "new"} {...draft}
          onDuplicate={event => setDraft({ date: "", event, duplicate: true })}
          onClose={close} onSaved={saved} />}
      </dialog>
    </section>
  );
}
