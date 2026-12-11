"use client";

import { useMemo, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, CalendarClock, CircleDollarSign, TrendingUp, Wallet } from "lucide-react";
import { money } from "@/modules/calendar/model";
import { prettyDate } from "@/modules/calendar/dates";
import { cashFlow, cashIntervals, dashboardMetrics, groupRows, metricsMonth, professionalMetrics, projection, type CashInterval, type Group } from "./analysis";
import { cashBalance, inRange, movements, net, ratio, totals, previousRange, type FinancialData, type Period, type Range, type Regime } from "./model";

const percent=(value:number|null)=>value===null?"Não informado":value.toLocaleString("pt-BR",{style:"percent",maximumFractionDigits:1});
const measured=(value:number|null)=>value===null?"Não informado":money(value);
const spread=(value:number,previous:number)=>previous===0?null:(value-previous)/Math.abs(previous);
const ym=(key:string)=>prettyDate(key+"-01",{month:"short",year:"numeric"});

export function Bars({title,rows,names=["Valor","Comparação"]}:{title:string;rows:{label:string;value:number;second?:number}[];names?:[string,string]}){
  const [focus,setFocus]=useState<string>();
  const max=Math.max(1,...rows.flatMap(row=>[Math.abs(row.value),Math.abs(row.second??0)]));
  return <section className="fin-card fin-chart">
    <h3>{title}</h3>
    {!rows.length?<p className="fin-empty">Sem lançamentos no período.</p>:<>
      {rows.some(row=>row.second!==undefined)&&<p className="fin-legend"><span>{names[0]}</span><span>{names[1]}</span></p>}
      <div className="fin-bars">
        {rows.map((row,i)=>{
          const id=`${row.label}-${i}`;
          return <button className="fin-bar" type="button" key={id} aria-pressed={focus===id}
            title={`${row.label}: ${money(row.value)}${row.second===undefined?"":` / ${money(row.second)}`}`}
            onClick={()=>setFocus(focus===id?undefined:id)}>
            <span className="fin-bar-label">{row.label}</span>
            <span className="fin-bar-area" aria-hidden="true">
              <span style={{width:`${Math.abs(row.value)/max*100}%`}} data-negative={row.value<0}/>
              {row.second!==undefined&&<span className="fin-bar-secondary" style={{width:`${Math.abs(row.second)/max*100}%`}}/>}
            </span>
            <span className="fin-bar-value">{money(row.value)}{row.second!==undefined&&(focus===id)&&<small>{money(row.second)}</small>}</span>
          </button>;
        })}
      </div>
    </>}
  </section>;
}

function Stat({label,value,comparison,negative,icon:Icon=CircleDollarSign}:{
  label:string;value:string;comparison?:number|null;negative?:boolean;icon?:typeof CircleDollarSign;
}){
  return <div className="fin-card fin-stat"><span><Icon size={16} aria-hidden="true"/>{label}</span>
    <strong data-negative={negative}>{value}</strong>
    {comparison!==null&&comparison!==undefined&&<small data-negative={comparison<0}>{comparison>0?"+":""}{percent(comparison)} vs. anterior</small>}
  </div>;
}

