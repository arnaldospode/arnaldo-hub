"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2, X } from "lucide-react";
import { EventColorField } from "./event-color-field";
import { deleteEvent, saveEvent } from "./actions";
import { money, parseMoney, statuses, type CalendarEvent } from "./model";

type DraftExpense = { key: string; label: string; amount: string };
const financeFields = [
  ["earnings", "Valor ganho"], ["fuel", "Combustível"], ["food", "Alimentação"], ["lodging", "Hospedagem"],
] as const;
const textFields = [
  ["sport", "Modalidade esportiva", 120], ["city", "Cidade", 120],
  ["venue", "Local", 160], ["platform", "Plataforma de venda", 120],
] as const;

const formatInput = (value = 0) => value ? (value / 100).toFixed(2).replace(".", ",") : "";

export function EventForm({ event, date, onClose, onSaved }: {
  event?: CalendarEvent;
  date: string;
  onClose: () => void;
  onSaved: (message: string, destination?: string) => void;
}) {
  const [amounts, setAmounts] = useState(() => Object.fromEntries(financeFields.map(([field]) => [field, formatInput(event?.[field])])));
  const [extras, setExtras] = useState<DraftExpense[]>(() => event?.extras.map((expense, index) => ({
    key: String(index), label: expense.label, amount: formatInput(expense.amount) || "0",
  })) ?? []);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pending, startTransition] = useTransition();

  const expenses = (parseMoney(amounts.fuel) ?? 0) + (parseMoney(amounts.food) ?? 0) +
    (parseMoney(amounts.lodging) ?? 0) + extras.reduce((sum, expense) => sum + (parseMoney(expense.amount) ?? 0), 0);

  function submit(form: FormData) {
    setError("");
    startTransition(async () => {
      try {
        const result = await saveEvent(form);
        if (!result.ok) return setError(result.error);
        const chosen = String(form.get("event_date"));
        onSaved(event ? "Evento atualizado." : "Evento cadastrado.", chosen);
      } catch {
        setError("Não foi possível salvar o evento. Verifique a conexão e tente novamente.");
      }
    });
  }

  function remove() {
    if (!event) return;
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
    <form onSubmit={event => { event.preventDefault(); submit(new FormData(event.currentTarget)); }} className="cal-form">
      <div className="cal-form-header">
        <h2 id="calendar-dialog-title">{event ? "Editar evento" : "Novo evento"}</h2>
        <button className="icon-button" type="button" aria-label="Fechar" onClick={onClose} disabled={pending}><X size={18} /></button>
      </div>
      <fieldset disabled={pending} className="cal-form-body">
        {event && <input type="hidden" name="id" value={event.id} />}
        <label>Nome do evento<input name="title" defaultValue={event?.title} maxLength={160} required /></label>
        <div className="cal-form-grid">
          <label>Data<input name="event_date" type="date" min="1900-01-01" max="9998-12-31" defaultValue={date} required /></label>
          <label>Horário<input name="event_time" type="time" defaultValue={event?.event_time?.slice(0, 5)} /></label>
          {textFields.map(([field, label, limit]) => <label key={field}>{label}<input name={field} defaultValue={event?.[field]} maxLength={limit} /></label>)}
        </div>
        <label>Status<select name="status" defaultValue={event?.status ?? "planejado"}>
          {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        <EventColorField initial={event?.color} />
        <label>Observações<textarea name="notes" defaultValue={event?.notes} maxLength={3000} rows={3} /></label>
        <h3>Ganhos e gastos</h3>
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
          <div><dt>Total de despesas</dt><dd>{money(expenses)}</dd></div>
          <div><dt>Lucro líquido</dt><dd>{money((parseMoney(amounts.earnings) ?? 0) - expenses)}</dd></div>
        </dl>
      </fieldset>
      {error && <p role="alert" className="form-error cal-form-message">{error}</p>}
      {confirmDelete && <div className="cal-form-message" role="alert">Excluir este evento e seus valores financeiros?
        <div className="cal-form-actions">
          <button className="cal-button" type="button" onClick={() => setConfirmDelete(false)} disabled={pending}>Cancelar exclusão</button>
          <button className="cal-button cal-danger" type="button" onClick={remove} disabled={pending}>Confirmar exclusão</button>
        </div>
      </div>}
      <div className="cal-form-footer">
        {event && !confirmDelete && <button type="button" className="cal-button cal-danger" disabled={pending} onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Excluir</button>}
        <button className="primary-button cal-save" type="submit" disabled={pending || confirmDelete}>{pending ? "Processando…" : "Salvar evento"}</button>
      </div>
    </form>
  );
}
