"use client";

import { useState, type FormEvent } from "react";
import { money } from "@/modules/calendar/model";
import { removeSetting, saveSetting } from "./actions";
import { professionalMetrics } from "./analysis";
import { cashBalance, goalKinds, inRange, inputMoney, movements, parseCents, periodRange, priceCoverage, pricingFields, totals,
  type FinancialData, type Pricing, type Setting, type SettingKind } from "./model";
import { Modal, read } from "./forms";

const numeric=(v:unknown)=>typeof v==="number"?v:0;
const string=(v:unknown)=>typeof v==="string"?v:"";
const titles={categoria:"Categoria personalizada",plataforma:"Plataforma",meta:"Meta financeira",simulacao:"Simulação"};
const percent=(v:number)=>v.toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1});

export function SettingForm({kind,setting,data,done}:{kind:Exclude<SettingKind,"simulacao">;setting?:Setting;data:FinancialData;done:(message:string)=>void}){
  const [error,setError]=useState(""),[pending,setPending]=useState(false);
  const [goal,setGoal]=useState(String(setting?.details.type??"faturamento"));
  const range=periodRange("mes",data.today);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();const f=new FormData(event.currentTarget);setPending(true);setError("");
    const details=kind==="categoria"?{kind:read(f,"type"),parent:read(f,"parent")}:
      kind==="plataforma"?{rate:Number(read(f,"rate").replace(",","."))}:
      {type:goal,target:goal==="fotos"?Number(read(f,"target")):parseCents(read(f,"target")),from:read(f,"from"),until:read(f,"until")};
    try{
      const result=await saveSetting({id:setting?.id??null,kind,name:read(f,"name"),event_id:null,details});
      if("error" in result)return setError(result.error);done("Configuração salva.");
    }catch{setError("Não foi possível salvar.");}finally{setPending(false);}
  }
  return <form className="fin-form" onSubmit={submit}><fieldset disabled={pending}>
    <label>Nome<input name="name" defaultValue={setting?.name} maxLength={160} required/></label>
    {kind==="categoria"&&<><label>Tipo<select aria-label="Tipo" name="type" defaultValue={String(setting?.details.kind??"despesa")}><option value="despesa">Despesa</option><option value="receita">Receita</option><option value="investimento">Investimento</option></select></label>
      <label>Categoria principal para subcategoria<input name="parent" maxLength={120} defaultValue={string(setting?.details.parent)}/></label></>}
    {kind==="plataforma"&&<label>Percentual de comissão<input name="rate" type="number" min={0} max={100} step="0.01" required defaultValue={numeric(setting?.details.rate)}/></label>}
    {kind==="meta"&&<>
      <label>Indicador<select aria-label="Indicador" value={goal} onChange={event=>setGoal(event.target.value)}>
        {Object.entries(goalKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <label>{goal==="fotos"?"Quantidade alvo":"Valor alvo (R$)"}<input name="target" key={goal} inputMode="decimal" required defaultValue={goal==="fotos"?numeric(setting?.details.target)||"":inputMoney(numeric(setting?.details.target))}/></label>
      <div className="fin-form-grid"><label>Início<input name="from" type="date" required defaultValue={string(setting?.details.from)||range.from}/></label>
        <label>Término<input name="until" type="date" required defaultValue={string(setting?.details.until)||range.until}/></label></div>
    </>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button className="primary-button fin-primary" type="submit">Salvar</button>
  </fieldset></form>;
}

export function FinanceSettings({data,done}:{data:FinancialData;done:(message:string)=>void}){
  const [active,setActive]=useState<{kind:"categoria"|"plataforma";setting?:Setting}|null>(null);
  const [confirm,setConfirm]=useState<Setting|null>(null),[error,setError]=useState("");
  async function remove(){
    if(!confirm)return;
    try{const result=await removeSetting(confirm.id);if("error" in result)return setError(result.error);setConfirm(null);done("Configuração excluída.");}
    catch{setError("Não foi possível excluir.");}
  }
  return <details className="fin-card fin-block fin-disclosure">
    <summary>Categorias e plataformas</summary>
    <div className="fin-chart-grid">
      {(["categoria","plataforma"] as const).map(kind=><section key={kind}>
        <div className="fin-section-head"><h3>{kind==="categoria"?"Categorias personalizadas":"Plataformas e comissões"}</h3>
          <button type="button" className="cal-button" onClick={()=>setActive({kind})}>{kind==="categoria"?"Nova categoria":"Nova plataforma"}</button></div>
        {data.settings.filter(item=>item.kind===kind).map(item=><div className="fin-payment-row" key={item.id}>
          <span>{kind==="plataforma"?`${item.name} · ${numeric(item.details.rate)}%`:[item.details.parent,item.name].filter(Boolean).join(" / ")}</span>
          <button type="button" className="cal-button" onClick={()=>setActive({kind,setting:item})}>Editar</button>
          <button type="button" className="cal-button" onClick={()=>{setConfirm(item);setError("");}}>Excluir</button>
        </div>)}
      </section>)}
    </div>
    {active&&<Modal title={titles[active.kind]} close={()=>setActive(null)}><SettingForm {...active} data={data} done={message=>{setActive(null);done(message);}}/></Modal>}
    {confirm&&<Modal title="Excluir configuração?" close={()=>setConfirm(null)}>
      <div className="fin-block"><p>{confirm.name}</p>{error&&<p role="alert">{error}</p>}<button type="button" className="primary-button fin-primary" onClick={()=>void remove()}>Confirmar exclusão</button></div>
    </Modal>}
  </details>;
}

export function Goals({data,done}:{data:FinancialData;done:(message:string)=>void}){
  const [active,setActive]=useState<Setting|true|null>(null);
  const [calculator,setCalculator]=useState(false);
  const report=movements(data.entries,data.payments,"competencia");
  const goals=data.settings.filter(item=>item.kind==="meta");
  return <>
    <div className="fin-section-head"><h2>Metas financeiras</h2><div className="fin-actions">
      <button type="button" className="cal-button" onClick={()=>setCalculator(!calculator)}>Calculadora de precificação</button>
      <button type="button" className="primary-button fin-primary" onClick={()=>setActive(true)}>Nova meta</button>
    </div></div>
    {calculator&&<Calculator data={data} done={done}/>}
    <div className="fin-chart-grid">{goals.map(item=>{
      const range={from:string(item.details.from),until:string(item.details.until)},target=numeric(item.details.target);
      const rows=report.filter(row=>inRange(row.date,range)),results=totals(rows),perf=professionalMetrics(data,rows,range);
      const type=String(item.details.type);
      const values:Record<string,number>={faturamento:results.gross,lucro:results.profit,despesas:results.expenses,
        reserva:cashBalance(data.accounts,data.entries,data.payments,range.until),equipamento:cashBalance(data.accounts,data.entries,data.payments,range.until),fotos:perf.sales};
      const actual=values[type]??0,p=target>0?actual/target:0;
      const format=type==="fotos"?(value:number)=>String(value):money;
      const state=type==="despesas"?(p>1?"Limite excedido":range.until<data.today?"Meta concluída":"Dentro do limite"):p>=1?"Meta concluída":range.until<data.today?"Período encerrado":"Em andamento";
      return <article className="fin-card fin-block" key={item.id}>
        <div className="fin-section-head"><h3>{item.name}</h3><button type="button" className="cal-button" onClick={()=>setActive(item)}>Editar</button></div>
        <p className="fin-note">{range.from} a {range.until} · {state}</p>
        <progress className="fin-progress" max={1} value={Math.min(1,Math.max(0,p))} aria-label="Progresso da meta"/>
        <p>{format(actual)} de {format(target)} · {percent(p)}</p>
        <small>{type==="despesas"?"Limite restante":"Falta alcançar"} {format(Math.max(0,target-actual))}</small>
      </article>;
    })}</div>
    {!goals.length&&<p className="fin-empty">Nenhuma meta cadastrada.</p>}
    {active&&<Modal title="Meta financeira" close={()=>setActive(null)}><SettingForm kind="meta" setting={active===true?undefined:active} data={data} done={message=>{setActive(null);done(message);}}/></Modal>}
  </>;
}

function Calculator({data,done}:{data:FinancialData;done:(message:string)=>void}){
  const [values,setValues]=useState<Pricing>({});
  const [loaded,setLoaded]=useState<Setting>();
  const [title,setTitle]=useState("");
  const [eventId,setEventId]=useState("");
  const [error,setError]=useState(""),[pending,setPending]=useState(false);
  const result=priceCoverage(values);
  const viewMoney=(value:number|null)=>value===null?"Não informado":money(Math.round(value*100));
  async function save(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setPending(true);setError("");
    try {
      const result=await saveSetting({id:loaded?.id??null,name:title,event_id:eventId||null,kind:"simulacao",details:values});
      if("error" in result)return setError(result.error);
      done("Simulação salva.");
    }catch{setError("Não foi possível salvar a simulação.");}finally{setPending(false);}
  }
  return <section className="fin-card fin-block"><h3>Calculadora de custos e precificação</h3>
    <form onSubmit={save} className="fin-calculator">
      <label>Simulação salva<select aria-label="Simulação salva" value={loaded?.id??""} onChange={event=>{
        const choice=data.settings.find(item=>item.id===event.target.value&&item.kind==="simulacao");
        setLoaded(choice);setValues(choice?.details as Pricing??{});setTitle(choice?.name??"");setEventId(choice?.event_id??"");
      }}><option value="">Nova simulação</option>{data.settings.filter(item=>item.kind==="simulacao").map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div className="fin-filter-grid">{Object.entries(pricingFields).map(([key,label])=><label key={key}>{label}<input type="number" min={0} max={key==="fee"?100:900000000} step=".01"
        value={values[key as keyof Pricing]??""} onChange={event=>setValues({...values,[key]:event.target.value===""?undefined:event.target.valueAsNumber})}/></label>)}</div>
      <dl className="fin-summary">{[
        ["Combustível estimado",viewMoney(result.fuel)],["Custo total",viewMoney(result.cost)],["Receita líquida por foto",viewMoney(result.perPhoto)],
        ["Fotos para cobrir os custos",result.breakEven??"Não informado"],["Fotos para atingir o lucro",result.target??"Não informado"],
        ["Faturamento necessário",viewMoney(result.gross)],["Lucro estimado",viewMoney(result.profit)],["Lucro estimado por hora",viewMoney(result.perHour)],
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <div className="fin-form-grid">
        <label>Nome da simulação<input required maxLength={160} value={title} onChange={event=>setTitle(event.target.value)}/></label>
        <label>Evento futuro<select aria-label="Evento futuro" value={eventId} onChange={event=>setEventId(event.target.value)}>
          <option value="">Sem vínculo</option>{data.events.filter(item=>item.event_date>=data.today||item.id===eventId).map(item=><option key={item.id} value={item.id}>{item.title}</option>)}
        </select></label>
      </div>
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button type="submit" className="primary-button fin-primary" disabled={pending}>Salvar simulação</button>
    </form>
  </section>;
}
