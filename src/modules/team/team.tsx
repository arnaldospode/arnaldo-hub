"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { Archive, ArchiveRestore, CalendarDays, Check, ChevronLeft, ChevronRight, Clock, Copy, MapPin, MessageCircle, Pencil, Plus, Trash2, TriangleAlert, UserPlus, Wallet, X } from "lucide-react";
import { dateKey, prettyDate, shiftDays } from "@/modules/calendar/dates";
import { money, parseMoney } from "@/modules/calendar/model";
import { deleteMember, postExpense, removeAssignment, saveAssignment, saveMember, setConfirmation, setMemberActive } from "./actions";
import { address, confirmations, groupMessage, initials, personalMessage, prettyPhone, roles, sameDay, teamPath, time, whatsapp, type Assignment, type Confirmation, type Member, type TeamEvent } from "./model";

type Run = (action: () => Promise<{ error?: string }>, message: string, close?: boolean) => void;
type Window = { kind: "member"; member?: Member } | { kind: "assignment"; event: TeamEvent; item?: Assignment } | null;
const inputMoney = (cents: number) => cents ? (cents / 100).toFixed(2).replace(".", ",") : "";

function Avatar({ name }: { name: string }) {
  return <span className="tm-avatar" aria-hidden="true">{initials(name)}</span>;
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="tm-dialog" aria-labelledby="tm-dialog-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="tm-dialog-header"><h2 id="tm-dialog-title">{title}</h2><button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}><X size={18} /></button></div>
    {children}
  </dialog>;
}

function MemberForm({ member, busy, error, run, fail }: { member?: Member; busy: boolean; error: string; run: Run; fail: (message: string) => void }) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const value = (name: string) => String(form.get(name) ?? "").trim();
    const rate = parseMoney(value("rate") || "0");
    if (rate === null) return fail("Informe o valor como 150 ou 150,00.");
    run(() => saveMember({ name: value("name"), role: value("role"), phone: value("phone"), rate, notes: value("notes") }, member?.id), member ? "Dados atualizados." : "Pessoa cadastrada.", true);
  }
  return <form className="tm-form" onSubmit={submit}>
    <label className="tm-wide">Nome<input name="name" defaultValue={member?.name} maxLength={120} required autoComplete="off" /></label>
    <label>Função<input name="role" defaultValue={member?.role} maxLength={80} list="tm-roles" /></label>
    <label>WhatsApp com DDD<input name="phone" type="tel" inputMode="tel" defaultValue={member && prettyPhone(member.phone)} maxLength={25} placeholder="(55) 99999-9999" autoComplete="off" /></label>
    <label>Valor por evento (R$)<input name="rate" inputMode="decimal" defaultValue={member && inputMoney(member.rate)} maxLength={12} placeholder="0,00" /></label>
    <label className="tm-wide">Observações<textarea name="notes" defaultValue={member?.notes} maxLength={1000} rows={2} /></label>
    {error && <p className="form-error tm-wide" role="alert">{error}</p>}
    <button className="primary-button tm-wide" disabled={busy}>{busy ? "Salvando…" : member ? "Salvar" : "Cadastrar"}</button>
  </form>;
}

