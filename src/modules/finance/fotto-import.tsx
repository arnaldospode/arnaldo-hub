"use client";

import { useState } from "react";
import { money } from "@/modules/calendar/model";
import { prettyDate } from "@/modules/calendar/dates";
import { batchSize, readFotto, summarizeFotto, type FottoOrder } from "./fotto";
import { importFotto, undoFotto } from "./fotto-actions";

export function FottoImport({ imported, done }: { imported: number; done: (message: string) => void }) {
  const [file, setFile] = useState<{ orders: FottoOrder[]; skipped: number } | null>(null);
  const [received, setReceived] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [confirmUndo, setConfirmUndo] = useState(false);
  const summary = file && summarizeFotto(file.orders);
  const busy = progress !== null;

  async function choose(selected?: File) {
    setError("");
    setFile(null);
    if (!selected) return;
    if (selected.size > 30_000_000) return setError("Este arquivo é grande demais. Exporte um período menor.");
    try {
      const result = readFotto(await selected.text());
      if (!result) return setError("Este arquivo não parece ser o relatório de vendas da Fotto. Exporte em CSV no painel do fotógrafo.");
      if (!result.orders.length) return setError("Nenhuma venda encontrada no arquivo.");
      setFile(result);
    } catch { setError("Não foi possível ler o arquivo."); }
  }

  async function save() {
    if (!file) return;
    setError("");
    // Orders of the same event stay together, so each batch rebuilds fewer entries.
    const orders = [...file.orders].sort((a, b) => a.event_key.localeCompare(b.event_key));
    try {
      for (let start = 0; start < orders.length; start += batchSize) {
        setProgress(Math.round(start / orders.length * 100));
        const result = await importFotto({ received, orders: orders.slice(start, start + batchSize) });
        if ("error" in result) return setError(result.error);
      }
      done("Vendas da Fotto importadas.");
    } catch { setError("A conexão falhou. Envie o mesmo arquivo de novo para continuar, sem risco de duplicar."); }
    finally { setProgress(null); }
  }

  async function undo() {
    setProgress(0);
    setError("");
    try {
      const result = await undoFotto();
      if ("error" in result) setError(result.error);
      else done("Importação da Fotto desfeita.");
    } catch { setError("Não foi possível desfazer a importação."); }
    finally { setProgress(null); }
  }

  return <div className="fin-form"><fieldset disabled={busy}>
    <p className="fin-note">No painel da Fotto, abra as vendas, escolha o período e exporte em CSV. Nome, e-mail, telefone e documento dos compradores não saem do seu aparelho.</p>
    <label>Relatório de vendas (CSV)<input type="file" accept=".csv,text/csv" onChange={event => void choose(event.target.files?.[0])} /></label>
    {summary && <>
      <dl className="fin-summary">
        {[["Vendas", String(summary.count)], ["Eventos", String(summary.events.length)],
          ["Período", summary.from && summary.until ? `${prettyDate(summary.from, { dateStyle: "short" })} a ${prettyDate(summary.until, { dateStyle: "short" })}` : "—"],
          ["Bruto", money(summary.gross)], ["Taxas e comissões", money(summary.fees)], ["Fica para você", money(summary.net)],
          ...summary.years.map(([year, value]) => [`Em ${year}`, money(value)])].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="fin-block"><h3>Maiores eventos</h3>{summary.events.slice(0, 5).map((event, index) =>
        <div className="fin-line" key={index}><span>{event.name}</span><strong>{money(event.net)}</strong></div>)}</div>
      {summary.ignored + (file?.skipped ?? 0) > 0 && <p>{summary.ignored + (file?.skipped ?? 0)} vendas ficam de fora: reembolsadas, contestadas, sem ganho para você ou ilegíveis.</p>}
      <p className="fin-note">Será criado um lançamento por evento e por mês. Se você já lançou essas vendas à mão, exclua os lançamentos antigos para não contar duas vezes.</p>
      <label className="fin-check"><input type="checkbox" checked={received} onChange={event => setReceived(event.target.checked)} /> Marcar como recebidas, na data do pagamento</label>
      <button type="button" className="primary-button fin-primary" disabled={!summary.count} onClick={() => void save()}>{busy ? `Importando… ${progress}%` : `Importar ${summary.count} vendas`}</button>
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {imported > 0 && !summary && <div className="fin-actions">{confirmUndo
      ? <><span>Remover {imported} lançamentos importados da Fotto?</span><button type="button" className="cal-button" onClick={() => setConfirmUndo(false)}>Voltar</button><button type="button" className="cal-button" onClick={() => void undo()}>Confirmar</button></>
      : <button type="button" className="cal-button" onClick={() => setConfirmUndo(true)}>Desfazer importação</button>}</div>}
  </fieldset></div>;
}
