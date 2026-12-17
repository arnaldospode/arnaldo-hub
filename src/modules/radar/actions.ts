"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { calendarToday } from "@/modules/calendar/dates";
import { discoverRegion } from "./discovery";
import { createSupabase } from "@/lib/supabase/server";
import { dateField, modalities, point, settingsFields, states, timeField, urlField, type RadarEvent } from "./model";

const path="/ferramentas/radar";
const calendar="/ferramentas/calendario";
const uid=z.uuid();
const line=(max:number)=>z.string().trim().max(max);
const required=(max:number)=>line(max).min(1);
const invalid={error:"Revise as informações e tente novamente."};
const failed={error:"Não foi possível salvar. Tente novamente."};
const suggestion=z.object({title:required(160),sport:z.enum(modalities),event_date:dateField,city:required(110),state:z.string().refine(value=>states.includes(value)),organizer:line(160),source_url:urlField,notes:line(2000)});
const fields=z.object({title:required(160),sport:required(120),event_date:dateField,event_time:timeField.or(z.literal("")),city:required(120),venue:line(160),notes:line(3000)});
export async function searchNearbyRadar(raw: unknown) {
  await requireUser();
  const origin = point.safeParse(raw);
  if (!origin.success) return { error: "Informe uma localização válida para buscar." };
  try {
    const result = await discoverRegion(origin.data, calendarToday());
    if (!result.covered) return { message: "A busca ao vivo ainda não tem fontes cadastradas para esta região. Os eventos já no catálogo continuam disponíveis.", events: [] };
    if (!result.available) return { error: "As fontes desta região estão indisponíveis agora. Tente novamente mais tarde." };
    if (result.catalogUpdated) {
      revalidatePath(path);
      revalidatePath("/painel");
    }
    const count = result.events.length;
    return {
      message: count ? `${count} ${count === 1 ? "evento verificado encontrado" : "eventos verificados encontrados"} nas fontes consultadas.` :
        "Nenhum novo resultado com localização confirmada em até 100 km nas fontes consultadas. Veja abaixo os eventos já no catálogo.",
      events: result.events,
    };
  } catch {
    return { error: "Não foi possível pesquisar as fontes desta região. Tente novamente mais tarde." };
  }
}

export async function favoriteEvent(id:string,on:boolean){
  const user=await requireUser();
  if(!uid.safeParse(id).success||typeof on!=="boolean")return invalid;
  const db=await createSupabase();
  const {error}=on?await db.from("radar_favorites").upsert({user_id:user.id,event_id:id},{ignoreDuplicates:true}):
    await db.from("radar_favorites").delete().eq("user_id",user.id).eq("event_id",id);
  if(error)return failed;
  revalidatePath(path);
  return {message:on?"Evento favoritado.":"Evento removido dos favoritos."};
}
export async function saveRadarSettings(raw:unknown){
  const user=await requireUser();
  const settings=settingsFields.safeParse(raw);
  if(!settings.success)return invalid;
  const db=await createSupabase();
  const {error}=await db.from("radar_profiles").upsert({user_id:user.id,settings:settings.data});
  if(error)return failed;
  revalidatePath(path);
  revalidatePath("/painel");
  return {message:"Preferências salvas."};
}
export async function submitRadar(form:FormData,eventId?:string){
  const user=await requireUser();
  const input=eventId?z.object({notes:required(2000),source_url:urlField.or(z.literal(""))}).safeParse(Object.fromEntries(form)):
    suggestion.safeParse(Object.fromEntries(form));
  if(!input.success||(eventId&&!uid.safeParse(eventId).success))return invalid;
  const db=await createSupabase();
  const {error}=await db.from("radar_submissions").insert({user_id:user.id,event_id:eventId??null,kind:eventId?"correcao":"sugestao",details:input.data});
  if(error)return failed;
  revalidatePath(path);
  return {message:"Enviado para revisão."};
}
export async function importRadar(id:string,form:FormData){
  await requireUser();
  const draft=fields.safeParse(Object.fromEntries(form));
  if(!draft.success||!uid.safeParse(id).success)return invalid;
  const db=await createSupabase();
  const {data:event}=await db.from("radar_events").select("source_url,registration_url").eq("id",id).eq("published",true).maybeSingle<Pick<RadarEvent,"source_url"|"registration_url">>();
  if(!event)return {error:"O anúncio não está disponível."};
  const links=[];
  if(urlField.safeParse(event.source_url).success)links.push({kind:"outro",title:"Fonte original",url:event.source_url});
  if(urlField.safeParse(event.registration_url).success)links.push({kind:"inscricao",title:"Inscrição",url:event.registration_url});
  const {data,error}=await db.rpc("radar_import",{event_key:id,draft:{...draft.data,event_time:draft.data.event_time||null,workflow:{links}}});
  if(error||typeof data!=="string")return {error:"Não foi possível importar. Confira se o anúncio continua disponível."};
  const location=await db.from("calendar_events").select("event_date").eq("id",data).single();
  revalidatePath(calendar);
  revalidatePath("/painel");
  return {message:"Compromisso disponível no Calendário.",href:calendar+"?data="+(location.data?.event_date??draft.data.event_date)+"&evento="+data+"&aba=geral"};
}

export async function publishRadar(form:FormData){
  const user=await requireUser();
  if(user.app_metadata?.radar_admin!==true)return {error:"Acesso administrativo necessário."};
  const raw=Object.fromEntries(form);
  const input=suggestion.extend({
    confidence:z.enum(["oficial","secundaria","conflito","adiado","cancelado"]),
    event_time:timeField.or(z.literal("")),
    venue:line(160), registration_url:urlField.or(z.literal("")),
    commercial_email:z.email().max(254).or(z.literal("")),
    whatsapp:z.string().regex(/^(?:[0-9]{10,15})?$/),
    latitude:z.string(),longitude:z.string(),
    announcement_date:dateField.or(z.literal("")),
    participants:z.string().regex(/^\d{0,8}$/),
    registration_open:z.enum(["","sim","nao"]),
  }).safeParse(raw);
  if(!input.success)return invalid;
  const {event_time,registration_url,commercial_email,whatsapp,latitude,longitude,participants,announcement_date,registration_open,...event}=input.data;
  const coordinate=(value:string,max:number)=>value.trim()===""?null:/^-?\d+(?:[.,]\d+)?$/.test(value.trim())&&Math.abs(Number(value.replace(",",".")))<=max?Number(value.replace(",",".")):NaN;
  const lat=coordinate(latitude,90),lng=coordinate(longitude,180);
  if(Number.isNaN(lat)||Number.isNaN(lng)||(lat===null)!==(lng===null))return {error:"Informe ambas as coordenadas válidas ou deixe ambas em branco."};
  const db=await createSupabase();
  const {error}=await db.from("radar_events").insert({...event,event_time:event_time||null,registration_url:registration_url||null,commercial_email:commercial_email||null,whatsapp:whatsapp||null,latitude:lat,longitude:lng,participants:participants?Number(participants):null,announcement_date:announcement_date||null,registration_open:registration_open===""?null:registration_open==="sim",published:true,verified_at:new Date().toISOString()});
  if(error?.code==="23505")return {error:"Já existe um anúncio com o mesmo nome, modalidade, data e localidade."};
  if(error)return failed;
  revalidatePath(path);
  return {message:"Anúncio verificado publicado."};
}
