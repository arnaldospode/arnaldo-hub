import { z } from "zod";
import { dateKey, parseDate, shiftDays } from "@/modules/calendar/dates";

export const modalities = ["Corrida de rua","Corrida de trilha","Maratona","Meia maratona","Caminhada","Futebol de campo","Futebol 7","Futsal","Vôlei","Vôlei de praia","Beach tennis","Tênis","Ciclismo","Mountain bike","Triatlo","CrossFit","Basquete","Handebol","Natação","Artes marciais","Motocross","Automobilismo","Rodeios e esportes equestres","Outras modalidades"] as const;
export const regions = { Norte:["AC","AM","AP","PA","RO","RR","TO"], Nordeste:["AL","BA","CE","MA","PB","PE","PI","RN","SE"], "Centro-Oeste":["DF","GO","MT","MS"], Sudeste:["ES","MG","RJ","SP"], Sul:["PR","RS","SC"] };
export const states = Object.values(regions).flat().sort();
export const confidence = {pendente:"Aguardando verificação",oficial:"Fonte oficial",secundaria:"Fonte secundária",conflito:"Informações conflitantes",adiado:"Adiado",cancelado:"Cancelado"} as const;
export const orderNames={date:"Data",distance:"Distância",sport:"Modalidade",relevance:"Relevância",discovered:"Mais recentes"} as const;
export const dateField=z.string().refine(value=>parseDate(value)!==null);
export const timeField=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const urlField=z.url({protocol:/^https?$/}).max(1500).refine(value=>{
  const url=new URL(value);
  return !url.username&&!url.password;
});
export const point=z.object({lat:z.number().min(-90).max(90),lng:z.number().min(-180).max(180)});
export const filterFields=z.object({
  query:z.string().max(160), city:z.string().max(120), state:z.string().max(2), region:z.string().max(20),
  sports:z.array(z.enum(modalities)).max(modalities.length), from:dateField.or(z.literal("")), until:dateField.or(z.literal("")),
  weekday:z.string().regex(/^[0-6]?$/), shift:z.enum(["","day","night"]), organizer:z.string().max(160),
  radius:z.number().min(0).max(5000), recent:z.boolean(), favorite:z.boolean(), official:z.boolean(),
  open:z.boolean(), contact:z.boolean(), participants:z.boolean(), order:z.enum(["date","distance","sport","relevance","discovered"]),
}).refine(value=>!value.from||!value.until||value.from<=value.until);
export type Filters=z.infer<typeof filterFields>;
export const defaultFilters:Filters={query:"",city:"",state:"",region:"",sports:[],from:"",until:"",weekday:"",shift:"",organizer:"",radius:0,recent:false,favorite:false,official:false,open:false,contact:false,participants:false,order:"date"};
export const settingsFields=z.object({ origin:point.nullable(), location:z.string().max(160), sports:z.array(z.enum(modalities)).max(modalities.length).default([]), saved:z.array(z.object({name:z.string().trim().min(1).max(60), filters:filterFields})).max(10) });
export type Settings=z.infer<typeof settingsFields>;
export const defaultSettings:Settings={origin:null,location:"",sports:[],saved:[]};
export type RadarEvent={
  id:string; title:string; sport:string; event_date:string; event_time:string|null; city:string; state:string;
  venue:string; organizer:string; source_url:string; registration_url:string|null; commercial_email:string|null; whatsapp:string|null;
  participants:number|null; announcement_date:string|null; discovered_at:string; verified_at:string|null; confidence:keyof typeof confidence;
  registration_open:boolean|null; notes:string; latitude:number|null; longitude:number|null;
};
export type Submission={id:string; kind:"sugestao"|"correcao"; details:Record<string,unknown>; created_at:string; reviewed_at:string|null};
type Point=z.infer<typeof point>;
const normalize=(value:string)=>value.normalize("NFD").replace(/\p{Diacritic}/gu,"").toLocaleLowerCase("pt-BR");
export const safeUrl=(value:string|null)=>urlField.safeParse(value).data;
export function distance(from:Point|null,event:Pick<RadarEvent,"latitude"|"longitude">) {
  if(!from||event.latitude===null||event.longitude===null)return null;
  const rad=Math.PI/180;
  const dLat=(event.latitude-from.lat)*rad;
  const dLng=(event.longitude-from.lng)*rad;
  const value=Math.sin(dLat/2)**2+Math.cos(from.lat*rad)*Math.cos(event.latitude*rad)*Math.sin(dLng/2)**2;
  return 12742*Math.asin(Math.sqrt(Math.min(1,Math.max(0,value))));
}
export function selectEvents(events:RadarEvent[],filters:Filters,settings:Settings,favorites:Set<string>,today:string,history=false){
  const since=dateKey(shiftDays(parseDate(today)!, -7));
  const region=regions[filters.region as keyof typeof regions];
  const matches=(value:string,query:string)=>normalize(value).includes(normalize(query.trim()));
  return events.flatMap(event=>{
    const km=distance(settings.origin,event);
    const favorite=favorites.has(event.id);
    const announced=event.announcement_date;
    const recent=Boolean(announced&&announced>=since&&announced<=today);
    const hasContact=Boolean(event.commercial_email||event.whatsapp);
    if((history?event.event_date>=today:event.event_date<today)||
      !matches([event.title,event.sport,event.city,event.organizer].join(" "),filters.query)||
      !matches(event.city,filters.city)||!matches(event.organizer,filters.organizer)||
      (filters.sports.length&&!filters.sports.some(sport=>sport===event.sport))||
      (filters.state&&filters.state!==event.state)||(region&&!region.includes(event.state))||
      (filters.from&&event.event_date<filters.from)||(filters.until&&event.event_date>filters.until)||
      (filters.weekday&&Number(filters.weekday)!==parseDate(event.event_date)?.getUTCDay())||
      (filters.shift&&(!event.event_time||(filters.shift==="night")!==(event.event_time.slice(0,2)>="18"||event.event_time.slice(0,2)<"06")))||
      (filters.radius>0&&(km===null||km>filters.radius))||
      (filters.recent&&!recent)||(filters.favorite&&!favorite)||(filters.official&&event.confidence!=="oficial")||
      (filters.open&&event.registration_open!==true)||(filters.contact&&!hasContact)||(filters.participants&&event.participants===null))return [];
    return [{event,km,recent,favorite,soon:event.event_date<=dateKey(shiftDays(parseDate(today)!,7))&&!history}];
  }).sort((a,b)=>{
    switch(filters.order){
      case "distance": return (a.km??Infinity)-(b.km??Infinity)||a.event.event_date.localeCompare(b.event.event_date);
      case "sport": return a.event.sport.localeCompare(b.event.sport,"pt-BR");
      case "relevance": return Number(b.event.confidence==="oficial")-Number(a.event.confidence==="oficial")||Number(b.recent)-Number(a.recent)||a.event.event_date.localeCompare(b.event.event_date);
      case "discovered": return b.event.discovered_at.localeCompare(a.event.discovered_at);
      default: return history?b.event.event_date.localeCompare(a.event.event_date):a.event.event_date.localeCompare(b.event.event_date);
    }
  });
}

export const suggestionRadius = 100;

export function suggestEvents(events:RadarEvent[],filters:Filters,settings:Settings,favorites:Set<string>,today:string){
  if(!settings.origin)return [];
  const eligible=events.filter(event=>event.confidence!=="adiado"&&event.confidence!=="cancelado");
  return selectEvents(eligible,{...filters,sports:filters.sports.length ? filters.sports : settings.sports,radius:suggestionRadius,order:"distance"},settings,favorites,today);
}
