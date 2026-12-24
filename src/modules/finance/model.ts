import { calendarToday, dateKey, monthStart, shiftDays, shiftMonths, weekStart } from "@/modules/calendar/dates";

export const kinds = { receita:"Receita", despesa:"Despesa", investimento:"Investimento", transferencia:"Transferência" } as const;
export type Kind=keyof typeof kinds;
export type EntryState="previsto"|"pendente"|"cancelado";
export type Regime="competencia"|"caixa";
export type Entry = {
  id:string; kind:Kind; description:string; category:string; subcategory:string; gross:number; fee:number;
  competence:string; due:string; state:EntryState; method:string; platform:string; notes:string; attachment:string|null;
  account_id:string|null; to_account_id:string|null; event_id:string|null; series:string|null; occurrence:number; occurrences:number;
  calendar_field:string|null; sport:string; city:string; details:Record<string,unknown>;
};
export type Payment={id:string;entry_id:string;account_id:string|null;amount:number;paid_on:string};
export type Account={id:string;name:string;institution:string;color:string;opening:number;opening_date:string};
export type EventRef={id:string;title:string;event_date:string;sport:string;city:string;platform:string;workflow:{performance?:{sold?:number;orders?:number;coverage?:number;editing?:number;travel?:number}}};
export type SettingKind="categoria"|"plataforma"|"meta"|"simulacao";
export type Setting={id:string;kind:SettingKind;name:string;event_id:string|null;details:Record<string,unknown>;created_at:string};
export type FinancialData={entries:Entry[];payments:Payment[];accounts:Account[];events:EventRef[];settings:Setting[];brand:{name:string;logo:string};today:string};
export type Range={from:string;until:string};

export const periods = {
  hoje:"Hoje", semana:"Esta semana", mes:"Este mês", mesAnterior:"Mês anterior", dias30:"Últimos 30 dias",
  dias90:"Últimos 90 dias", ano:"Este ano", anoAnterior:"Ano anterior", personalizado:"Personalizado",
} as const;
export type Period=keyof typeof periods;

export const defaults={
  receita:["Venda de fotografias","Cobertura fotográfica contratada","Venda direta","Ensaios fotográficos","Patrocínios","Serviços de edição","Produção de conteúdo","Venda de equipamentos","Outras receitas"],
  despesa:["Combustível","Alimentação","Hospedagem","Pedágios","Estacionamento","Transporte","Compra de câmeras","Compra de lentes","Cartões de memória","Baterias","Acessórios","Computadores","Armazenamento","Manutenção de equipamentos","Seguro de equipamentos","Assinatura Adobe","Assinatura ChatGPT","Hospedagem de sites","Domínios","Marketing e publicidade","Pagamento de fotógrafos auxiliares","Impostos","Contabilidade","Inscrições e credenciamentos","Outras despesas"],
  investimento:["Câmeras","Lentes","Computadores","Monitores","Acessórios","Equipamentos de armazenamento","Outros investimentos"],
  transferencia:[],
} as const;
export const goalKinds = {
  faturamento:"Faturamento", lucro:"Lucro", despesas:"Limite de despesas", reserva:"Reserva financeira", equipamento:"Compra de equipamentos", fotos:"Fotografias vendidas",
} as const;
export const recurrenceKinds = { nenhuma:"Único", semanal:"Semanal", mensal:"Mensal", trimestral:"Trimestral", semestral:"Semestral", anual:"Anual", parcelas:"Parcelado" } as const;
export type Recurrence=keyof typeof recurrenceKinds;
export const methods=["Pix","Transferência","Cartão de crédito","Cartão de débito","Boleto","Dinheiro","Outro"];

export function parseCents(input:string, signed=false):number|null {
  const match=input.trim().match(/^(-?)(\d{1,11})(?:[,.](\d{1,2}))?$/);
  if(!match||(!signed&&match[1]))return null;
  const amount=Number(match[2])*100+Number((match[3]??"").padEnd(2,"0"));
  return amount<=9000000000000 ? (match[1]?-amount:amount):null;
}
export const inputMoney=(value:number)=> (value/100).toFixed(2).replace(".",",");
export const ratio=(a:number,b:number)=> b===0?null:a/b;
export const net=(entry:Entry)=>entry.gross-entry.fee;
export const inRange=(date:string,range:Range)=>date>=range.from&&date<=range.until;
export const day=(value:string)=>new Date(value+"T00:00:00Z");