function AssignmentForm({ event, item, members, events, assignments, busy, error, run, fail }: {
  event: TeamEvent; item?: Assignment; members: Member[]; events: TeamEvent[]; assignments: Assignment[]; busy: boolean; error: string; run: Run; fail: (message: string) => void;
}) {
  const free = members.filter(member => member.active && !assignments.some(other => other.event_id === event.id && other.member_id === member.id));
  const [person, setPerson] = useState(item?.member_id ?? "");
  const [role, setRole] = useState(item?.role ?? "");
  const [fee, setFee] = useState(item ? inputMoney(item.fee) : "");
  const clashes = person ? sameDay(person, event, events, assignments) : [];
  const name = members.find(member => member.id === person)?.name;

  function choose(id: string) {
    const member = members.find(other => other.id === id);
    setPerson(id);
    setRole(member?.role ?? "");
    setFee(inputMoney(member?.rate ?? 0));
  }
  function submit(submitted: FormEvent<HTMLFormElement>) {
    submitted.preventDefault();
    const form = new FormData(submitted.currentTarget);
    const value = (field: string) => String(form.get(field) ?? "").trim();
    const cents = parseMoney(fee.trim() || "0");
    if (cents === null) return fail("Informe o valor como 150 ou 150,00.");
    run(() => saveAssignment({ event_id: event.id, member_id: person, role: role.trim(), arrival: value("arrival") || null, place: value("place"), fee: cents, notes: value("notes") }, item?.id),
      item ? "Escala atualizada." : `${name} está na escala.`, true);
  }
  if (!item && !free.length) return <p className="tm-form">Todas as pessoas ativas da equipe já estão neste evento. Cadastre mais alguém na aba Pessoas.</p>;
  return <form className="tm-form" onSubmit={submit}>
    <p className="tm-wide tm-muted">{event.title}, {prettyDate(event.event_date, { weekday: "short", day: "numeric", month: "short" })}{event.event_time && ` às ${time(event.event_time)}`}</p>
    {item ? <p className="tm-wide tm-person"><Avatar name={name ?? ""} /><strong>{name}</strong></p>
      : <label className="tm-wide">Quem vai<select value={person} onChange={change => choose(change.target.value)} required>
        <option value="" disabled>Escolha a pessoa</option>{free.map(member => <option key={member.id} value={member.id}>{member.name}{member.role && ` (${member.role})`}</option>)}
      </select></label>}
    {clashes.length > 0 && <p className="tm-warning tm-wide" role="status"><TriangleAlert size={17} aria-hidden="true" /><span>{name} já está em {clashes.map(other => other.title + (other.event_time ? ` às ${time(other.event_time)}` : "")).join(" e ")} neste dia.</span></p>}
    <label>Função<input value={role} onChange={change => setRole(change.target.value)} maxLength={80} list="tm-roles" /></label>
    <label>Horário de chegada<input name="arrival" type="time" defaultValue={time(item?.arrival ?? null)} /></label>
    <label className="tm-wide">Posição ou ponto de encontro<input name="place" defaultValue={item?.place} maxLength={160} placeholder="Linha de chegada, quadra 2…" /></label>
    <label>Pagamento (R$)<input value={fee} onChange={change => setFee(change.target.value)} inputMode="decimal" maxLength={12} placeholder="0,00" disabled={!!item?.expense_id} />{item?.expense_id && <small>Já está no Financeiro</small>}</label>
    <label className="tm-wide">Recado para a pessoa<textarea name="notes" defaultValue={item?.notes} maxLength={500} rows={2} placeholder="Vai na mensagem do WhatsApp" /></label>
    {error && <p className="form-error tm-wide" role="alert">{error}</p>}
    <button className="primary-button tm-wide" disabled={busy}>{busy ? "Salvando…" : item ? "Salvar" : "Colocar na escala"}</button>
  </form>;
}

function Shift({ event, item, onOpen, day = false }: { event: TeamEvent; item: Assignment; onOpen: () => void; day?: boolean }) {
  return <button type="button" className="tm-shift" data-state={item.confirmation} onClick={onOpen}>
    <b>{event.title}</b><small>{[day && prettyDate(event.event_date, { weekday: "short", day: "numeric" }), time(item.arrival ?? event.event_time), event.city].filter(Boolean).join(", ")}</small></button>;
}

