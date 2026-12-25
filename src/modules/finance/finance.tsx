"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronDown, MoreHorizontal, Plus, SlidersHorizontal, X } from "lucide-react";
import { money } from "@/modules/calendar/model";
import { prettyDate } from "@/modules/calendar/dates";
import { deleteEntry, editCalendarAmount } from "./actions";
import { groupRows } from "./analysis";
import { Bars, CashFlow, Dashboard } from "./dashboard";
import { AccountForm, EntriesForm, Modal, PaymentForm } from "./forms";
import { cashBalance, inRange, kinds, movements, net, paidIndex, periodRange, periods, previousRange, remaining, statusLabel, type Account, type Entry, type FinancialData, type Kind, type Period, type Range, type Regime } from "./model";
import { entryColumns, entryRow, exportReport, type Report } from "./reports";
import { FottoLogo } from "@/components/fotto-logo";
import { FottoImport } from "./fotto-import";
import { FinanceSettings, Goals } from "./settings";
import { Overview } from "./overview";

const tabs = ["Visão geral", "Lançamentos", "Contas a pagar e receber", "Contas financeiras", "Investimentos", "Metas", "Relatórios"] as const;
type Tab = typeof tabs[number];
type Dialog = { kind: "entry"; entry?: Entry; initialKind?: Kind; duplicate?: boolean } | {kind: "detail"; entry: Entry} | {kind: "payment"; entry: Entry} | {kind: "delete"; entry: Entry} | {kind: "account"; account?: Account} | {kind: "fotto"};
const labels = {category:"Categoria",platform:"Plataforma",account_id:"Conta",event_id:"Evento",sport:"Modalidade",kind:"Tipo",status:"Situação"} as const;
type Filter = keyof typeof labels;
const empty = "Sem informação";
const settleLabel=(entry:Entry,payments:FinancialData["payments"])=>remaining(entry,payments)>0
  ?entry.kind==="receita"?"Marcar como recebido":"Marcar como pago"
  :entry.kind==="receita"?"Recebimentos":"Pagamentos";

function ExportButtons({report}:{report:Report}){
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  async function download(format:"csv"|"xlsx"|"pdf"){
    setBusy(true);
    setNotice("");
    try { await exportReport(report,format); }
    catch { setNotice("Não foi possível gerar o arquivo."); }
    finally { setBusy(false); }
  }
  return <div className="fin-actions">{(["pdf","xlsx","csv"] as const).map(format=><button key={format} type="button" className="cal-button" disabled={busy} onClick={()=>void download(format)}>{format==="xlsx"?"Excel":format.toUpperCase()}</button>)}<span role="status">{notice}</span></div>;
}

