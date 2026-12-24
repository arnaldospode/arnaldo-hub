import { dateKey, monthStart, shiftDays, shiftMonths, weekStart } from "@/modules/calendar/dates";
import { cashBalance, day, inRange, movements, paidIndex, ratio, remaining, totals, type Entry, type FinancialData, type Movement, type Range, type Regime } from "@/modules/finance/model";

export const metricsMonth=(date:string)=>date.slice(0,7);
export type Group = {label:string;gross:number;revenue:number;expenses:number;profit:number;investments:number;fees:number};
export function groupRows(rows:Movement[], key:(row:Movement)=>string):Group[]{
  const groups=new Map<string,Movement[]>();
  for(const row of rows){
    const label=key(row),bucket=groups.get(label)??[];
    bucket.push(row);groups.set(label,bucket);
  }
  return [...groups].map(([label,items])=>({label,...totals(items)}));
}
export const projection = (data:FinancialData, days:number) => {
  const until=dateKey(shiftDays(day(data.today),days));
  const paid=paidIndex(data.payments);
  const amounts=data.entries.filter(entry=>inRange(entry.due,{from:data.today,until}));
  const change=amounts.reduce((sum,entry)=>sum+(entry.kind==="receita"?1:-1)*remaining(entry,paid.get(entry.id)??[]),0);
  return cashBalance(data.accounts,data.entries,data.payments,data.today)+change;
};

export function dashboardMetrics(data:FinancialData, entries:Entry[], range:Range, regime:Regime){
  const scoped=movements(entries,data.payments,regime).filter(row=>inRange(row.date,range));
  const result=totals(scoped);
  const index=paidIndex(data.payments.filter(payment=>payment.paid_on<=range.until));
  let receivable=0,payable=0;
  for(const entry of entries){
    if(!inRange(entry.due,range))continue;
    if(entry.kind==="receita")receivable+=remaining(entry,index.get(entry.id)??[]);
    if(entry.kind==="despesa"||entry.kind==="investimento")payable+=remaining(entry,index.get(entry.id)??[]);
  }
  return {rows:scoped,...result,receivable,payable,balance:cashBalance(data.accounts,entries,data.payments,range.until)};
}

// Explains how the net revenue is composed and what other screens leave out.
export function revenueBreakdown(rows:Movement[]){
  const {gross,fees,revenue}=totals(rows);
  const unlinked=totals(rows.filter(row=>!row.entry.event_id)).revenue;
  return {gross,fees,revenue,unlinked};
}

// Average net revenue of the last 12 closed months. A shorter history counts from its first month with revenue.
export function monthlyAverage(data:FinancialData, regime:Regime){
  const current=monthStart(day(data.today)),until=dateKey(shiftDays(current,-1));
  const from=dateKey(shiftMonths(current,-12));
  const rows=movements(data.entries,data.payments,regime).filter(row=>row.entry.kind==="receita"&&row.date<=until);
  const first=rows.reduce((min,row)=>row.date<min?row.date:min,until);
  if(!rows.length)return null;
  let months=0;
  for(let cursor=current;months<12&&dateKey(shiftMonths(cursor,-1)).slice(0,7)>=first.slice(0,7);cursor=shiftMonths(cursor,-1))months++;
  const revenue=rows.filter(row=>row.date>=from).reduce((sum,row)=>sum+row.value,0);
  return {value:Math.round(revenue/months),months};
}

export function professionalMetrics(data:FinancialData,rows:Movement[],range:Range){
  const eventMap=new Map(data.events.map(event=>[event.id,event]));
  const groupedEvents=groupRows(rows.filter(row=>row.entry.event_id),row=>eventMap.get(row.entry.event_id!)?.title??row.entry.event_id!);
  const ids=new Set(rows.flatMap(row=>row.entry.event_id?[row.entry.event_id]:[]));
  const events=data.events.filter(event=>ids.has(event.id));
  const matched=data.events.filter(event=>inRange(event.event_date,range));
  const gross=totals(rows);
  const eventTotals=totals(rows.filter(row=>row.entry.event_id));
  const hours=events.reduce((sum,event)=>sum+(event.workflow.performance?.coverage??0)+(event.workflow.performance?.editing??0)+(event.workflow.performance?.travel??0),0);
  const sales=matched.reduce((sum,event)=>sum+(event.workflow.performance?.sold??0),0);
  const orders=matched.reduce((sum,event)=>sum+(event.workflow.performance?.orders??0),0);
  const photoSales=totals(rows.filter(row=>row.entry.kind==="receita"&&(row.entry.category==="Venda de fotografias"||row.entry.category==="Venda direta")));
  function best(groups:Group[]){return [...groups].sort((a,b)=>b.profit-a.profit)[0]?.label;}
  return {
    avgGross:ratio(eventTotals.gross,events.length),avgProfit:ratio(eventTotals.profit,events.length),
    avgExpense:ratio(eventTotals.expenses,events.length),hourly:ratio(eventTotals.profit,hours),
    averageSale:ratio(photoSales.revenue,sales),ticket:ratio(photoSales.gross,orders),
    margin:gross.margin,roi:gross.roi,sales,orders,hours,
    sport:best(groupRows(rows.filter(row=>row.entry.sport),row=>row.entry.sport)),
    city:best(groupRows(rows.filter(row=>row.entry.city),row=>row.entry.city)),
    platform:best(groupRows(rows.filter(row=>row.entry.platform),row=>row.entry.platform)),
    event:best(groupedEvents),month:best(groupRows(rows,row=>metricsMonth(row.date))),
  };
}

export const cashIntervals={dia:"Dia",semana:"Semana",mes:"Mês",ano:"Ano"} as const;
export type CashInterval=keyof typeof cashIntervals;
export function cashKey(date:string,interval:CashInterval){
  if(interval==="semana")return dateKey(weekStart(day(date)));
  if(interval==="mes")return dateKey(monthStart(day(date)));
  return interval==="ano"?date.slice(0,4)+"-01-01":date;
}

export function cashFlow(data:FinancialData,entries:Entry[],range:Range,interval:CashInterval){
  const cash=movements(entries,data.payments,"caixa").filter(row=>inRange(row.date,range));
  const settled=groupRows(cash,row=>cashKey(row.date,interval));
  const paid=paidIndex(data.payments);
  const forecast=new Map<string,{inflow:number;outflow:number}>();
  for(const entry of entries){
    if(!inRange(entry.due,range))continue;
    const amount=remaining(entry,paid.get(entry.id)??[]);
    if(!amount)continue;
    const key=cashKey(entry.due,interval),group=forecast.get(key)??{inflow:0,outflow:0};
    if(entry.kind==="receita")group.inflow+=amount;
    else group.outflow+=amount;
    forecast.set(key,group);
  }
  const opening=cashBalance(data.accounts,entries,data.payments,dateKey(shiftDays(day(range.from),-1)));
  const ending=cashBalance(data.accounts,entries,data.payments,range.until);
  const keys=[...new Set([...settled.map(row=>row.label),...forecast.keys()])].sort();
  return {opening,ending,rows:keys.map(key=>{
    const line=settled.find(row=>row.label===key),next=forecast.get(key);
    return {date:key,inflow:line?.revenue??0,outflow:(line?.expenses??0)+(line?.investments??0),expectedIn:next?.inflow??0,expectedOut:next?.outflow??0};
  })};
}