export function periodRange(period:Period,today=calendarToday()):Range {
  const date=day(today),month=monthStart(date),year=date.getUTCFullYear();
  switch(period){
    case "hoje":return {from:today,until:today};
    case "semana":return {from:dateKey(weekStart(date)),until:dateKey(shiftDays(weekStart(date),6))};
    case "mesAnterior":return {from:dateKey(shiftMonths(month,-1)),until:dateKey(shiftDays(month,-1))};
    case "dias30":return {from:dateKey(shiftDays(date,-29)),until:today};
    case "dias90":return {from:dateKey(shiftDays(date,-89)),until:today};
    case "ano":return {from:`${year}-01-01`,until:`${year}-12-31`};
    case "anoAnterior":return {from:`${year-1}-01-01`,until:`${year-1}-12-31`};
    default:return {from:dateKey(month),until:dateKey(shiftDays(shiftMonths(month,1),-1))};
  }
}

export function previousRange(range:Range,period:Period):Range {
  if(period==="mes"||period==="mesAnterior") return periodRange("mesAnterior",range.from);
  if(period==="ano"||period==="anoAnterior") return periodRange("anoAnterior",range.from);
  const length=Math.round((day(range.until).getTime()-day(range.from).getTime())/86400000)+1;
  return {from:dateKey(shiftDays(day(range.from),-Math.max(1,length))),until:dateKey(shiftDays(day(range.from),-1))};
}

export function schedule(first:string, recurrence:Recurrence,count:number,amount:number,fee:number){
  const months={mensal:1,trimestral:3,semestral:6,anual:12,parcelas:1,nenhuma:0,semanal:0};
  const divide=(value:number,index:number)=>Math.floor(value/count)+Number(index<value%count);
  return Array.from({length:count},(_,i)=>({
    date:dateKey(recurrence==="semanal"?shiftDays(day(first),i*7):shiftMonths(day(first),i*months[recurrence])),
    gross:recurrence==="parcelas"?divide(amount,i):amount,
    fee:recurrence==="parcelas"?divide(fee,i):fee,
  }));
}

// Payments of amounts typed in the Calendar use the ledger id "<event>:<field>".
export type PaymentRow=Omit<Payment,"entry_id">&{entry_id:string|null;event_id:string|null;calendar_field:string|null};
export const paymentFromRow=({event_id,calendar_field,...row}:PaymentRow):Payment=>({...row,entry_id:row.entry_id??`${event_id}:${calendar_field}`});
export function paymentTarget(entryId:string){
  const [id,...field]=entryId.split(":");
  return field.length?{entry_id:null,event_id:id,calendar_field:field.join(":")}:{entry_id:id,event_id:null,calendar_field:null};
}

export function paidIndex(payments:Payment[]){
  const index=new Map<string,Payment[]>();
  for(const p of payments){const group=index.get(p.entry_id)??[];group.push(p);index.set(p.entry_id,group);}
  return index;
}
export function settled(entry:Entry,payments:Payment[]){
  return payments.reduce((sum,p)=>sum+p.amount,0);
}
export function remaining(entry:Entry,payments:Payment[]){
  return entry.state==="cancelado"||entry.kind==="transferencia" ? 0:Math.max(0,net(entry)-settled(entry,payments));
}
export function statusLabel(entry:Entry,payments:Payment[],today:string){
  if(entry.state==="cancelado")return "Cancelado";
  if(entry.kind==="transferencia")return entry.due<=today?"Transferido":"Previsto";
  const paid=settled(entry,payments);
  if(remaining(entry,payments)===0)return entry.kind==="receita"?"Recebido":"Pago";
  if(paid>0)return entry.kind==="receita"?"Parcialmente recebido":"Parcialmente pago";
  if(entry.calendar_field)return entry.kind==="receita"?"A receber":"A pagar";
  return entry.due<today?"Atrasado":entry.state==="previsto"?"Previsto":"Pendente";
}

