"use client";

import Link from "next/link";
import { Calculator, CalendarPlus, Copy, History, Plus, Save, Trash2 } from "lucide-react";
import { useRef, useState, useTransition, type ReactNode } from "react";
import { prettyDate } from "@/modules/calendar/dates";
import { money } from "@/modules/calendar/model";
import { deleteSimulation, saveCalculatorPreferences, saveSimulation, sendSimulationForecast } from "./actions";
import { calculateCoverage, hourFields, moneyFields, newSimulation, scenarioFields, type CalendarOption, type Preferences, type SavedSimulation, type Simulation } from "./model";

const compactNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
const eventDate = (date: string) => prettyDate(date, { day: "2-digit", month: "2-digit", year: "numeric" });
const displayName = (data: Simulation) => data.title || data.sport || "Simulação sem título";
const price = (value: number | null) => value === null ? "—" : money(value);

function Group({ title, children }: { title: string; children: ReactNode }) {
  return <fieldset className="ec-card"><legend>{title}</legend><div className="ec-grid">{children}</div></fieldset>;
}

function Numeric({ label, value, onChange, unit, step = .01, max }: {
  label: string; value: number | null; onChange: (value: number | null) => void; unit: string; step?: number; max: number;
}) {
  return <label className="ec-field">
    {label}
    <span className="ec-input-wrap">
      <input type="number" inputMode={step === 1 ? "numeric" : "decimal"} min={0} max={max} step={step}
        defaultValue={value === null || value === 0 ? "" : value} placeholder="0"
        onChange={event => {
          const number = event.currentTarget.valueAsNumber;
          const precision = Math.round(1 / step);
          onChange(Number.isFinite(number) ? Math.round(Math.min(max, Math.max(0, number)) * precision) / precision : null);
        }} />
      <span aria-hidden="true">{unit}</span>
    </span>
  </label>;
}