export function Team({ members, events, assignments, days, today, next, failed }: {
  members: Member[]; events: TeamEvent[]; assignments: Assignment[]; days: string[]; today: string;
  next: { title: string; event_date: string } | null; failed: boolean;
}) {
  const [tab, setTab] = useState<"evento" | "pessoa" | "pessoas">("evento");
  const [open, setOpen] = useState<Window>(null);
  const [error, setError] = useState("");
  const [notice, setNoticeState] = useState({ text: "", count: 0 });
  const setNotice = (text: string) => setNoticeState(old => ({ text, count: old.count + 1 }));
  const [busy, start] = useTransition();
  const [removing, setRemoving] = useState<string | null>(null);
  const active = members.filter(member => member.active);
  const archived = members.filter(member => !member.active);
  const total = assignments.filter(item => item.confirmation !== "recusado").reduce((sum, item) => sum + item.fee, 0);
  const find = (id: string) => members.find(member => member.id === id);
  const week = (offset: number) => `${teamPath}?semana=${dateKey(shiftDays(new Date(days[0] + "T00:00:00Z"), offset))}`;

  const people = members.filter(member => member.active || assignments.some(item => item.member_id === member.id));
  const shifts = (id: string) => events.filter(event => event.status !== "cancelado").flatMap(event =>
    assignments.filter(item => item.event_id === event.id && item.member_id === id && item.confirmation !== "recusado").map(item => ({ event, item, onOpen: () => show({ kind: "assignment", event, item }) })));

  useEffect(() => {
    if (!notice.text) return;
    const timer = setTimeout(() => setNoticeState(old => ({ ...old, text: "" })), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const show = (value: Window) => { setError(""); setOpen(value); };
  const run: Run = (action, message, close) => start(async () => {
    setError("");
    try {
      const result = await action();
      if (result.error) return setError(result.error);
      if (close) setOpen(null);
      setRemoving(null);
      setNotice(message);
    } catch { setError("A conexão falhou. Tente novamente."); }
  });
  async function copy(event: TeamEvent) {
    try {
      await navigator.clipboard.writeText(groupMessage(event, assignments.filter(item => item.event_id === event.id), members));
      setNotice("Escala copiada. Cole no grupo da equipe.");
    } catch { setError("O navegador não deixou copiar a escala."); }
  }

  if (failed) return <div className="tm-page"><h1>Gestão de Equipe</h1><p className="form-error" role="alert">Não foi possível carregar a equipe. Atualize a página.</p></div>;

  return <div className="tm-page">
    <header className="tm-header">
      <div><h1>Gestão de Equipe</h1><p>Quem vai para cada evento, a que horas e em qual função.</p></div>
      <button type="button" className="primary-button" onClick={() => show({ kind: "member" })}><UserPlus size={18} aria-hidden="true" />Cadastrar pessoa</button>
    </header>
    <datalist id="tm-roles">{roles.map(role => <option key={role} value={role} />)}</datalist>
    <div className="tm-tabs" role="group" aria-label="Ver equipe por">
      {([["evento", "Por evento"], ["pessoa", "Por pessoa"], ["pessoas", `Pessoas (${active.length})`]] as const).map(([id, label]) =>
        <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {error && !open && <p className="form-error" role="alert">{error}</p>}

    {tab !== "pessoas" && <div className="tm-week">
      <Link className="icon-button" href={week(-7)} aria-label="Semana anterior" scroll={false}><ChevronLeft size={18} /></Link>
      <strong>{prettyDate(days[0], { day: "numeric", month: "short" })} a {prettyDate(days[6], { day: "numeric", month: "short", year: "numeric" })}</strong>
      <Link className="icon-button" href={week(7)} aria-label="Próxima semana" scroll={false}><ChevronRight size={18} /></Link>
      {!days.includes(today) && <Link className="tm-button" href={teamPath} scroll={false}>Esta semana</Link>}
      {total > 0 && <span className="tm-total">Equipe na semana: <b>{money(total)}</b></span>}
    </div>}

    {tab !== "pessoas" && events.length === 0 && <section className="tm-empty">
      <CalendarDays size={30} aria-hidden="true" /><h2>Nenhum evento nesta semana</h2>
      <p>A escala usa os eventos do Calendário.</p>
      {next && <Link className="tm-button" href={`${teamPath}?semana=${next.event_date}`} scroll={false}>Ir para {next.title}, {prettyDate(next.event_date, { day: "numeric", month: "short" })}</Link>}
      <Link className="tm-button" href="/ferramentas/calendario?novo=1">Criar evento no Calendário</Link>
    </section>}

    {tab === "evento" && events.map(event => {
      const items = assignments.filter(item => item.event_id === event.id);
      const cancelled = event.status === "cancelado";
      return <section key={event.id} className="tm-event" aria-labelledby={"tm-" + event.id}>
        <div className="tm-event-header">
          <div className="tm-date"><span>{prettyDate(event.event_date, { weekday: "short" }).replace(".", "")}</span><b>{prettyDate(event.event_date, { day: "numeric" })}</b></div>
          <div className="tm-event-title">
            <h2 id={"tm-" + event.id}><Link href={`/ferramentas/calendario?evento=${event.id}`}>{event.title}</Link>{cancelled && <span className="tm-tag" data-state="recusado">Cancelado</span>}</h2>
            <p>{event.event_time && <span><Clock size={14} aria-hidden="true" />{time(event.event_time)}</span>}{address(event) && <span><MapPin size={14} aria-hidden="true" />{address(event)}</span>}</p>
          </div>
          <div className="tm-actions">
            {items.length > 0 && !cancelled && <button type="button" className="tm-button" onClick={() => void copy(event)}><Copy size={15} aria-hidden="true" />Copiar para o grupo</button>}
            {!cancelled && <button type="button" className="tm-button tm-strong" onClick={() => members.length ? show({ kind: "assignment", event }) : show({ kind: "member" })}><Plus size={16} aria-hidden="true" />Escalar</button>}
          </div>
        </div>
        {items.length === 0 ? <p className="tm-none">Ninguém escalado ainda.</p> : <ul>{items.map(item => {
          const member = find(item.member_id);
          if (!member) return null;
          const clashes = item.confirmation === "recusado" || cancelled ? [] : sameDay(member.id, event, events, assignments);
          return <li key={item.id} data-out={item.confirmation === "recusado" || undefined}>
            <Avatar name={member.name} />
            <div className="tm-who"><strong>{member.name}</strong>
              <small>{[item.role, item.arrival && `chega às ${time(item.arrival)}`, item.place].filter(Boolean).join(", ") || "Sem função definida"}</small>
              {clashes.length > 0 && <small className="tm-clash"><TriangleAlert size={13} aria-hidden="true" />Também em {clashes.map(other => other.title).join(" e ")}</small>}</div>
            <select className="tm-confirm" data-state={item.confirmation} aria-label={`Confirmação de ${member.name}`} value={item.confirmation} disabled={busy}
              onChange={change => run(() => setConfirmation(item.id, change.target.value), "Confirmação atualizada.")}>
              {(Object.keys(confirmations) as Confirmation[]).map(key => <option key={key} value={key}>{confirmations[key]}</option>)}</select>
            <div className="tm-pay">{item.fee > 0 && <><b>{money(item.fee)}</b>{item.expense_id ? <small><Check size={13} aria-hidden="true" />No Financeiro</small>
              : item.confirmation !== "recusado" && <button type="button" disabled={busy} onClick={() => run(() => postExpense(item.id), "Pagamento lançado no Financeiro.")}><Wallet size={13} aria-hidden="true" />Lançar</button>}</>}</div>
            {removing === item.id ? <div className="tm-actions tm-remove"><span>Tirar da escala?{item.expense_id && " O valor continua no Financeiro."}</span>
              <button type="button" className="tm-button" onClick={() => setRemoving(null)}>Não</button>
              <button type="button" className="tm-button tm-danger" disabled={busy} onClick={() => run(() => removeAssignment(item.id), `${member.name} saiu da escala.`)}>Tirar</button></div>
            : <div className="tm-actions">
              {member.phone && <a className="tm-button" href={whatsapp(member.phone, personalMessage(member, item, event))} target="_blank" rel="noreferrer" aria-label={`Abrir o WhatsApp de ${member.name} com a mensagem da escala`}><MessageCircle size={16} aria-hidden="true" />WhatsApp</a>}
              <button type="button" className="icon-button" aria-label={`Editar escala de ${member.name}`} title="Editar" onClick={() => show({ kind: "assignment", event, item })}><Pencil size={16} /></button>
              <button type="button" className="icon-button" aria-label={`Tirar ${member.name} da escala`} title="Tirar" onClick={() => setRemoving(item.id)}><Trash2 size={16} /></button></div>}
          </li>;
        })}</ul>}
      </section>;
    })}

    {tab === "pessoa" && events.length > 0 && (people.length === 0 ? <p className="tm-none">Cadastre a primeira pessoa da equipe.</p> : <>
      <div className="tm-grid-wrap" tabIndex={0} role="region" aria-label="Escala da semana por pessoa"><table className="tm-grid">
        <thead><tr><th scope="col">Pessoa</th>{days.map(day => <th key={day} scope="col" data-today={day === today || undefined}>{prettyDate(day, { weekday: "short" }).replace(".", "")} <b>{prettyDate(day, { day: "numeric" })}</b></th>)}</tr></thead>
        <tbody>{people.map(member => <tr key={member.id}><th scope="row"><span className="tm-person"><Avatar name={member.name} />{member.name}</span></th>
          {days.map(day => { const mine = shifts(member.id).filter(({ event }) => event.event_date === day); return <td key={day} data-clash={mine.length > 1 || undefined}>{mine.map(shift => <Shift key={shift.item.id} {...shift} />)}</td>; })}</tr>)}</tbody></table></div>
      <div className="tm-people">{people.map(member => { const mine = shifts(member.id); return <section key={member.id} className="tm-event">
        <h2 className="tm-person"><Avatar name={member.name} />{member.name}</h2>
        {mine.length ? mine.map(shift => <Shift key={shift.item.id} {...shift} day />) : <p className="tm-muted">Livre nesta semana</p>}</section>; })}</div>
    </>)}

    {tab === "pessoas" && (members.length === 0 ? <section className="tm-empty"><UserPlus size={30} aria-hidden="true" /><h2>Sua equipe começa aqui</h2>
      <p>Cadastre quem trabalha com você. Depois é só escalar nos eventos do Calendário.</p>
      <button type="button" className="primary-button" onClick={() => show({ kind: "member" })}>Cadastrar pessoa</button></section>
      : [...active, ...archived].map(member => <section key={member.id} className="tm-member" data-out={!member.active || undefined}>
        <Avatar name={member.name} />
        <div className="tm-who"><strong>{member.name}</strong><small>{[member.role, prettyPhone(member.phone), member.rate > 0 && `${money(member.rate)} por evento`, !member.active && "arquivado"].filter(Boolean).join(", ")}</small>
          {member.notes && <small>{member.notes}</small>}</div>
        {removing === member.id ? <div className="tm-actions tm-remove"><span>Excluir de vez?</span><button type="button" className="tm-button" onClick={() => setRemoving(null)}>Não</button>
          <button type="button" className="tm-button tm-danger" disabled={busy} onClick={() => run(() => deleteMember(member.id), "Pessoa excluída.")}>Excluir</button></div>
        : <div className="tm-actions">
          <button type="button" className="icon-button" aria-label={`Editar ${member.name}`} title="Editar" onClick={() => show({ kind: "member", member })}><Pencil size={16} /></button>
          <button type="button" className="icon-button" disabled={busy} aria-label={`${member.active ? "Arquivar" : "Reativar"} ${member.name}`} title={member.active ? "Arquivar" : "Reativar"}
            onClick={() => run(() => setMemberActive(member.id, !member.active), member.active ? "Pessoa arquivada. O histórico continua." : "Pessoa reativada.")}>{member.active ? <Archive size={16} /> : <ArchiveRestore size={16} />}</button>
          <button type="button" className="icon-button" aria-label={`Excluir ${member.name}`} title="Excluir" onClick={() => setRemoving(member.id)}><Trash2 size={16} /></button></div>}
      </section>))}

    {open && <Dialog key={open.kind + (open.kind === "member" ? open.member?.id : open.item?.id)} title={open.kind === "member" ? open.member ? "Editar pessoa" : "Cadastrar pessoa" : open.item ? "Editar escala" : "Escalar pessoa"} onClose={() => show(null)}>
      {open.kind === "member" ? <MemberForm member={open.member} busy={busy} error={error} run={run} fail={setError} />
        : <AssignmentForm event={open.event} item={open.item} members={members} events={events} assignments={assignments} busy={busy} error={error} run={run} fail={setError} />}
    </Dialog>}
    {notice.text && <p key={notice.count} className="tm-notice" role="status">{notice.text}</p>}
  </div>;
}