export function Dashboard({data,range,period,regime}:{data:FinancialData;range:Range;period:Period;regime:Regime}){
  const [chart,setChart]=useState(0);
  const now=dashboardMetrics(data,data.entries,range,regime);
  const previous=dashboardMetrics(data,data.entries,previousRange(range,period),regime);
  const old=previous.rows.length>0||previous.receivable>0||previous.payable>0;
  const e=new Map(data.events.map(item=>[item.id,item.title]));
  const perf=professionalMetrics(data,now.rows,range);
  const monthly=groupRows(now.rows,row=>metricsMonth(row.date)).sort((a,b)=>a.label.localeCompare(b.label));
  const monthlyBars=(field:keyof Omit<Group,"label">)=>monthly.map(row=>({label:ym(row.label),value:row[field]}));
  const rank=(groups:Group[],field:keyof Omit<Group,"label">)=>[...groups].sort((a,b)=>b[field]-a[field]).slice(0,8).map(row=>({label:row.label,value:row[field]}));
  const previousMonths=groupRows(previous.rows,row=>metricsMonth(row.date)).sort((a,b)=>a.label.localeCompare(b.label));
  const comparison=monthly.map((row,index)=>({label:ym(row.label),value:row.gross,second:previousMonths[index]?.gross??0}));
  const yearly=groupRows(now.rows,row=>row.date.slice(0,4)).sort((a,b)=>a.label.localeCompare(b.label));
  const balance=monthly.map(row=>{const end=new Date(row.label+"-01T00:00:00Z");end.setUTCMonth(end.getUTCMonth()+1,0);
    return {label:ym(row.label),value:cashBalance(data.accounts,data.entries,data.payments,end.toISOString().slice(0,10))};});
  const stats=[
    {label:"Faturamento bruto",value:now.gross,previous:previous.gross,icon:TrendingUp},
    {label:"Receita após comissões",value:now.revenue,previous:previous.revenue,icon:ArrowUpRight},
    {label:"Despesas operacionais",value:now.expenses,previous:previous.expenses,icon:ArrowDownLeft},
    {label:"Lucro líquido",value:now.profit,previous:previous.profit,icon:CircleDollarSign},
    {label:"Saldo disponível",value:now.balance,previous:previous.balance,icon:Wallet},
    {label:"Valores a receber",value:now.receivable,previous:previous.receivable,icon:CalendarClock},
    {label:"Valores a pagar",value:now.payable,previous:previous.payable,icon:CalendarClock},
  ];
  const charts=[
    {title:"Evolução mensal do faturamento",rows:monthlyBars("gross")},
    {title:"Evolução mensal do lucro",rows:monthlyBars("profit")},
    {title:"Receitas versus despesas",names:["Receitas","Despesas"] as [string,string],rows:monthly.map(row=>({label:ym(row.label),value:row.revenue,second:row.expenses}))},
    {title:"Despesas por categoria",rows:rank(groupRows(now.rows.filter(row=>row.entry.kind==="despesa"),row=>row.entry.category||"Sem categoria"),"expenses")},
    {title:"Receitas por plataforma",rows:rank(groupRows(now.rows.filter(row=>row.entry.kind==="receita"),row=>row.entry.platform||"Sem plataforma"),"revenue")},
    {title:"Rentabilidade por modalidade",rows:rank(groupRows(now.rows.filter(row=>row.entry.sport),row=>row.entry.sport),"profit")},
    {title:"Eventos mais lucrativos",rows:rank(groupRows(now.rows.filter(row=>row.entry.event_id),row=>e.get(row.entry.event_id!)??"Evento"),"profit")},
    {title:"Evolução do saldo financeiro",rows:balance},
    {title:"Comparação entre meses",names:["Período escolhido","Período anterior"] as [string,string],rows:previous.rows.length?comparison:[]},
    {title:"Evolução anual do negócio",names:["Receita","Lucro"] as [string,string],rows:yearly.map(row=>({label:row.label,value:row.revenue,second:row.profit}))},
  ];
  return <>
    <div className="fin-stats">
      {stats.map(item=><Stat key={item.label} label={item.label} value={money(item.value)} icon={item.icon} negative={item.value<0} comparison={old?spread(item.value,item.previous):null}/>)}
      <Stat label="Margem de lucro" value={percent(now.margin)} negative={now.margin!==null&&now.margin<0}/>
    </div>
    <section className="fin-card">
      <div className="fin-head"><h3>Gráficos detalhados</h3><label>Gráfico<select aria-label="Gráfico detalhado" value={chart} onChange={event=>setChart(Number(event.target.value))}>
        {charts.map((item,index)=><option key={item.title} value={index}>{item.title}</option>)}
      </select></label></div>
      <Bars key={chart} {...charts[chart]}/>
    </section>
    <section className="fin-card fin-block">
      <h3>Desempenho profissional</h3>
      <dl className="fin-summary">
        {[
          ["Faturamento médio por evento",measured(perf.avgGross)],["Lucro médio por evento",measured(perf.avgProfit)],["Despesa média por evento",measured(perf.avgExpense)],
          ["Lucro por hora",measured(perf.hourly)],["Receita média por foto",measured(perf.averageSale)],["Ticket médio",measured(perf.ticket)],
          ["Retorno sobre custos",percent(perf.roi)],["Modalidade mais lucrativa",perf.sport],["Cidade mais lucrativa",perf.city],
          ["Plataforma mais lucrativa",perf.platform],["Evento mais lucrativo",perf.event],["Melhor mês",perf.month?ym(perf.month):undefined],
        ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value??"Não informado"}</dd></div>)}
      </dl>
    </section>
    <PlatformSummary data={data} range={range} regime={regime}/>
  </>;
}