export type Movement={entry:Entry;date:string;gross:number;fee:number;value:number;account:string|null};
export function movements(entries:Entry[],payments:Payment[],regime:Regime):Movement[]{
  const index=paidIndex(payments);
  return entries.flatMap(entry=>{
    if(entry.state==="cancelado"||entry.kind==="transferencia")return [];
    if(regime==="competencia"){
      if(entry.state==="previsto")return [];
      return [{entry,date:entry.competence,gross:entry.gross,fee:entry.fee,value:net(entry),account:entry.account_id}];
    }
    let cumulative=0, allocatedFee=0;
    return [...(index.get(entry.id)??[])].sort((a,b)=>a.paid_on.localeCompare(b.paid_on)||a.id.localeCompare(b.id)).map(payment=>{
      cumulative+=payment.amount;
      const total=net(entry);
      const feeAtPayment=total ? Number((BigInt(cumulative)*BigInt(entry.fee)+BigInt(Math.floor(total/2)))/BigInt(total)):0;
      const fee=feeAtPayment-allocatedFee;
      allocatedFee=feeAtPayment;
      return {entry,date:payment.paid_on,gross:payment.amount+fee,fee,value:payment.amount,account:payment.account_id??entry.account_id};
    });
  });
}

export function totals(rows:Movement[]){
  let gross=0,fees=0,revenue=0,expenses=0,investments=0;
  for(const row of rows){
    if(row.entry.kind==="receita"){gross+=row.gross;fees+=row.fee;revenue+=row.value;}
    if(row.entry.kind==="despesa")expenses+=row.value;
    if(row.entry.kind==="investimento")investments+=row.value;
  }
  return {gross,fees,revenue,expenses,investments,profit:revenue-expenses,margin:ratio(revenue-expenses,gross),roi:ratio(revenue-expenses,expenses+fees)};
}

export function cashBalance(accounts:Account[],entries:Entry[],payments:Payment[],date:string,account?:string){
  const balances=accounts.filter(item=>(!account||item.id===account)&&item.opening_date<=date).reduce((sum,item)=>sum+item.opening,0);
  const cash=movements(entries,payments,"caixa").filter(row=>row.date<=date&&(!account||row.account===account));
  const income=totals(cash);
  let transfer=0;
  if(account) for(const row of entries){
    if(row.kind!=="transferencia"||row.due>date)continue;
    if(row.account_id===account)transfer-=row.gross;
    if(row.to_account_id===account)transfer+=row.gross;
  }
  return balances+income.revenue-income.expenses-income.investments+transfer;
}

export const pricingFields={
  distance:"Distância total (km)", consumption:"Consumo (km/L)", fuelPrice:"Combustível (R$/L)",
  toll:"Pedágios (R$)",food:"Alimentação (R$)", lodging:"Hospedagem (R$)",assistants:"Auxiliares (R$)",
  extras:"Outras despesas (R$)",hours:"Horas de trabalho",price:"Venda por foto (R$)",fee:"Comissão (%)",desired:"Lucro desejado (R$)",
} as const;
export type Pricing=Partial<Record<keyof typeof pricingFields,number>>;
export function priceCoverage(p:Pricing){
  const fuel=(p.consumption??0)>0?(p.distance??0)/(p.consumption??1)*(p.fuelPrice??0):null;
  const cost=(fuel??0)+(p.toll??0)+(p.food??0)+(p.lodging??0)+(p.assistants??0)+(p.extras??0);
  const perPhoto=(p.price??0)*(1-(p.fee??0)/100);
  const breakEven=perPhoto>0?Math.ceil(cost/perPhoto):null;
  const target=perPhoto>0?Math.ceil((cost+(p.desired??0))/perPhoto):null;
  const profit=target===null?null:target*perPhoto-cost;
  return {fuel,cost,perPhoto,breakEven,target,gross:target===null?null:target*(p.price??0),profit,perHour:profit===null?null:ratio(profit,p.hours??0)};
}