function Reports({data,range,period,regime}:{data:FinancialData;range:Range;period:Period;regime:Regime}){
  const [type,setType]=useState("mensal");
  const [scope,setScope]=useState("");
  const reportTypes={mensal:"Resultado mensal",anual:"Resultado anual",evento:"Por evento",categoria:"Por categoria",plataforma:"Por plataforma",modalidade:"Por modalidade",receita:"Receitas",despesa:"Despesas",investimento:"Investimentos",caixa:"Fluxo de caixa",pendente:"Contas em aberto",comparativo:"Comparativo"} as const;
  const events=new Map(data.events.map(event=>[event.id,event.title]));
  const effectiveRegime=type==="caixa"?"caixa":regime;
  const base=data.entries.filter(entry=>!(["receita","despesa","investimento"].includes(type))||entry.kind===type);
  const rows=movements(base,data.payments,effectiveRegime).filter(row=>inRange(row.date,range));
  const buckets=(type==="comparativo"?groupRows([...rows,...movements(base,data.payments,effectiveRegime).filter(row=>inRange(row.date,previousRange(range,period)))],row=>inRange(row.date,range)?"Atual":"Anterior"):
    groupRows(rows,row=>{
      const entry=row.entry;
      switch(type){
        case "evento": return events.get(entry.event_id??"")??empty;
        case "categoria": return entry.category||empty;
        case "plataforma": return entry.platform||empty;
        case "modalidade": return entry.sport||empty;
        case "anual": return row.date.slice(0,4);
        case "caixa": return row.date;
        default: return row.date.slice(0,7);
      }
    })).sort((a,b)=>a.label.localeCompare(b.label,"pt-BR"));
  const payments=paidIndex(data.payments);
  const pending=data.entries.filter(entry=>entry.kind!=="transferencia"&&entry.state!=="cancelado"&&inRange(entry.due,range)&&remaining(entry,payments.get(entry.id)??[])>0);
  const groups=scope?buckets.filter(group=>group.label===scope):buckets;
  const report:Report={
    title:reportTypes[type as keyof typeof reportTypes],range,brand:data.brand,
    highlights:type==="pendente"?[["Em aberto",money(pending.reduce((sum,entry)=>sum+remaining(entry,payments.get(entry.id)??[]),0))]]:
      [["Receita líquida",money(groups.reduce((sum,row)=>sum+row.revenue,0))],["Lucro",money(groups.reduce((sum,row)=>sum+row.profit,0))]],
    columns:type==="pendente"?["Vencimento","Descrição","Tipo","Em aberto (R$)"]:["Grupo","Bruto (R$)","Comissões (R$)","Receita líquida (R$)","Despesas (R$)","Investimentos (R$)","Lucro (R$)"],
    rows:type==="pendente"?pending.map(entry=>[entry.due,entry.description,kinds[entry.kind],remaining(entry,payments.get(entry.id)??[])/100]):
      groups.map(row=>[row.label,row.gross/100,row.fees/100,row.revenue/100,row.expenses/100,row.investments/100,row.profit/100]),
    chart:type==="pendente"?undefined:groups.map(row=>({label:row.label,value:row.profit})),
  };
  return <section className="fin-card">
    <div className="fin-head"><h2>Relatórios</h2><ExportButtons report={report}/></div>
    <div className="fin-fields"><label>Relatório<select value={type} onChange={event=>{setType(event.target.value);setScope("");}}>{Object.entries(reportTypes).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      {type!=="pendente"&&<label>Grupo<select value={scope} onChange={event=>setScope(event.target.value)}><option value="">Todos</option>{buckets.map(row=><option key={row.label}>{row.label}</option>)}</select></label>}</div>
    {report.chart&&<Bars title="Resultado por grupo" rows={report.chart}/>}
    {report.rows.length?<div className="fin-table fin-report-table"><table><thead><tr>{report.columns.map(column=><th key={column}>{column}</th>)}</tr></thead><tbody>{report.rows.map((row,index)=><tr key={index}>{row.map((cell,i)=><td key={i} data-label={report.columns[i]}>{typeof cell==="number"?money(Math.round(cell*100)):cell}</td>)}</tr>)}</tbody></table></div>:<p className="fin-empty">Sem dados no período.</p>}
  </section>;
}

function Accounts({data,range,open}:{data:FinancialData;range:Range;open:(dialog:Dialog)=>void}){
  const [active,setActive]=useState("");
  const account=data.accounts.find(item=>item.id===active);
  const transfers=data.entries.filter(entry=>entry.kind==="transferencia"&&entry.due<=data.today).map(entry=>({entry,date:entry.due,value:entry.gross,account:entry.account_id}));
  const history=[...movements(data.entries,data.payments,"caixa"),...transfers].filter(row=>inRange(row.date,range)&&(row.account===active||row.entry.to_account_id===active)).sort((a,b)=>b.date.localeCompare(a.date));
  const amount=(row:typeof history[number])=>row.entry.kind==="transferencia"?(row.account===active?-row.entry.gross:row.entry.gross):row.entry.kind==="receita"?row.value:-row.value;
  return <section className="fin-card"><h2>Contas financeiras</h2>
    <div className="fin-actions"><button className="cal-button" onClick={()=>open({kind:"account"})}>Nova conta</button><button className="cal-button" onClick={()=>open({kind:"entry",initialKind:"transferencia"})}>Transferir entre contas</button></div>
    <div className="fin-grid">{data.accounts.map(item=><article className="fin-card fin-stat" key={item.id}><span><i style={{background:item.color}}/>{item.name}</span><strong>{money(cashBalance(data.accounts,data.entries,data.payments,data.today,item.id))}</strong><small>{item.institution}</small><div className="fin-actions"><button className="cal-button" onClick={()=>setActive(active===item.id?"":item.id)}>Movimentações</button><button className="cal-button" onClick={()=>open({kind:"account",account:item})}>Editar conta</button></div></article>)}</div>
    {account&&<section><h3>Movimentações em {account.name}</h3><p>Entradas {money(history.reduce((sum,row)=>sum+Math.max(0,amount(row)),0))} · Saídas {money(history.reduce((sum,row)=>sum+Math.max(0,-amount(row)),0))}</p>{history.length?history.map((row,index)=><div className="fin-line" key={index}><span>{prettyDate(row.date,{dateStyle:"short"})} · {row.entry.description}</span><strong>{money(amount(row))}</strong></div>):<p>Sem movimentações no período.</p>}</section>}
  </section>;
}

function Ledger({data,range,tab,open}:{data:FinancialData;range:Range;tab:Tab;open:(dialog:Dialog)=>void}){
  const [query,setQuery]=useState("");
  const [dueKind,setDueKind]=useState<"all"|"in"|"out">("all");
  const [advanced,setAdvanced]=useState(false);
  const [menu,setMenu]=useState("");
  const [filters,setFilters]=useState<Partial<Record<Filter,string>>>({});
  const [order,setOrder]=useState("recentes");
  const [selected,setSelected]=useState<string[]>([]);
  const payments=paidIndex(data.payments);
  const paymentFor=(entry:Entry)=>payments.get(entry.id)??[];
  const eventNames=new Map(data.events.map(event=>[event.id,event.title]));
  const accounts=new Map(data.accounts.map(account=>[account.id,account.name]));
  const name=(key:Filter,id:string)=>key==="event_id"?eventNames.get(id)??id:key==="account_id"?accounts.get(id)??id:key==="kind"?kinds[id as Kind]:id;
  const fields=Object.keys(labels) as Filter[];
  const hasDue=tab==="Contas a pagar e receber";
  const matchesTab=(entry:Entry)=>tab==="Investimentos"?entry.kind==="investimento":!hasDue||
    (entry.kind!=="transferencia"&&(dueKind==="all"||(dueKind==="in")===(entry.kind==="receita")));
  const options=data.entries.filter(matchesTab);
  const field=(entry:Entry,key:Filter)=>key==="status"?statusLabel(entry,paymentFor(entry),data.today):entry[key]??"";
  const normalize=(value:string)=>value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("pt-BR");
  const search=normalize(query.trim());
  const rows=options.filter(entry=>inRange(hasDue?entry.due:entry.competence,range)&&fields.every(key=>!filters[key]||field(entry,key)===filters[key])&&(!search||normalize([entry.description,entry.category,entry.platform,entry.city,eventNames.get(entry.event_id??"")].join(" ")).includes(search)))
    .sort((a,b)=>order==="valor"?b.gross-a.gross:order==="antigos"?a.due.localeCompare(b.due):b.due.localeCompare(a.due));
  const exported=selected.length?rows.filter(entry=>selected.includes(entry.id)):rows;
  const outstanding=rows.filter(entry=>entry.state!=="cancelado"&&remaining(entry,paymentFor(entry))>0);
  const upcoming=outstanding.filter(entry=>entry.due>=data.today&&Date.parse(entry.due)-Date.parse(data.today)<=7*86400000).sort((a,b)=>a.due.localeCompare(b.due));
  const sums=rows.reduce((sum,entry)=>{
    if(entry.state==="cancelado"||entry.kind==="transferencia")return sum;
    if(entry.kind==="receita")sum.income+=net(entry);
    else if(entry.kind==="despesa")sum.expenses+=net(entry);
    else sum.invested+=net(entry);
    return sum;
  },{income:0,expenses:0,invested:0});
  const equipment=new Map<string,Entry>();
  if(tab==="Investimentos") for(const entry of rows) if(!equipment.has(entry.series??entry.id)) equipment.set(entry.series??entry.id,entry);
  const investmentCost=(entry:Entry)=>data.entries.filter(item=>item.state!=="cancelado"&&(entry.series?item.series===entry.series:item.id===entry.id)).reduce((sum,item)=>sum+item.gross,0);
  return <section className="fin-card">
    <div className="fin-head"><h2>{tab}</h2>
      {tab==="Investimentos"&&<button className="cal-button fin-primary" onClick={()=>open({kind:"entry",initialKind:"investimento"})}><Plus size={17}/>Novo investimento</button>}
    </div>
    {hasDue&&<div className="fin-segment" role="group" aria-label="Tipo de conta">
      {(["all","in","out"] as const).map(kind=><button type="button" key={kind} aria-pressed={dueKind===kind} onClick={()=>{setDueKind(kind);setFilters({});setSelected([]);}}>{kind==="all"?"Todas":kind==="in"?"A receber":"A pagar"}</button>)}
    </div>}
    <div className="fin-ledger-tools">
      <label><span className="sr-only">Buscar</span><input type="search" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Buscar lançamento…"/></label>
      <button type="button" className="cal-button" aria-expanded={advanced} aria-controls="fin-advanced" onClick={()=>setAdvanced(!advanced)}><SlidersHorizontal size={16}/>Filtros avançados</button>
    </div>
    {(fields.some(key=>filters[key])||order!=="recentes"||query)&&<div className="fin-filter-chips">
      {fields.flatMap(key=>filters[key]?[<button key={key} type="button" onClick={()=>setFilters({...filters,[key]:""})}>{labels[key]} · {name(key,filters[key]!)} <X size={13}/></button>]:[])}
      <button type="button" onClick={()=>{setQuery("");setFilters({});setOrder("recentes");setSelected([]);}}>Limpar filtros</button>
    </div>}
    <div id="fin-advanced" hidden={!advanced}><div className="fin-fields">
      {fields.map(key=><label key={key}>{labels[key]}<select aria-label={labels[key]} value={filters[key]??""} onChange={event=>setFilters({...filters,[key]:event.target.value})}><option value="">Todos</option>{[...new Set(options.map(entry=>field(entry,key)).filter(Boolean))].sort().map(id=><option key={id} value={id}>{name(key,id)}</option>)}</select></label>)}
      <label>Ordenar por<select value={order} onChange={event=>setOrder(event.target.value)}><option value="recentes">Mais recentes</option><option value="antigos">Mais antigos</option><option value="valor">Maior valor</option></select></label>
    </div></div>
    {hasDue&&<div className="fin-grid">{[["Em aberto",outstanding],["Vencidos",outstanding.filter(entry=>entry.due<data.today)],["A vencer",outstanding.filter(entry=>entry.due>=data.today)]].map(([label,items])=><article className="fin-card fin-stat" key={String(label)}><span>{String(label)}</span><strong>{money((items as Entry[]).reduce((sum,entry)=>sum+remaining(entry,paymentFor(entry)),0))}</strong></article>)}</div>}
    {hasDue&&upcoming.length>0&&<aside className="fin-note"><strong>Vencimentos nos próximos 7 dias</strong>{upcoming.map(entry=><div className="fin-line" key={entry.id}><span>{entry.description}</span><span>{prettyDate(entry.due,{dateStyle:"short"})} · {money(remaining(entry,paymentFor(entry)))}</span></div>)}</aside>}
    {tab==="Investimentos"&&<div className="fin-grid">{[["Total investido",sums.invested],["Total pago",rows.reduce((sum,entry)=>sum+paymentFor(entry).reduce((value,payment)=>value+payment.amount,0),0)],["Em aberto",outstanding.reduce((sum,entry)=>sum+remaining(entry,paymentFor(entry)),0)]].map(([label,value])=><div className="fin-card fin-stat" key={label}><span>{label}</span><strong>{money(Number(value))}</strong></div>)}</div>}
    {tab==="Investimentos"&&equipment.size>0&&<details className="fin-card"><summary>Equipamentos e depreciação estimada</summary><div className="fin-grid">{[...equipment.values()].map(entry=>{
      const cost=investmentCost(entry);
      const depreciation=Math.round(cost*Number(entry.details.depreciation??0)/100);
      const resale=Number(entry.details.resale??0);
      const date=typeof entry.details.purchase==="string"?entry.details.purchase:entry.competence;
      const years=Math.max(0,(Date.parse(data.today)-Date.parse(date))/31557600000);
      return <article className="fin-card fin-stat" key={entry.id}><span>{entry.description}</span><strong>{money(cost)}</strong><small>Compra {prettyDate(date,{dateStyle:"short"})} · Garantia {String(entry.details.warranty||"Sem informação")}</small><small>Depreciação anual {money(depreciation)} · Valor atual estimado {money(Math.max(resale,cost-Math.round(years*depreciation)))}</small></article>;
    })}</div></details>}
    <div className="fin-head fin-ledger-meta"><p>{rows.length} {rows.length===1?"lançamento":"lançamentos"}{exported.length!==rows.length&&` · ${exported.length} selecionados`}</p>
      <details><summary>Exportar</summary><ExportButtons report={{title:tab,range,brand:data.brand,columns:entryColumns,rows:exported.map(entryRow),highlights:[]}}/></details>
    </div>
    {rows.length?<div className="fin-table fin-ledger"><table><thead><tr><th><input type="checkbox" aria-label="Selecionar todos os lançamentos" checked={rows.every(entry=>selected.includes(entry.id))} onChange={event=>setSelected(event.target.checked?rows.map(entry=>entry.id):[])}/></th><th>Lançamento</th><th>Vencimento</th><th>Valor líquido</th><th><span className="sr-only">Ações</span></th></tr></thead>
      <tbody>{rows.map(entry=><tr key={entry.id}><td><input type="checkbox" aria-label={`Selecionar ${entry.description}`} checked={selected.includes(entry.id)} onChange={event=>setSelected(event.target.checked?[...selected,entry.id]:selected.filter(id=>id!==entry.id))}/></td>
        <td><button className="fin-entry-name" type="button" onClick={()=>{setMenu("");open({kind:"detail",entry});}}>{entry.description}</button><small>{kinds[entry.kind]} · {statusLabel(entry,paymentFor(entry),data.today)}</small><small className="fin-mobile-date">{prettyDate(entry.due,{dateStyle:"short"})}</small></td>
        <td>{prettyDate(entry.due,{dateStyle:"short"})}</td><td className="fin-entry-amount">{money(net(entry))}{hasDue&&<small>Em aberto {money(remaining(entry,paymentFor(entry)))}</small>}</td>
        <td className="fin-menu-cell"><button type="button" className="cal-button fin-dots" aria-expanded={menu===entry.id} aria-label={`Ações de ${entry.description}`} onClick={()=>setMenu(menu===entry.id?"":entry.id)}><MoreHorizontal size={18}/></button>
          {menu===entry.id&&<div className="fin-popover" onKeyDown={event=>{if(event.key==="Escape"){setMenu("");event.currentTarget.parentElement?.querySelector("button")?.focus();}}}>
            <button type="button" onClick={()=>{setMenu("");open({kind:"entry",entry});}}>Editar</button>
            {entry.kind!=="transferencia"&&entry.state!=="cancelado"&&<button type="button" onClick={()=>{setMenu("");open({kind:"payment",entry});}}>{settleLabel(entry,paymentFor(entry))}</button>}
            <button type="button" onClick={()=>{setMenu("");open({kind:"entry",entry,duplicate:true});}}>Duplicar</button>
            <button type="button" onClick={()=>{setMenu("");open({kind:"delete",entry});}}>Excluir</button>
          </div>}
        </td></tr>)}</tbody></table></div>:<p className="fin-empty">Nenhum lançamento encontrado.</p>}
    {rows.length>0&&<details className="fin-ledger-totals"><summary>Totais filtrados</summary><p>Receitas líquidas {money(sums.income)} · Despesas {money(sums.expenses)} · Investimentos {money(sums.invested)}</p></details>}

  </section>;
}

function EntryDetail({entry,data,open}:{entry:Entry;data:FinancialData;open:(dialog:Dialog)=>void}){
  const payments=data.payments.filter(payment=>payment.entry_id===entry.id);
  const event=data.events.find(item=>item.id===entry.event_id);
  const account=data.accounts.find(item=>item.id===entry.account_id);
  const destination=data.accounts.find(item=>item.id===entry.to_account_id);
  return <section className="fin-block">
    <h3>{entry.description}</h3>
    <dl className="fin-summary">
      {[
        ["Tipo",kinds[entry.kind]],["Situação",statusLabel(entry,payments,data.today)],["Valor líquido",money(net(entry))],
        ["Valor bruto",money(entry.gross)],["Comissões e taxas",money(entry.fee)],["Em aberto",money(remaining(entry,payments))],
        ["Competência",prettyDate(entry.competence,{dateStyle:"short"})],["Vencimento",prettyDate(entry.due,{dateStyle:"short"})],
        ["Categoria",[entry.category,entry.subcategory].filter(Boolean).join(" · ")],["Plataforma",entry.platform],
        ["Conta",account?.name],["Destino",destination?.name],["Forma de pagamento",entry.method],
        ["Ocorrência",entry.occurrences>1?`${entry.occurrence} de ${entry.occurrences}`:null],
      ].filter(([,value])=>value).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>
    {entry.notes&&<p>{entry.notes}</p>}
    <div className="fin-actions">
      {entry.event_id&&<Link href={`/ferramentas/calendario?data=${event?.event_date??entry.competence}&evento=${entry.event_id}`}>{event?.title??"Abrir evento no Calendário"}</Link>}
      {entry.attachment&&<Link href={`/ferramentas/financeiro/comprovante?arquivo=${encodeURIComponent(entry.attachment)}`}>Baixar comprovante</Link>}
      <button className="cal-button fin-primary" onClick={()=>open({kind:"entry",entry})}>Editar lançamento</button>
      {entry.kind!=="transferencia"&&entry.state!=="cancelado"&&<button className="cal-button" onClick={()=>open({kind:"payment",entry})}>{settleLabel(entry,payments)}</button>}
    </div>
  </section>;
}

function DeleteEntry({entry,done}:{entry:Entry;done:(message:string)=>void}){
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function remove(){
    setBusy(true);
    try {
      const result=entry.calendar_field?await editCalendarAmount({event:entry.event_id,field:entry.calendar_field,expected:entry.gross,expected_fee:entry.fee,amount:0,commission:0}):await deleteEntry(entry.id);
      if("error" in result) setError(result.error);
      else done("Lançamento excluído.");
    } catch {setError("Não foi possível excluir o lançamento.");}
    finally {setBusy(false);}
  }
  return <><p>Excluir {entry.description}? {entry.calendar_field?"O valor também será removido do evento no Calendário. Se houver baixas, estorne antes.":"Pagamentos vinculados também serão removidos."}</p>{error&&<p role="alert">{error}</p>}<button type="button" className="cal-button fin-primary" disabled={busy} onClick={()=>void remove()}>Confirmar exclusão</button></>;
}

export function Finance({data}:{data:FinancialData}){
  const router=useRouter();
  const [tab,setTab]=useState<Tab>("Visão geral");
  const [period,setPeriod]=useState<Period>("mes");
  const [custom,setCustom]=useState(()=>periodRange("mes",data.today));
  const [regime,setRegime]=useState<Regime>("competencia");
  const [dialog,open]=useState<Dialog|null>(null);
  const [notice,setNotice]=useState("");
  const range=period==="personalizado"&&custom.from&&custom.until&&custom.from<=custom.until?custom:periodRange(period,data.today);
  const [newMenu,setNewMenu]=useState(false);
  const [showAnalysis,setShowAnalysis]=useState(false);
  function done(message:string){open(null);setNotice(message);router.refresh();}
  let content:ReactNode;
  if(tab==="Visão geral") content=<Overview data={data} range={range} regime={regime} detail={entry=>open({kind:"detail",entry})} ledger={()=>setTab("Lançamentos")} due={()=>setTab("Contas a pagar e receber")}/>;
  else if(tab==="Metas") content=<Goals data={data} done={done}/>;
  else if(tab==="Relatórios") content=<><Reports data={data} range={range} period={period} regime={regime}/>
    <section className="fin-card"><div className="fin-head"><h2>Análises e comparativos</h2><button type="button" className="cal-button" aria-expanded={showAnalysis} onClick={()=>setShowAnalysis(!showAnalysis)}>{showAnalysis?"Recolher análises":"Ver análises detalhadas"}</button></div></section>
    {showAnalysis&&<Dashboard data={data} range={range} period={period} regime={regime}/>}</>;
  else if(tab==="Contas financeiras") content=<><Accounts data={data} range={range} open={open}/><CashFlow data={data} range={range}/></>;
  else content=<><Ledger key={tab} data={data} range={range} tab={tab} open={open}/>{tab==="Lançamentos"&&<FinanceSettings data={data} done={done}/>}</>;
  return <div className="finance-page">
    <header className="fin-head fin-page-head"><div><h1>Financeiro</h1><p>Organize seus lançamentos e acompanhe seus resultados.</p></div>
      <div className="fin-menu-cell"><button type="button" className="cal-button fin-primary" aria-expanded={newMenu} onClick={()=>setNewMenu(!newMenu)}><Plus size={18}/>Novo lançamento<ChevronDown size={14}/></button>
        {newMenu&&<div className="fin-popover" onKeyDown={event=>{if(event.key==="Escape"){setNewMenu(false);event.currentTarget.parentElement?.querySelector("button")?.focus();}}}>
          {([{ kind:"receita",label:"Nova receita",Icon:ArrowUpRight },{ kind:"despesa",label:"Nova despesa",Icon:ArrowDownLeft },{ kind:"transferencia",label:"Transferência",Icon:ArrowLeftRight }] as const).map(({kind,label,Icon})=>
            <button type="button" key={kind} onClick={()=>{setNewMenu(false);open({kind:"entry",initialKind:kind});}}><Icon size={16}/>{label}</button>)}
          <button type="button" onClick={()=>{setNewMenu(false);open({kind:"fotto"});}}><FottoLogo />Importar vendas da Fotto</button>
        </div>}
      </div>
    </header>
    <nav className="fin-tabs" aria-label="Seções do Financeiro">{tabs.map(item=><button type="button" key={item} aria-current={item===tab?"page":undefined} onClick={()=>setTab(item)}>{item}</button>)}</nav>
    <section className="fin-card fin-period" aria-label="Período e regime">
      <label>Período<select value={period} onChange={event=>setPeriod(event.target.value as Period)}>{Object.entries(periods).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      {period==="personalizado"&&<><label>De<input type="date" value={custom.from} onChange={event=>setCustom({...custom,from:event.target.value})}/></label><label>Até<input type="date" value={custom.until} onChange={event=>setCustom({...custom,until:event.target.value})}/></label></>}
      <label>Regime<select value={regime} onChange={event=>setRegime(event.target.value as Regime)}><option value="competencia">Competência</option><option value="caixa">Caixa</option></select></label>
      {period==="personalizado"&&(!custom.from||!custom.until||custom.from>custom.until)&&<p role="alert">Informe um período válido.</p>}

    </section>
    {notice&&<div className="fin-notice" role="status">{notice}</div>}
    {content}
    {dialog&&<Modal key={dialog.kind} title={dialog.kind==="fotto"?"Importar vendas da Fotto":dialog.kind==="account"?"Conta financeira":dialog.kind==="payment"?"Baixas e histórico":dialog.kind==="delete"?"Excluir lançamento":dialog.kind==="detail"?"Detalhes do lançamento":dialog.duplicate?"Duplicar lançamento":dialog.entry?"Editar lançamento":"Novo lançamento"} close={()=>open(null)}>
      {dialog.kind==="fotto"?<FottoImport imported={data.entries.filter(entry=>entry.details.source==="fotto").length} done={done}/>:dialog.kind==="account"?<AccountForm account={dialog.account} today={data.today} done={done}/>:dialog.kind==="delete"?<DeleteEntry entry={dialog.entry} done={done}/>:dialog.kind==="payment"?<PaymentForm entry={dialog.entry} data={data} payments={data.payments.filter(payment=>payment.entry_id===dialog.entry.id)} done={done}/>:dialog.kind==="detail"?<EntryDetail entry={dialog.entry} data={data} open={open}/>:dialog.kind==="entry"?<EntriesForm data={data} entry={dialog.entry} duplicate={dialog.duplicate} initialKind={dialog.initialKind??"receita"} done={done}/>:null}
    </Modal>}
  </div>;
}
