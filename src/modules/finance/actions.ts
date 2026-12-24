"use server";

import { calendarToday } from "@/modules/calendar/dates";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { parseDate } from "@/modules/calendar/dates";
import { goalKinds, kinds, paymentTarget, pricingFields, recurrenceKinds, schedule } from "./model";

const route="/ferramentas/financeiro";
const bucket="finance-receipts";
const uid=z.string().uuid();
const optionalId=uid.nullable();
const date=z.string().refine(value=>!!parseDate(value));
const cents=z.number().int().min(0).max(9000000000000);
const text=(max:number)=>z.string().trim().max(max);
const name=(max:number)=>z.string().trim().min(1).max(max);
const attachment=z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/).nullable();
const hex=z.string().regex(/^#[a-f\d]{6}$/i);
type Result={ok:true}|{error:string};
const invalid={error:"Revise os campos do formulário."};
const unavailable={error:"Não foi possível concluir a operação. Confira os dados e tente novamente."};
function refresh(){ revalidatePath(route);revalidatePath("/ferramentas/calendario");revalidatePath("/painel"); }

const investment=z.object({purchase:date, resale:cents, warranty:text(120), depreciation:z.number().min(0).max(100)});
const entrySchema=z.object({
  id:optionalId, request:uid, kind:z.enum(Object.keys(kinds) as ["receita","despesa","investimento","transferencia"]),
  description:name(180),category:text(120),subcategory:text(120),gross:cents,fee:cents,
  competence:date,due:date,state:z.enum(["pendente","previsto","cancelado"]),method:text(100),
  platform:text(120),notes:text(3000),attachment,account_id:optionalId,to_account_id:optionalId,event_id:optionalId,
  recurrence:z.enum(Object.keys(recurrenceKinds) as ["nenhuma","semanal","mensal","trimestral","semestral","anual","parcelas"]),
  count:z.number().int().min(1).max(120),future:z.boolean(),details:investment.partial(),
}).superRefine((value,context)=>{
  if(value.fee>value.gross || (value.kind!=="receita"&&value.fee!==0))context.addIssue({code:"custom",message:"Comissão inválida."});
  if(value.kind==="transferencia"&&(!value.account_id||!value.to_account_id||value.account_id===value.to_account_id||value.event_id||value.recurrence!=="nenhuma"||value.state==="cancelado"||value.gross===0))context.addIssue({code:"custom",message:"Selecione contas diferentes e informe o valor."});
});

export async function saveEntry(raw:unknown):Promise<Result>{
  const user=await requireUser();
  const parsed=entrySchema.safeParse(raw);
  if(!parsed.success)return {error:parsed.error.issues[0]?.message==="Invalid input"?invalid.error:parsed.error.issues[0]?.code==="custom"?parsed.error.issues[0].message:invalid.error};
  const {id,request,recurrence,count,future,...fields}=parsed.data;
  if(fields.attachment&&!fields.attachment.startsWith(user.id+"/"))return invalid;
  const db=await createSupabase();
  if(id){
    if(future){
      const {data:updated,error}=await db.rpc("finance_edit_series",{
        item_id:id, patch:fields,
      });
      if(error||!updated)return {error:"Não foi possível alterar a série. Confira os valores já pagos e as novas datas."};
    }else{
      const {data,error}=await db.from("finance_entries").update(fields).eq("user_id",user.id).eq("id",id).select("id").maybeSingle();
      if(error||!data)return {error:"Não foi possível editar. Confira os vínculos e os valores já pagos."};
    }
  }else{
    const number=recurrence==="nenhuma"?1:count;
    if(recurrence==="parcelas"&&(number<2||fields.gross<number))return invalid;
    const amounts=schedule(fields.due,recurrence,number,fields.gross,fields.fee);
    const competence=schedule(fields.competence,recurrence,number,fields.gross,fields.fee);
    const rows=amounts.map((item,index)=>({
      ...fields,user_id:user.id,series:request,occurrence:index+1,occurrences:number,
      gross:item.gross,fee:item.fee,competence:competence[index].date,due:item.date,
    }));
    if(rows.some(row=>!parseDate(row.due)||!parseDate(row.competence)))return invalid;
    const {error}=await db.from("finance_entries").upsert(rows,{onConflict:"user_id,series,occurrence",ignoreDuplicates:true});
    if(error)return unavailable;
  }
  refresh();
  return {ok:true};
}

export async function deleteEntry(id:string):Promise<Result>{
  const user=await requireUser();if(!uid.safeParse(id).success)return invalid;
  const db=await createSupabase();
  const {data,error}=await db.from("finance_entries").delete().eq("id",id).eq("user_id",user.id).select("id").maybeSingle();
  if(error||!data)return unavailable;
  refresh();return {ok:true};
}

export async function editCalendarAmount(raw:unknown):Promise<Result>{
  await requireUser();
  const parsed=z.object({event:uid,field:z.string().regex(/^(earnings|fuel|food|lodging|extra:\d{1,2})$/),expected:cents,expected_fee:cents,amount:cents,commission:cents}).safeParse(raw);
  if(!parsed.success)return invalid;
  const db=await createSupabase();
  const {data,error}=await db.rpc("finance_edit_calendar",parsed.data);
  if(error||!data)return {error:"Revise os valores. O evento pode ter sido alterado em outra sessão ou ter baixas que precisam ser estornadas antes."};
  refresh();return {ok:true};
}

export async function savePayment(raw:unknown):Promise<Result>{
  const user=await requireUser();
  const parsed=z.object({id:uid,entry_id:uid.or(z.string().regex(/^[0-9a-f-]{36}:(earnings|fuel|food|lodging|extra:\d{1,2})$/)),account_id:optionalId,amount:cents.positive(),paid_on:date}).safeParse(raw);
  if(!parsed.success)return invalid;
  const db=await createSupabase();
  if(parsed.data.paid_on>calendarToday())return {error:"Informe uma data de pagamento ou recebimento até hoje."};
  const {data:existing}=await db.from("finance_payments").select("id").eq("user_id",user.id).eq("id",parsed.data.id).maybeSingle();
  if(existing)return {ok:true};
  const {error}=await db.from("finance_payments").insert({...parsed.data,...paymentTarget(parsed.data.entry_id),user_id:user.id});
  if(error&&error.code!=="23505")return {error:"Não foi possível registrar. Confira se o valor supera o saldo pendente."};
  refresh();return {ok:true};
}

export async function deletePayment(id:string):Promise<Result>{
  const user=await requireUser();if(!uid.safeParse(id).success)return invalid;
  const db=await createSupabase();
  const {data,error}=await db.from("finance_payments").delete().eq("id",id).eq("user_id",user.id).select("id").maybeSingle();
  if(error||!data)return unavailable;
  refresh();return {ok:true};
}

export async function saveAccount(raw:unknown):Promise<Result>{
  const user=await requireUser();
  const parsed=z.object({id:optionalId,name:name(100),institution:text(140),color:hex,
    opening:z.number().int().min(-9000000000000).max(9000000000000),opening_date:date}).safeParse(raw);
  if(!parsed.success)return invalid;
  const {id,...fields}=parsed.data;
  const db=await createSupabase();
  const mutation=id?db.from("finance_accounts").update(fields).eq("user_id",user.id).eq("id",id):db.from("finance_accounts").insert({...fields,user_id:user.id});
  const {data,error}=await mutation.select("id").maybeSingle();
  if(error||!data)return unavailable;
  refresh();return {ok:true};
}

const pricing=z.object(Object.fromEntries(Object.keys(pricingFields).map(key=>[key,z.number().min(0).max(key==="fee"?100:900000000).optional()])));
const settingSchemas={
  categoria:z.object({kind:z.enum(["receita","despesa","investimento"]),parent:text(120)}),
  plataforma:z.object({rate:z.number().min(0).max(100)}),
  meta:z.object({type:z.enum(Object.keys(goalKinds) as ["faturamento","lucro","despesas","reserva","equipamento","fotos"]),target:cents.positive(),from:date,until:date}).refine(value=>value.from<=value.until),
  simulacao:pricing,
};

export async function saveSetting(raw:unknown):Promise<Result>{
  const user=await requireUser();
  const parsed=z.object({id:optionalId,name:name(160),event_id:optionalId,kind:z.enum(["categoria","plataforma","meta","simulacao"]),details:z.unknown()}).safeParse(raw);
  if(!parsed.success)return invalid;
  const {id,details,...fields}=parsed.data;
  const extra=settingSchemas[fields.kind].safeParse(details);
  if(!extra.success)return invalid;
  const db=await createSupabase();
  const values={...fields,details:extra.data};
  const operation=id?db.from("finance_settings").update(values).eq("id",id).eq("user_id",user.id):db.from("finance_settings").insert({...values,user_id:user.id});
  const {data,error}=await operation.select("id").maybeSingle();
  if(error||!data)return unavailable;
  refresh();return {ok:true};
}

export async function removeSetting(id:string):Promise<Result>{
  const user=await requireUser();if(!uid.safeParse(id).success)return invalid;
  const db=await createSupabase();
  const {data,error}=await db.from("finance_settings").delete().eq("id",id).eq("user_id",user.id).select("id").maybeSingle();
  if(error||!data)return unavailable;
  refresh();return {ok:true};
}

export async function uploadReceipt(form:FormData):Promise<Result|{path:string}>{
  const user=await requireUser();
  const file=form.get("file");
  const types={"application/pdf":"pdf","image/jpeg":"jpg","image/png":"png","image/webp":"webp"} as const;
  if(!(file instanceof File)||!file.size||file.size>2500000||!Object.hasOwn(types,file.type))return {error:"Envie PDF, JPEG, PNG ou WebP de até 2,5 MB."};
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const signature=String.fromCharCode(...bytes);
  const extension=types[file.type as keyof typeof types];
  if(!(extension==="pdf"?signature.startsWith("%PDF-"):extension==="png"?bytes[0]===137&&signature.slice(1,4)==="PNG":extension==="jpg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:signature.startsWith("RIFF")&&signature.slice(8)==="WEBP"))return invalid;
  const db=await createSupabase(),path=`${user.id}/${randomUUID()}.${extension}`;
  const {error}=await db.storage.from(bucket).upload(path,file,{contentType:file.type});
  return error?unavailable:{path};
}
