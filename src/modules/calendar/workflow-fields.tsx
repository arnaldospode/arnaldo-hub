"use client";

import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { linkKinds, performanceFields, reminderKinds, safeLink, type EventLink, type Reminder, type Task } from "./workflow";
import { money, type eventResult } from "./model";

export function Checklist({ tasks, onChange }: { tasks: Task[]; onChange: (tasks: Task[]) => void }) {
  const count = tasks.filter(task => task.done).length;
  const change = (index: number, task: Task) => onChange(tasks.map((old, i) => index === i ? task : old));
  function move(index: number, delta: number) {
    const next = [...tasks];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    onChange(next);
  }
  return <>
    <div className="cal-progress">
      <span>{count} de {tasks.length} concluídas</span>
      <strong>{tasks.length ? Math.round(count / tasks.length * 100) : 0}%</strong>
      <progress aria-label="Progresso do checklist" value={count} max={tasks.length || 1} />
    </div>
    {tasks.map((task, index) => (
      <div className="cal-task" key={index}>
        <input type="checkbox" aria-label={`Concluir tarefa ${index + 1}`} checked={task.done} onChange={event => change(index, { ...task, done: event.target.checked })} />
        <input aria-label={`Tarefa ${index + 1}`} value={task.title} maxLength={160} onChange={event => change(index, { ...task, title: event.target.value })} />
        <div className="cal-item-actions">
          <button type="button" className="icon-button" aria-label={`Subir tarefa ${index + 1}`} disabled={!index} onClick={() => move(index, -1)}><ArrowUp size={15} /></button>
          <button type="button" className="icon-button" aria-label={`Descer tarefa ${index + 1}`} disabled={index === tasks.length - 1} onClick={() => move(index, 1)}><ArrowDown size={15} /></button>
          <button type="button" className="icon-button" aria-label={`Excluir tarefa ${index + 1}`} onClick={() => onChange(tasks.filter((_, i) => i !== index))}><X size={15} /></button>
        </div>
      </div>
    ))}
    <button type="button" className="cal-button" disabled={tasks.length >= 50} onClick={() => onChange([...tasks, { title: "", done: false }])}><Plus size={16} /> Adicionar tarefa</button>
  </>;
}

export function LinksAndReminders({ links, reminders, setLinks, setReminders }: {
  links: EventLink[]; reminders: Reminder[];
  setLinks: (links: EventLink[]) => void; setReminders: (reminders: Reminder[]) => void;
}) {
  return <>
    <h3>Links do evento</h3>
    {links.map((link, index) => {
      const change = (patch: Partial<EventLink>) => setLinks(links.map((old, i) => i === index ? { ...old, ...patch } : old));
      const href = safeLink(link.url);
      return <div className="cal-edit-card" key={index}>
        <div className="cal-form-grid">
          <label>Tipo de link<select aria-label="Tipo de link" value={link.kind} onChange={event => change({ kind: event.target.value as EventLink["kind"] })}>
            {Object.entries(linkKinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Nome do link<input value={link.title} maxLength={160} onChange={event => change({ title: event.target.value })} /></label>
        </div>
        <label>Endereço do link<input type="url" placeholder="https://" value={link.url} maxLength={1500} onChange={event => change({ url: event.target.value })} /></label>
        <div className="cal-item-actions">
          {href && <a className="cal-button" href={href} target="_blank" rel="noopener noreferrer">Abrir link</a>}
          <button type="button" className="cal-button" onClick={() => setLinks(links.filter((_, i) => i !== index))}>Excluir link</button>
        </div>
      </div>;
    })}
    <button type="button" className="cal-button" disabled={links.length >= 20} onClick={() => setLinks([...links, { kind: "galeria", title: "", url: "" }])}><Plus size={16} /> Adicionar link</button>

    <h3>Lembretes e prazos</h3>
    <p className="cal-help">Horários de Brasília. Para eventos sem horário, a antecedência é calculada a partir das 9h.</p>
    {reminders.map((reminder, index) => {
      const change = (patch: Partial<Reminder>) => setReminders(reminders.map((old, i) => i === index ? { ...old, ...patch } : old));
      return <div className="cal-edit-card" key={index}>
        <div className="cal-form-grid">
          <label>Tipo de lembrete<select aria-label="Tipo de lembrete" value={reminder.kind} onChange={event => change({ kind: event.target.value as Reminder["kind"] })}>
            {Object.entries(reminderKinds).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Nome do lembrete<input value={reminder.title} maxLength={160} placeholder={reminderKinds[reminder.kind]} onChange={event => change({ title: event.target.value })} /></label>
        </div>
        {reminder.kind === "evento"
          ? <label>Horas de antecedência<input type="number" min={0} max={8760} step={1} value={Number.isNaN(reminder.hours) ? "" : reminder.hours} onChange={event => change({ hours: event.target.valueAsNumber })} /></label>
          : <label>Data e horário do lembrete<input type="datetime-local" value={reminder.when} onChange={event => change({ when: event.target.value })} /></label>}
        <div className="cal-item-actions">
          <label className="cal-inline-check"><input type="checkbox" checked={reminder.done} onChange={event => change({ done: event.target.checked })} /> Concluído</label>
          <button type="button" className="cal-button" onClick={() => setReminders(reminders.filter((_, i) => i !== index))}>Excluir lembrete</button>
        </div>
      </div>;
    })}
    <button type="button" className="cal-button" disabled={reminders.length >= 20} onClick={() => setReminders([...reminders, { kind: "evento", title: "", when: "", hours: 24, done: false }])}><Plus size={16} /> Adicionar lembrete</button>
  </>;
}

export function PerformanceFields({ values, onChange, gross, result }: {
  values: Partial<Record<keyof typeof performanceFields, string>>;
  onChange: (key: keyof typeof performanceFields, value: string) => void;
  gross: number;
  result: ReturnType<typeof eventResult>;
}) {
  const metric = (value: number | null, format: (value: number) => string) => value === null ? "—" : format(value);
  return <>
    <div className="cal-form-grid">
      {Object.entries(performanceFields).map(([id, label]) => {
        const key = id as keyof typeof performanceFields;
        return <label key={key}>{label}<input inputMode={["coverage", "editing", "travel", "commission"].includes(key) ? "decimal" : "numeric"}
          value={values[key] ?? ""} maxLength={11} onChange={event => onChange(key, event.target.value)} /></label>;
      })}
    </div>
    <dl className="cal-totals">
      <div><dt>Faturamento bruto</dt><dd>{money(gross)}</dd></div>
      <div><dt>Receita líquida recebida</dt><dd>{money(result.received)}</dd></div>
      <div><dt>Total de despesas</dt><dd>{money(result.expenses)}</dd></div>
      <div><dt>Lucro líquido</dt><dd>{money(result.profit)}</dd></div>
      <div><dt>Total de horas trabalhadas</dt><dd>{result.hours.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} h</dd></div>
      <div><dt>Lucro por hora trabalhada</dt><dd>{metric(result.profitPerHour, money)}</dd></div>
      <div><dt>Ticket médio por pedido</dt><dd>{metric(result.ticket, money)}</dd></div>
      <div><dt>Fotos vendidas em relação às publicadas</dt><dd>{metric(result.salesRatio, value => value.toLocaleString("pt-BR", { style: "percent", maximumFractionDigits: 2 }))}</dd></div>
    </dl>
  </>;
}