export function CashFlow({data,range}:{data:FinancialData;range:Range}){
  const [interval,setInterval]=useState<CashInterval>("mes");
  const flow=useMemo(()=>cashFlow(data,data.entries,range,interval),[data,range,interval]);
  const total=flow.rows.reduce((sum,row)=>({inflow:sum.inflow+row.inflow,outflow:sum.outflow+row.outflow,expectedIn:sum.expectedIn+row.expectedIn,expectedOut:sum.expectedOut+row.expectedOut}),{inflow:0,outflow:0,expectedIn:0,expectedOut:0});
  return <section className="fin-card fin-block">
    <div className="fin-section-head"><h3>Fluxo de caixa</h3><label>Agrupar por<select aria-label="Agrupar fluxo por" value={interval} onChange={event=>setInterval(event.target.value as CashInterval)}>
      {Object.entries(cashIntervals).map(([key,label])=><option key={key} value={key}>{label}</option>)}
    </select></label></div>
    <dl className="fin-summary">
      {[
        ["Saldo inicial",flow.opening],["Entradas realizadas",total.inflow],["Saídas realizadas",total.outflow],["Saldo final",flow.ending],
        ["Recebimentos previstos",total.expectedIn],["Pagamentos previstos",total.expectedOut],["Saldo projetado do período",flow.ending+total.expectedIn-total.expectedOut],
      ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{money(value as number)}</dd></div>)}
    </dl>
    <div className="fin-scroll fin-report-table"><table className="fin-table">
      <thead><tr><th>Período</th><th>Entradas realizadas</th><th>Saídas realizadas</th><th>Recebimentos previstos</th><th>Pagamentos previstos</th></tr></thead>
      <tbody>{flow.rows.map(row=><tr key={row.date}><td data-label="Período">{prettyDate(row.date,{dateStyle:"short"})}</td>
        <td data-label="Entradas realizadas">{money(row.inflow)}</td><td data-label="Saídas realizadas">{money(row.outflow)}</td><td data-label="Recebimentos previstos">{money(row.expectedIn)}</td><td data-label="Pagamentos previstos">{money(row.expectedOut)}</td></tr>)}</tbody>
    </table></div>
    {!flow.rows.length&&<p className="fin-empty">Sem movimentos ou previsões no período.</p>}
    <h4>Projeção a partir de hoje</h4>
    <dl className="fin-summary">{[30,60,90].map(days=><div key={days}><dt>{days} dias</dt><dd>{money(projection(data,days))}</dd></div>)}</dl>
  </section>;
}

function PlatformSummary({data,range,regime}:{data:FinancialData;range:Range;regime:Regime}){
  const revenue=movements(data.entries,data.payments,regime).filter(row=>row.entry.kind==="receita"&&row.entry.platform&&inRange(row.date,range));
  const overall=totals(movements(data.entries,data.payments,regime).filter(row=>inRange(row.date,range))).gross;
  const received=groupRows(movements(data.entries,data.payments,"caixa").filter(row=>row.entry.kind==="receita"&&inRange(row.date,range)),row=>row.entry.platform);
  return <section className="fin-card fin-block"><h3>Plataformas de fotografia</h3>
    {!revenue.length?<p className="fin-empty">Sem faturamento registrado por plataforma no período.</p>:groupRows(revenue,row=>row.entry.platform).map(group=>{
      const sales=data.events.filter(item=>item.platform===group.label&&inRange(item.event_date,range)).reduce((sum,item)=>({
        photos:sum.photos+(item.workflow.performance?.sold??0),orders:sum.orders+(item.workflow.performance?.orders??0),
      }),{photos:0,orders:0});
      const paid=received.find(item=>item.label===group.label)?.revenue??0;
      const pending=data.entries.filter(row=>row.kind==="receita"&&row.platform===group.label&&inRange(row.due,range)).reduce((sum,row)=>sum+remainingFor(row,data,range.until),0);
      return <details className="fin-platform-detail" key={group.label}><summary>{group.label} · {money(group.revenue)}</summary>
        <dl className="fin-summary">{[
          ["Faturamento",money(group.gross)],["Comissões e taxas",money(group.fees)],["Receita líquida",money(group.revenue)],
          ["Recebido",money(paid)],["Pendente",money(pending)],["Fotos vendidas",sales.photos],["Pedidos",sales.orders],
          ["Ticket médio",measured(ratio(group.gross,sales.orders))],["Participação",percent(ratio(group.gross,overall))],
        ].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        <Bars title="Evolução mensal" rows={groupRows(revenue.filter(row=>row.entry.platform===group.label),row=>metricsMonth(row.date)).sort((a,b)=>a.label.localeCompare(b.label)).map(row=>({label:ym(row.label),value:row.revenue}))}/>
      </details>;
    })}
  </section>;
}

function remainingFor(entry:FinancialData["entries"][number],data:FinancialData,until:string){
  if(entry.calendar_field||entry.state==="cancelado")return 0;
  return Math.max(0,net(entry)-data.payments.filter(payment=>payment.entry_id===entry.id&&payment.paid_on<=until).reduce((sum,payment)=>sum+payment.amount,0));
}
