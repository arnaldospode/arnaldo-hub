"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { createFottoEvents, listFottoEvents, undoFottoEvents } from "./fotto-actions";
import type { FottoProposal } from "./fotto";
import { money } from "./model";

type Row = FottoProposal & { selected: boolean };

export function FottoEvents({ onClose, onDone }: { onClose: () => void; onDone: (message: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [info, setInfo] = useState({ created: 0, today: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const selected = rows?.filter(row => row.selected) ?? [];

  useEffect(() => {
    dialog.current?.showModal();
    let active = true;
    listFottoEvents().then(result => {
      if (!active) return;
      if ("error" in result) return setError(result.error);
      setInfo(result);
      setRows(result.proposals.map(item => ({ ...item, selected: !/^teste$/i.test(item.title) })).reverse());
    }).catch(() => active && setError("A conexão falhou. Feche e tente novamente."));
    return () => { active = false; };
  }, []);

  const change = (index: number, patch: Partial<Row>) => setRows(old => old!.map((row, i) => i === index ? { ...row, ...patch } : row));

  async function run(action: () => Promise<{ total: number } | { error: string }>, message: (total: number) => string) {
    setBusy(true);
    setError("");
    try {
      const result = await action();
      if ("error" in result) setError(result.error);
      else onDone(message(result.total));
    } catch { setError("A conexão falhou. Tente novamente."); }
    finally { setBusy(false); }
  }

  return <dialog className="cal-dialog cal-fotto" ref={dialog} aria-labelledby="cal-fotto-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="cal-form-header"><h2 id="cal-fotto-title">Trazer eventos do Fotto</h2>
      <button type="button" className="icon-button" aria-label="Fechar" onClick={onClose}><X size={18} /></button></div>
    <fieldset className="cal-form cal-form-body" disabled={busy}>
      {error && <p className="form-error" role="alert">{error}</p>}
      {!rows && !error && <p role="status">Procurando eventos nas vendas importadas…</p>}
      {rows?.length === 0 && <p>Todas as vendas importadas já têm evento. Para trazer novas, importe o relatório do Fotto no Financeiro.</p>}
      {rows && rows.length > 0 && <>
        <p className="cal-help">A data é a da primeira venda e pode variar um dia. Ajuste o que precisar. Buscas facial e por número da mesma prova viram um evento só, e as vendas ficam ligadas a ele sem contar duas vezes.</p>
        <label className="cal-fotto-all"><input type="checkbox" checked={selected.length === rows.length} onChange={event => setRows(rows.map(row => ({ ...row, selected: event.target.checked })))} /> Selecionar todos ({rows.length})</label>
        <ul className="cal-fotto-list">{rows.map((row, index) => <li key={row.keys[0]}>
          <input type="checkbox" aria-label={`Trazer ${row.title}`} checked={row.selected} onChange={event => change(index, { selected: event.target.checked })} />
          <input aria-label="Nome do evento" maxLength={160} value={row.title} onChange={event => change(index, { title: event.target.value })} />
          <input aria-label={`Data de ${row.title}`} type="date" max={info.today} value={row.date} onChange={event => change(index, { date: event.target.value })} />
          <small>{[row.sport || "Modalidade não identificada", `${row.orders} ${row.orders === 1 ? "venda" : "vendas"}`, money(row.net)].join(" · ")}</small>
        </li>)}</ul>
      </>}
      {info.created > 0 && <div className="cal-close-actions">{confirmUndo
        ? <><span>Remover os {info.created} eventos criados do Fotto, com o que você preencheu neles? As vendas continuam no Financeiro.</span> <button type="button" className="cal-button" onClick={() => setConfirmUndo(false)}>Voltar</button> <button type="button" className="cal-button cal-danger" onClick={() => void run(undoFottoEvents, total => `${total} eventos removidos.`)}>Confirmar</button></>
        : <button type="button" className="cal-button" onClick={() => setConfirmUndo(true)}>Desfazer eventos trazidos</button>}</div>}
    </fieldset>
    {rows && rows.length > 0 && <div className="cal-form-footer"><button type="button" className="primary-button cal-save" disabled={busy || !selected.length || selected.some(row => !row.title.trim() || !row.date)}
      onClick={() => void run(() => createFottoEvents(selected.map(({ keys, title, date, sport }) => ({ keys, title, date, sport }))), total => `${total} eventos trazidos do Fotto.`)}>
      {busy ? "Criando…" : `Criar ${selected.length} ${selected.length === 1 ? "evento" : "eventos"}`}</button></div>}
  </dialog>;
}