export function EventCalculator({ simulations, preferences, events, persistenceReady, calendarReady }: {
  simulations: SavedSimulation[]; preferences?: Preferences; events: CalendarOption[];
  persistenceReady: boolean; calendarReady: boolean;
}) {
  const [defaults, setDefaults] = useState(preferences);
  const [draft, setDraft] = useState(() => newSimulation(preferences));
  const [editing, setEditing] = useState<SavedSimulation>();
  const [version, setVersion] = useState(0);
  const [target, setTarget] = useState("");
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [pending, startTransition] = useTransition();
  const top = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const result = calculateCoverage(draft);
  const dirty = editing && JSON.stringify(draft) !== JSON.stringify(editing.data);
  const linkedEvent = events.find(event => event.id === editing?.event_id);
  const selectedEvent = events.find(event => event.id === target);

  function patch<Key extends keyof Simulation>(key: Key, value: Simulation[Key]) {
    setDraft(current => ({ ...current, [key]: value }));
  }

  function open(item?: SavedSimulation, duplicate = false) {
    setDraft(item ? item.data : newSimulation(defaults));
    setEditing(duplicate ? undefined : item);
    setTarget(duplicate ? "" : item?.event_id ?? "");
    setVersion(current => current + 1);
    setNotice(duplicate ? { text: "Cópia pronta para editar e salvar." } : undefined);
    top.current?.focus();
  }

  function perform(operation: () => Promise<void>) {
    setNotice(undefined);
    startTransition(async () => {
      try { await operation(); }
      catch { setNotice({ text: "A conexão falhou. Tente novamente.", error: true }); }
    });
  }

  function save() {
    if (!form.current?.reportValidity()) return;
    perform(async () => {
      const response = await saveSimulation(draft, editing?.id, editing?.updated_at);
      if (response.error) return setNotice({ text: response.error, error: true });
      if (response.simulation) {
        setEditing(response.simulation);
        setDraft(response.simulation.data);
        setNotice({ text: "Simulação salva no histórico." });
      }
    });
  }

  function send(create: boolean) {
    if (!editing || dirty || (!create && !selectedEvent)) return;
    if (!create && !window.confirm("Enviar esta projeção e substituir a previsão financeira atual desse evento?")) return;
    perform(async () => {
      const response = await sendSimulationForecast(editing.id, create ? null : target);
      if (response.error) return setNotice({ text: response.error, error: true });
      if (response.eventId) {
        setEditing({ ...editing, event_id: response.eventId });
        setTarget(response.eventId);
        setNotice({ text: create ? "Evento criado com a previsão financeira." : "Previsão atualizada no evento." });
      }
    });
  }

  function numeric(key: keyof Simulation & (keyof typeof moneyFields | keyof typeof hourFields | keyof typeof scenarioFields |
    "distance" | "consumption" | "fuelPrice" | "photos" | "commission" | "goal"), label: string, unit: string, max: number, step = .01) {
    return <Numeric key={key} label={label} unit={unit} max={max} step={step}
      value={unit === "R$" && key !== "fuelPrice" ? (draft[key] === null ? null : draft[key] / 100) : draft[key]}
      onChange={value => {
        const parsed = value === null ? (key === "goal" ? null : 0) :
          unit === "R$" && key !== "fuelPrice" ? Math.round(value * 100) : value;
        patch(key, parsed);
      }} />;
  }

  return <section className="ec-page">
    <header className="ec-header">
      <div><Link href="/painel" className="back-link">Painel</Link>
        <h1 ref={top} tabIndex={-1}>Calculadora de Eventos</h1>
        <p>Estime o custo, o lucro e quantas fotos precisa vender antes de confirmar a cobertura.</p>
      </div>
      <div className="ec-actions">
        <a className="ec-button ec-mobile-results" href="#resultado-simulacao">Ver resultados</a>
        <a className="ec-button" href="#historico-simulacoes"><History size={16} /> Histórico</a>
        <button className="ec-button" type="button" disabled={pending} onClick={() => open()}><Plus size={16} /> Nova simulação</button>
      </div>
    </header>
    {!persistenceReady && <p className="form-error" role="alert">O histórico e as preferências estão indisponíveis. Os cálculos continuam disponíveis nesta sessão.</p>}
    <div className="ec-layout">
      <form key={version} ref={form} className="ec-form" onSubmit={event => { event.preventDefault(); save(); }}>
        <fieldset className="ec-form-body" disabled={pending}>
          <Group title="Informações do evento">
            <label className="ec-field ec-wide">Nome do evento (opcional)<input value={draft.title} maxLength={160} onChange={e => patch("title", e.target.value)} /></label>
            <label className="ec-field">Modalidade esportiva<input required value={draft.sport} maxLength={120} onChange={e => patch("sport", e.target.value)} /></label>
            <label className="ec-field">Cidade<input required value={draft.city} maxLength={120} onChange={e => patch("city", e.target.value)} /></label>
            <label className="ec-field">Data do evento<input required type="date" min="1900-01-01" max="9998-12-31" value={draft.date} onChange={e => patch("date", e.target.value)} /></label>
          </Group>
          <Group title="Deslocamento">
            {numeric("distance", "Distância de ida e volta", "km", 100_000)}
            {numeric("consumption", "Consumo médio do veículo", "km/l", 200)}
            {numeric("fuelPrice", "Preço do combustível por litro", "R$", 100, .001)}
            {numeric("tolls", moneyFields.tolls, "R$", 1_000_000)}
            {numeric("parking", moneyFields.parking, "R$", 1_000_000)}
            <p className="ec-fuel">Combustível estimado <strong>{result.missingConsumption ? "Informe o consumo" : money(result.fuel)}</strong></p>
          </Group>
          <Group title="Outras despesas">
            {(["food", "lodging", "credential", "photographers"] as const).map(key => numeric(key, moneyFields[key], "R$", 1_000_000))}
            <div className="ec-wide ec-custom">
              {draft.expenses.map((expense, index) => (
                <div className="ec-expense" key={index}>
                  <label className="ec-field">Despesa {index + 1}<input required value={expense.name} placeholder="Ex.: seguro" maxLength={120}
                    onChange={e => patch("expenses", draft.expenses.map((item, i) => i === index ? { ...item, name: e.target.value } : item))} /></label>
                  <Numeric key={`${index}-${draft.expenses.length}`} label="Valor da despesa" value={expense.amount / 100} unit="R$" max={1_000_000}
                    onChange={value => patch("expenses", draft.expenses.map((item, i) => i === index ? { ...item, amount: Math.round((value ?? 0) * 100) } : item))} />
                  <button className="ec-button" type="button" aria-label={`Remover despesa ${index + 1}`}
                    onClick={() => patch("expenses", draft.expenses.filter((_, i) => i !== index))}><Trash2 size={16} /></button>
                </div>
              ))}
              <button className="ec-button" type="button" disabled={draft.expenses.length >= 30}
                onClick={() => patch("expenses", [...draft.expenses, { name: "", amount: 0 }])}><Plus size={16} /> Adicionar despesa</button>
            </div>
          </Group>
          <Group title="Previsão de faturamento">
            {numeric("photos", "Fotos que espera vender", "fotos", 1_000_000, 1)}
            {numeric("photoPrice", moneyFields.photoPrice, "R$", 1_000_000)}
            {numeric("commission", "Comissão da plataforma", "%", 100)}
            {numeric("contract", moneyFields.contract, "R$", 1_000_000)}
            {numeric("extraIncome", moneyFields.extraIncome, "R$", 1_000_000)}
            {numeric("goal", "Meta de lucro (opcional)", "R$", 1_000_000)}
            <p className="ec-wide ec-muted">A comissão incide sobre as vendas de fotos.</p>
          </Group>
          <Group title="Tempo de trabalho">
            {(Object.keys(hourFields) as (keyof typeof hourFields)[]).map(key => numeric(key, hourFields[key], "h", 10_000))}
          </Group>
          <details className="ec-details">
            <summary>Ajustar percentuais dos cenários</summary>
            <div className="ec-grid">
              {(Object.keys(scenarioFields) as (keyof typeof scenarioFields)[]).map(key => numeric(key, scenarioFields[key], "%", 1_000))}
            </div>
          </details>
          <div className="ec-actions">
            <button type="submit" className="primary-button" disabled={!persistenceReady || pending}><Save size={16} /> Salvar simulação</button>
            <button type="button" className="ec-button" disabled={!persistenceReady} onClick={() => perform(async () => {
              const values = { consumption: draft.consumption, photoPrice: draft.photoPrice, commission: draft.commission };
              const response = await saveCalculatorPreferences(values);
              if (response.error) return setNotice({ text: response.error, error: true });
              setDefaults(values);
              setNotice({ text: "Consumo médio, preço da foto e comissão salvos como padrão." });
            })}>Salvar valores padrão</button>
          </div>
        </fieldset>
      </form>
      <aside id="resultado-simulacao" className="ec-results" aria-label="Resultado e integração">
        <section className="ec-card ec-summary">
          <h2><Calculator size={18} /> Resultado da previsão</h2>
          <p className="ec-muted">{compactNumber.format(draft.photos)} fotos na previsão base</p>
          <div className="ec-total">
            <span>Lucro estimado</span>
            <strong className={result.profit < 0 ? "ec-negative" : undefined}>{result.missingConsumption ? "—" : money(result.profit)}</strong>
            <small>Antes de impostos e custos fixos</small>
          </div>
          <dl>
            <div><dt>Faturamento bruto</dt><dd>{money(result.gross)}</dd></div>
            <div><dt>Comissão</dt><dd>{money(result.commission)}</dd></div>
            <div><dt>Receita após comissão</dt><dd>{money(result.received)}</dd></div>
            <div><dt>Total de despesas</dt><dd>{result.missingConsumption ? "—" : money(result.expenses)}</dd></div>
            <div><dt>Margem sobre faturamento bruto</dt><dd>{result.margin === null || result.missingConsumption ? "—" : `${compactNumber.format(result.margin)}%`}</dd></div>
            <div><dt>Total de horas</dt><dd>{compactNumber.format(result.hours)} h</dd></div>
            <div><dt>Ganho líquido por hora</dt><dd>{result.missingConsumption ? "—" : price(result.perHour)}</dd></div>
            <div><dt>Fotos para cobrir despesas</dt><dd>{result.breakEven === null ? "—" : compactNumber.format(result.breakEven)}</dd></div>
            {draft.goal !== null && <div><dt>Fotos para lucrar {money(draft.goal)}</dt><dd>{result.goalPhotos === null ? "—" : compactNumber.format(result.goalPhotos)}</dd></div>}
          </dl>
          {result.missingConsumption ? <p className="ec-muted">Informe o consumo do veículo para incluir combustível no cálculo.</p> :
            (result.breakEven === null || (draft.goal !== null && result.goalPhotos === null)) &&
            <p className="ec-muted">Para atingir o valor restante, informe um preço por foto e uma comissão abaixo de 100%.</p>}
        </section>
        <section className="ec-card ec-summary">
          <h2>Cenários de vendas</h2>
          <div className="ec-scenarios">
            {result.scenarios.map(item => <div key={item.key} className="ec-scenario">
              <h3>{scenarioFields[item.key]} <small>{compactNumber.format(draft[item.key])}% · {compactNumber.format(item.photos)} fotos</small></h3>
              <dl>
                <div><dt>Faturamento</dt><dd>{money(item.gross)}</dd></div>
                <div><dt>Lucro</dt><dd>{result.missingConsumption ? "—" : money(item.profit)}</dd></div>
                <div><dt>Lucro por hora</dt><dd>{result.missingConsumption ? "—" : price(item.perHour)}</dd></div>
              </dl>
            </div>)}
          </div>
        </section>
        <section className="ec-card ec-summary">
          <h2><CalendarPlus size={18} /> Calendário</h2>
          {linkedEvent && <Link href={`/ferramentas/calendario?data=${linkedEvent.event_date}&evento=${linkedEvent.id}`}>{linkedEvent.title} · {eventDate(linkedEvent.event_date)}</Link>}
          <p className="ec-muted">{!calendarReady ? "Não foi possível carregar o Calendário." : !editing || dirty ?
            "Salve a simulação para enviar a projeção ao Calendário." : "Envie o resultado da previsão para a aba Financeiro do evento."}</p>
          {calendarReady && editing && !dirty && <div className="ec-integration">
            <label className="ec-field">Evento existente <select value={target} onChange={e => setTarget(e.target.value)}>
              <option value="">Selecione um evento</option>
              {events.map(event => <option key={event.id} value={event.id}>{eventDate(event.event_date)} · {event.title}</option>)}
            </select></label>
            <div className="ec-actions">
              <button className="ec-button" type="button" disabled={!selectedEvent || pending || result.missingConsumption}
                onClick={() => send(false)}>Enviar previsão</button>
              {!editing.event_id && <button className="ec-button" type="button" disabled={pending || result.missingConsumption}
                onClick={() => send(true)}>Criar evento</button>}
            </div>
          </div>}
        </section>
      </aside>
    </div>
    {notice && <p className={notice.error ? "ec-notice form-error" : "ec-notice"} role={notice.error ? "alert" : "status"}>{notice.text}</p>}
    <section id="historico-simulacoes" className="ec-card ec-history">
      <h2>Histórico de simulações</h2>
      {simulations.length === 0 && <p className="ec-muted">As simulações salvas aparecem aqui.</p>}
      {simulations.map(item => <article key={item.id} className="ec-history-row">
        <button className="ec-history-open" type="button" disabled={pending} onClick={() => open(item)}>
          <strong>{displayName(item.data)}</strong><small>{item.data.city} · {eventDate(item.data.date)}</small>
        </button>
        <div className="ec-actions">
          <button className="ec-button" type="button" disabled={pending} onClick={() => open(item, true)}><Copy size={15} /> Duplicar</button>
          <button className="ec-button" type="button" disabled={pending} onClick={() => {
            if (!window.confirm(`Excluir a simulação “${displayName(item.data)}”?`)) return;
            perform(async () => {
              const response = await deleteSimulation(item.id);
              if (response.error) return setNotice({ text: response.error, error: true });
              if (editing?.id === item.id) open();
              setNotice({ text: "Simulação excluída." });
            });
          }}><Trash2 size={15} /> Excluir</button>
        </div>
      </article>)}
    </section>
  </section>;
}
