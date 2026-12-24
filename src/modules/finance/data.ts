import "server-only";
import { createSupabase } from "@/lib/supabase/server";
import { calendarToday } from "@/modules/calendar/dates";
import type { Account, Entry, EventRef, FinancialData, PaymentRow, Setting } from "./model";
import { paymentFromRow } from "./model";

type DB=Awaited<ReturnType<typeof createSupabase>>;
export async function financeRows<T>(db:DB, table:string, columns:string, userId:string, order:string) {
  const rows:T[]=[];
  for(let start=0;;start+=500){
    const result=await db.from(table).select(columns).eq("user_id",userId).order(order).range(start,start+499).returns<T[]>();
    if(result.error)return {rows:[],error:result.error.code};
    rows.push(...result.data);
    if(result.data.length<500)return {rows,error:null};
  }
}

export async function loadFinance(userId:string):Promise<FinancialData|null>{
  const db=await createSupabase();
  const [entries,payments,accounts,events,settings,brand]=await Promise.all([
    financeRows<Entry>(db,"finance_ledger","*",userId,"id"),
    financeRows<PaymentRow>(db,"finance_payments","id,entry_id,event_id,calendar_field,account_id,amount,paid_on",userId,"id"),
    financeRows<Account>(db,"finance_accounts","id,name,institution,color,opening,opening_date",userId,"id"),
    financeRows<EventRef>(db,"calendar_events","id,title,event_date,sport,city,platform,workflow",userId,"id"),
    financeRows<Setting>(db,"finance_settings","id,kind,name,details,event_id,created_at",userId,"id"),
    db.from("art_identities").select("settings").eq("user_id",userId).maybeSingle(),
  ]);
  if([entries,payments,accounts,events,settings].some(result=>result.error))return null;
  const identity=brand.data?.settings;
  return {entries:entries.rows,payments:payments.rows.map(paymentFromRow),accounts:accounts.rows,events:events.rows,
    settings:settings.rows,brand:{name:typeof identity?.name==="string"?identity.name:"",logo:typeof identity?.logo==="string"&&identity.logo.startsWith(userId+"/")?identity.logo:""},today:calendarToday()};
}

type Linked = Pick<Entry,"event_id"|"kind"|"gross"|"fee"|"state">;
export async function linkedEventTotals(db:DB, userId:string) {
  const { rows, error }=await financeRows<Linked>(db,"finance_entries","event_id,kind,gross,fee,state",userId,"id");
  if (error) return null;
  const result=new Map<string,{earnings:number;fees:number;expenses:number}>();
  for(const row of rows){
    if(!row.event_id||row.state!=="pendente")continue;
    const sum=result.get(row.event_id)??{earnings:0,fees:0,expenses:0};
    if(row.kind==="receita"){sum.earnings+=row.gross;sum.fees+=row.fee;}
    if(row.kind==="despesa")sum.expenses+=row.gross;
    result.set(row.event_id,sum);
  }
  return result;
}
