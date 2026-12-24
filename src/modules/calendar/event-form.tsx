"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ChevronDown, Copy, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { EventLocation } from "./event-location";
import { EventColorField } from "./event-color-field";
import { deleteEvent, saveEvent } from "./actions";
import { Checklist, LinksAndReminders, PerformanceFields } from "./workflow-fields";
import { parseDate } from "./dates";
import { forecastFields, performanceFields, suggestedTasks, validateWorkflow, type Performance } from "./workflow";
import { compareCoverage, eventResult, money, parseMoney, statuses, type CalendarEvent } from "./model";

type DraftExpense = { key: string; label: string; amount: string };
const financeFields = [
  ["earnings", "Valor ganho"], ["fuel", "Combustível"], ["food", "Alimentação"], ["lodging", "Hospedagem"],
] as const;
const textFields = [
  ["sport", "Modalidade esportiva", 120],
  ["venue", "Local", 160], ["platform", "Plataforma de venda", 120],
] as const;

const formatInput = (value = 0) => value ? (value / 100).toFixed(2).replace(".", ",") : "";

const tabs = ["Informações gerais", "Financeiro", "Checklist", "Desempenho", "Links e lembretes"] as const;

export function EventForm({ event, date, duplicate, section = 0, onDuplicate, onClose, onSaved }: {
  event?: CalendarEvent;
  date: string;
  duplicate?: boolean;
  section?: number;
  onDuplicate: (event: CalendarEvent) => void;
  onClose: () => void;
  onSaved: (message: string, destination?: string) => void;
}) {
  const [amounts, setAmounts] = useState(() => Object.fromEntries(financeFields.map(([field]) => [field, formatInput(duplicate ? 0 : event?.[field])])));
  const [extras, setExtras] = useState<DraftExpense[]>(() => (duplicate ? [] : event?.extras)?.map((expense, index) => ({
    key: String(index), label: expense.label, amount: formatInput(expense.amount) || "0",
  })) ?? []);
  const [tab, setTab] = useState(section);
  const existingTasks = event?.workflow.tasks ?? suggestedTasks.map(title => ({ title, done: false }));
  const [tasks, setTasks] = useState(() => duplicate ? existingTasks.filter(task => !task.done) : existingTasks);
  const [links, setLinks] = useState(() => duplicate ? [] : event?.workflow.links ?? []);
  const [reminders, setReminders] = useState(() => duplicate ? [] : event?.workflow.reminders ?? []);
  const [stats, setStats] = useState<Partial<Record<keyof typeof performanceFields, string>>>(() => Object.fromEntries(
    Object.entries(duplicate ? {} : event?.workflow.performance ?? {}).map(([key, value]) =>
      [key, key === "commission" ? formatInput(value) : String(value).replace(".", ",")])
  ));
  const [seriesName, setSeriesName] = useState(event?.workflow.seriesName ?? "");
  const [edition, setEdition] = useState(duplicate ? "" : event?.workflow.edition ?? "");
  const initialForecast = duplicate ? undefined : event?.workflow.forecast;
  const [forecastInputs, setForecastInputs] = useState(() => ({
    gross: initialForecast ? formatInput(initialForecast.gross) || "0,00" : "",
    commission: initialForecast ? formatInput(initialForecast.commission) || "0,00" : "",
    expenses: initialForecast ? formatInput(initialForecast.expenses) || "0,00" : "",
  }));
  const [forecastOpen, setForecastOpen] = useState(Boolean(initialForecast));
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const performance: Performance = {};
  let invalidStats = false;
  for (const [key, value] of Object.entries(stats)) {
    if (!value.trim()) continue;
    const decimal = ["coverage", "editing", "travel"].includes(key);
    const accepted = decimal ? /^\d{1,8}([.,]\d{1,2})?$/ : /^\d{1,10}$/;
    const parsed = key === "commission" ? parseMoney(value.trim()) : accepted.test(value.trim()) ? Number(value.replace(",", ".")) : null;
    if (parsed === null || parsed > 2147483647) invalidStats = true;
    else performance[key as keyof Performance] = parsed;
  }

  const gross = parseMoney(amounts.earnings) ?? 0;
  const result = eventResult({
    earnings: gross, fuel: parseMoney(amounts.fuel) ?? 0, food: parseMoney(amounts.food) ?? 0,
    lodging: parseMoney(amounts.lodging) ?? 0,
    extras: extras.map(expense => ({ label: expense.label, amount: parseMoney(expense.amount) ?? 0 })),
    workflow: { performance },
    linkedFinance: duplicate ? undefined : event?.linkedFinance,
  });

  const hasForecastInput = Object.values(forecastInputs).some(value => value.trim());
  const plannedGross = parseMoney(forecastInputs.gross.trim());
  const plannedCommission = parseMoney(forecastInputs.commission.trim());
  const plannedExpenses = parseMoney(forecastInputs.expenses.trim());
  const forecast = plannedGross !== null && plannedCommission !== null && plannedExpenses !== null
    ? { gross: plannedGross, commission: plannedCommission, expenses: plannedExpenses }
    : undefined;
  const comparison = forecast && compareCoverage(forecast, result);
  const closureRows = {
    ...forecastFields, received: "Receita após comissões", profit: "Lucro líquido",
  };
  const closureOrder = ["gross", "commission", "received", "expenses", "profit"] as const;

  function submit(form: FormData) {
    setError("");
    const chosenDate = String(form.get("event_date") ?? "");
    if (!String(form.get("title") ?? "").trim() || !parseDate(chosenDate) || (duplicate && event?.event_date === chosenDate)) {
      setTab(0);
      return setError(duplicate ? "Informe um nome e escolha uma nova data para a cópia." : "Informe o nome e uma data válida.");
    }
    if (invalidStats) {
      setTab(3);
      return setError("Revise os valores da aba Desempenho.");
    }
    if (hasForecastInput && !forecast) {
      setTab(1);
      setForecastOpen(true);
      return setError("Preencha os três valores da previsão. Use 0 quando não houver valor e informe até duas casas decimais.");
    }
    const workflow = validateWorkflow({ state: form.get("state") ?? "", tasks, links, reminders, performance, forecast, seriesName, edition });
    if (!workflow) return setError("Confira se as vendas acumuladas estão em ordem crescente e dentro do total. Revise também checklist, links e lembretes.");
    form.set("workflow", JSON.stringify(workflow));
    startTransition(async () => {
      try {
        const result = await saveEvent(form);
        if (!result.ok) return setError(result.error);
        const chosen = String(form.get("event_date"));
        onSaved(duplicate ? "Evento duplicado." : event ? "Evento atualizado." : "Evento cadastrado.", chosen);
      } catch {
        setError("Não foi possível salvar o evento. Verifique a conexão e tente novamente.");
      }
    });
  }

  function remove() {
    if (!event || duplicate) return;
    setError("");
    startTransition(async () => {
      try {
        const result = await deleteEvent(event.id);
        if (!result.ok) return setError(result.error);
        onSaved("Evento excluído.");
      } catch {
        setError("Não foi possível excluir o evento. Tente novamente.");
      }
    });
  }

  function changeExpense(key: string, change: Partial<DraftExpense>) {
    setExtras(current => current.map(expense => expense.key === key ? { ...expense, ...change } : expense));
  }

  return (
    <form noValidate onSubmit={event => { event.preventDefault(); submit(new FormData(event.currentTarget)); }} className="cal-form">
      <div className="cal-form-header">
        <h2 id="calendar-dialog-title">{duplicate ? "Duplicar evento" : event ? "Editar evento" : "Novo evento"}</h2>
        <div className="cal-form-actions">
          {event && !duplicate && <button className="cal-button" type="button" aria-pressed={tab === tabs.length}
            onClick={() => setTab(tabs.length)}>Fechar cobertura</button>}
          <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose} disabled={pending}><X size={18} /></button>
        </div>
      </div>
      <div className="cal-detail-tabs" role="group" aria-label="Seções do evento">
        {tabs.map((label, index) => <button key={label} type="button" className="cal-button"
          aria-pressed={tab === index} onClick={() => setTab(index)}>{label}</button>)}
      </div>
      <fieldset disabled={pending} className="cal-form-body">
        {event && !duplicate && !pending && (
          <Link className="cal-button cal-create-art" href={`/ferramentas/editor?evento=${event.id}`} prefetch={false}
            title="Usa os dados salvos do evento">
            <ImagePlus size={16} aria-hidden="true" /> Criar arte de divulgação
          </Link>
        )}
        {event && !duplicate && <input type="hidden" name="id" value={event.id} />}
        <section className="cal-tab-content" hidden={tab !== 0} aria-label={tabs[0]}>
          <div className="cal-form-essentials">
            <label>Nome do evento<input name="title" defaultValue={event?.title} maxLength={160} required /></label>
            <div className="cal-form-grid">
              <label>Data<input name="event_date" type="date" min="1900-01-01" max="9998-12-31" defaultValue={date} required /></label>
              <label>Horário (opcional)<input name="event_time" type="time" defaultValue={event?.event_time?.slice(0, 5)} /></label>
            </div>
          </div>
          <div className="cal-form-grid">
            <EventLocation initialState={event?.workflow.state} initialCity={event?.city} usePreference={!event || !!duplicate} />
            {textFields.map(([field, label, limit]) => <label key={field}>{label}<input name={field} defaultValue={event?.[field]} maxLength={limit} /></label>)}
          </div>
          <label>Status<select aria-label="Status" name="status" defaultValue={duplicate ? "planejado" : event?.status ?? "planejado"}>
            {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <details className="cal-color-options">
            <summary>Personalizar cor <ChevronDown size={15} aria-hidden="true" /></summary>
            <EventColorField initial={event?.color} />
          </details>
          <label>Observações<textarea name="notes" defaultValue={event?.notes} maxLength={3000} rows={3} /></label>
        </section>
        <section className="cal-tab-content" hidden={tab !== 1} aria-label={tabs[1]}>
        <h3>Ganhos e gastos</h3>
        <p className="cal-help">Informe o faturamento bruto aqui e as comissões na aba Desempenho, uma única vez.</p>
        {!duplicate && event?.linkedFinance && <p className="cal-help">Lançamentos vinculados pelo Financeiro incluídos no resultado: {money(event.linkedFinance.earnings - event.linkedFinance.fees)} em receitas líquidas e {money(event.linkedFinance.expenses)} em despesas.</p>}
        <div className="cal-form-grid">
          {financeFields.map(([field, label]) => <label key={field}>{label} (R$)<input name={field} inputMode="decimal" maxLength={11} placeholder="0,00" value={amounts[field]} onChange={e => setAmounts({ ...amounts, [field]: e.target.value })} /></label>)}
        </div>
        {extras.map((expense, index) => (
          <div className="cal-expense" key={expense.key}>
            <label>Outro gasto <input name="expenseLabel" value={expense.label} maxLength={120} onChange={e => changeExpense(expense.key, { label: e.target.value })} required /></label>
            <label>Valor (R$)<input name="expenseAmount" inputMode="decimal" value={expense.amount} maxLength={11} onChange={e => changeExpense(expense.key, { amount: e.target.value })} required /></label>
            <button type="button" className="icon-button" aria-label={`Remover gasto ${index + 1}`} onClick={() => setExtras(current => current.filter(item => item.key !== expense.key))}><X size={17} /></button>
          </div>
        ))}
        <button className="cal-button" type="button" disabled={extras.length >= 30} onClick={() => setExtras(current => [...current, { key: crypto.randomUUID(), label: "", amount: "" }])}><Plus size={16} /> Adicionar outro gasto</button>
        <dl className="cal-totals">
          <div><dt>Total de despesas</dt><dd>{money(result.expenses)}</dd></div>
          <div><dt>Lucro líquido</dt><dd>{money(result.profit)}</dd></div>
        </dl>
        <details className="cal-color-options" open={forecastOpen} onToggle={e => setForecastOpen(e.currentTarget.open)}>
          <summary>Previsão da cobertura <ChevronDown size={15} aria-hidden="true" /></summary>
          <div className="cal-forecast-fields">
            <p className="cal-help">Registre a estimativa para comparar no fechamento. Informe zero quando não houver valor. Para remover a previsão, limpe os três campos e salve.</p>
            <div className="cal-form-grid">
              {(Object.keys(forecastFields) as (keyof typeof forecastFields)[]).map(key => (
                <label key={key}>{forecastFields[key]} · previsão (R$)<input inputMode="decimal" maxLength={11}
                  value={forecastInputs[key]} placeholder="0,00"
                  onChange={e => setForecastInputs(current => ({ ...current, [key]: e.target.value }))} /></label>
              ))}
            </div>
            {comparison && <p className="cal-help">Lucro previsto <strong>{money(comparison.planned.profit)}</strong></p>}
          </div>
        </details>
        </section>
        <section className="cal-tab-content" hidden={tab !== 2} aria-label={tabs[2]}>
          <Checklist tasks={tasks} onChange={setTasks} />
        </section>
        <section className="cal-tab-content" hidden={tab !== 3} aria-label={tabs[3]}>
          <details className="cal-color-options">
            <summary>Comparador · agrupar rodadas e edições</summary>
            <p>Use o mesmo campeonato e edição para reunir dias ou rodadas. Troque a edição para comparar anos.</p>
            <label>Campeonato ou série<input value={seriesName} maxLength={100} onChange={e => setSeriesName(e.target.value)} /></label>
            <label>Edição ou temporada<input value={edition} maxLength={80} onChange={e => setEdition(e.target.value)} /></label>
          </details>
          <p className="cal-help">Vendas após a publicação são acumuladas. Preencha apenas intervalos completos. Deixe em branco o que não souber.</p>
          <PerformanceFields values={stats} onChange={(key, value) => setStats(current => ({ ...current, [key]: value }))} gross={gross} result={result} />
        </section>
        <section className="cal-tab-content" hidden={tab !== 4} aria-label={tabs[4]}>
          <LinksAndReminders links={links} reminders={reminders} setLinks={setLinks} setReminders={setReminders} />
        </section>
        {event && !duplicate && <section className="cal-tab-content" hidden={tab !== tabs.length} aria-label="Fechamento da cobertura">
          <h3>Fechamento da cobertura</h3>
          <p className="cal-help">{event.title}</p>
          {event.linkedFinance === null && <p className="form-error" role="alert">Os lançamentos vinculados estão indisponíveis. Os valores abaixo incluem apenas os dados do evento.</p>}
          {comparison ? <>
            <table className="cal-coverage-table" aria-label="Comparação entre previsão e realizado">
              <thead><tr><th scope="col">Indicador</th><th scope="col">Previsto</th><th scope="col">Realizado</th></tr></thead>
              <tbody>{closureOrder.map(key => (
                <tr key={key} className={key === "profit" ? "cal-close-profit" : undefined}>
                  <th scope="row">{closureRows[key]}</th><td>{money(comparison.planned[key])}</td><td>{money(result[key])}</td>
                </tr>
              ))}</tbody>
            </table>
            {event.linkedFinance !== null && <div className="cal-help">
              <p><strong>Diferença no lucro</strong> {result.profit === comparison.planned.profit ? "Em linha com a previsão" :
                `${money(Math.abs(result.profit - comparison.planned.profit))} ${result.profit > comparison.planned.profit ? "acima" : "abaixo"} da previsão`}</p>
              {comparison.largestImpact.map(impact => <p key={impact.label}>{impact.label} em {money(impact.amount)}.</p>)}
            </div>}
          </> : <>
            <dl className="cal-totals cal-close-totals">
              {closureOrder.map(key => <div key={key} className={key === "profit" ? "cal-close-profit" : undefined}>
                <dt>{closureRows[key]}</dt><dd>{money(result[key])}</dd>
              </div>)}
            </dl>
            <p className="cal-help">{hasForecastInput ? "Complete os três valores da previsão para comparar." :
              "Adicione uma previsão para comparar com os valores registrados."}</p>
          </>}
          {event.linkedFinance && <p className="cal-help">
            Inclui os lançamentos vinculados registrados no Financeiro. Os valores mostram o resultado do evento, independentemente da data de pagamento.
          </p>}
          <div className="cal-form-actions cal-close-actions">
            <button type="button" className="cal-button" onClick={() => { setForecastOpen(true); setTab(1); }}>
              {forecast ? "Editar previsão" : "Preencher previsão"}
            </button>
            <button type="button" className="cal-button" onClick={() => setTab(1)}>Editar vendas e despesas</button>
            <button type="button" className="cal-button" onClick={() => setTab(3)}>Editar comissões</button>
          </div>
        </section>}
      </fieldset>
      {error && <p role="alert" className="form-error cal-form-message">{error}</p>}
      {confirmDelete && <div className="cal-form-message" role="alert">Excluir este evento e seus valores financeiros?
        <div className="cal-form-actions">
          <button className="cal-button" type="button" onClick={() => setConfirmDelete(false)} disabled={pending}>Cancelar exclusão</button>
          <button className="cal-button cal-danger" type="button" onClick={remove} disabled={pending}>Confirmar exclusão</button>
        </div>
      </div>}
      <div className="cal-form-footer">
        {event && !duplicate && !confirmDelete && <button type="button" className="cal-button cal-danger" disabled={pending} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Excluir</button>}
        {event && !duplicate && !confirmDelete && <button type="button" className="cal-button" disabled={pending} onClick={() => onDuplicate(event)}><Copy size={16} /> Duplicar</button>}
        <button className="primary-button cal-save" type="submit" disabled={pending || confirmDelete}>{pending ? "Processando…" : "Salvar evento"}</button>
      </div>
    </form>
  );
}
