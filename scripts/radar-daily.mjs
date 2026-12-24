import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { z } from "zod";

const sports = ["Corrida de rua", "Futebol de campo", "Futsal"];
const states = { RS: "RS", "Rio Grande do Sul": "RS" };
const https = z.url({protocol:/^https$/}).max(1500).refine(value => {
  const url = new URL(value);
  return !url.username && !url.password && (!url.port || url.port === "443");
});
const sourceList = z.array(z.object({
  key: z.string().regex(/^[a-z0-9-]{1,60}$/),
  url: https,
  sport: z.enum(sports),
})).min(1).max(16).refine(sources => new Set(sources.map(source => source.key)).size === sources.length);
const day = /^\d{4}-\d{2}-\d{2}$/;
const time = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const records = value => Array.isArray(value) ? value : [value];
const str = value => typeof value === "string" ? value.trim() : "";
const limited = (value, max) => str(value).slice(0, max);
const type = (item, value) => records(item?.["@type"]).some(kind => kind === value || kind === "https://schema.org/"+value);
const validDate = date => day.test(date) && new Date(date+"T00:00:00Z").toJSON()?.slice(0,10) === date;

function* nodes(payload, depth = 0) {
  if (depth > 5) return;
  for (const item of records(payload)) {
    if (!item || typeof item !== "object") continue;
    if (type(item,"SportsEvent") || type(item,"Event")) yield item;
    for (const key of ["@graph","mainEntity","itemListElement","item","subEvent"]) {
      if (item[key]) yield* nodes(item[key], depth+1);
    }
  }
}

function documents(text) {
  if (/^\s*[\[{]/.test(text)) return [JSON.parse(text)];
  return [...text.matchAll(/<script\b[^>]*\btype\s*=\s*(['"])application\/ld\+json\1[^>]*>([\s\S]*?)<\/script\s*>/gi)].flatMap(match => {
    try { return [JSON.parse(match[2])]; }
    catch { return []; }
  });
}

/** @param {Record<string, string>} regions */
export function extractEvents(body,source,today,regions = states) {
  const expected = new URL(source.url);
  const found = new Map();
  const ambiguous = new Set();
  const candidates = documents(body).flatMap(document=>[...nodes(document)]);
  for (const node of candidates) {
    const location = records(node.location).find(place => place?.address?.addressLocality);
    const address = location?.address;
    const country = str(typeof address?.addressCountry === "object" ? address.addressCountry.name : address?.addressCountry);
    const region = str(address?.addressRegion);
    const state = Object.hasOwn(regions, region) ? regions[region] : null;
    if (!state || (country && !["BR","Brasil","Brazil"].includes(country))) continue;
    if (source.requireSport && str(node.sport).toLocaleLowerCase("pt-BR") !== source.sport.toLocaleLowerCase("pt-BR")) continue;
    const date = str(node.startDate).slice(0,10);
    const start = str(node.startDate);
    const status = str(node.eventStatus).split("/").pop();
    if (!validDate(date) || !["","EventScheduled","EventRescheduled","EventCancelled","EventPostponed"].includes(status)) continue;
    if (start.length > 10 && (!/^\d{4}-\d{2}-\d{2}T/.test(start) || !time.test(start.slice(11,16)))) continue;
    const confidence = status === "EventCancelled" ? "cancelado" : status === "EventPostponed" ? "adiado" : "oficial";
    if (confidence === "oficial" && date < today) continue;
    const title = str(node.name);
    const city = str(address.addressLocality);
    const sourceLink = str(node.url) || str(node["@id"]) || (candidates.length === 1 ? expected.href : "");
    if (!sourceLink) continue;
    let link;
    try { link = new URL(sourceLink,expected); }
    catch { continue; }
    link.hash = "";
    if (link.origin !== expected.origin || !https.safeParse(link.href).success || !title || title.length > 160 || !city || city.length > 110) continue;
    const latitude = location.geo?.latitude;
    const longitude = location.geo?.longitude;
    const coordinate = (number,max) => typeof number === "number" || /^-?\d+(?:\.\d+)?$/.test(str(number)) ? Math.abs(Number(number)) <= max : false;
    const hasGeo = coordinate(latitude,90) && coordinate(longitude,180);
    const event = {
      title, city, state, sport:source.sport, event_date:date, event_time:time.test(start.slice(11,16)) ? start.slice(11,16) : null,
      venue:limited(address.streetAddress || location.name,160), organizer:limited(records(node.organizer)[0]?.name,160),
      source_url:link.href, confidence, latitude:hasGeo ? Number(latitude) : null, longitude:hasGeo ? Number(longitude) : null,
    };
    const previous = found.get(link.href);
    if (previous && (previous.title !== title || previous.event_date !== date || previous.confidence !== confidence)) ambiguous.add(link.href);
    found.set(link.href,event);
  }
  return [...found.values()].filter(event=>!ambiguous.has(event.source_url)).slice(0,40);
}

const reviewedEvent = z.strictObject({
  title: z.string().trim().min(1).max(160),
  sport: z.enum(sports),
  event_date: z.string().refine(validDate),
  event_time: z.string().regex(time).nullish(),
  city: z.string().trim().min(1).max(110),
  state: z.literal("RS"),
  venue: z.string().trim().max(160).default(""),
  organizer: z.string().trim().max(160).default(""),
  source_url: https,
  confidence: z.enum(["oficial", "adiado", "cancelado"]),
  verified_on: z.string().refine(validDate),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
}).refine(event => (event.latitude == null) === (event.longitude == null));

export function extractReviewedEvents(raw, today) {
  const entries = z.array(reviewedEvent).parse(raw);
  const events = new Map();
  for (const { verified_on, ...event } of entries) {
    if (verified_on !== today || (event.confidence === "oficial" && event.event_date < today)) continue;
    const url = new URL(event.source_url);
    url.hash = "";
    if (events.has(url.href)) throw new Error("O lote revisado contém fontes repetidas.");
    events.set(url.href, { ...event, source_url: url.href });
  }
  return [...events.values()];
}

export async function download(source, timeoutMs = 15000) {
  const response = await fetch(source.url,{redirect:"error",signal:AbortSignal.timeout(timeoutMs),headers:{Accept:"application/ld+json, application/json, text/html"}});
  if (!response.ok || !response.body) throw new Error("Fonte respondeu HTTP "+response.status);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let length = 0, text = "";
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) return text+decoder.decode();
      length += value.byteLength;
      if (length > 2000000) throw new Error("Fonte acima do limite de 2 MB.");
      text += decoder.decode(value,{stream:true});
    }
  } finally {
    await reader.cancel().catch(()=>{});
  }
}

export async function publisher() {
  const config = z.object({RADAR_SUPABASE_URL:https,RADAR_SUPABASE_PUBLISHABLE_KEY:z.string().min(10),RADAR_PUBLISHER_EMAIL:z.email(),RADAR_PUBLISHER_PASSWORD:z.string().min(12)}).safeParse({
    ...process.env,
    RADAR_SUPABASE_URL: process.env.RADAR_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL,
    RADAR_SUPABASE_PUBLISHABLE_KEY: process.env.RADAR_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!config.success) throw new Error("Configure o acesso da conta de serviço do Radar.");
  const {createClient} = await import("@supabase/supabase-js");
  const env = config.data;
  const db = createClient(env.RADAR_SUPABASE_URL,env.RADAR_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const {error} = await db.auth.signInWithPassword({email:env.RADAR_PUBLISHER_EMAIL,password:env.RADAR_PUBLISHER_PASSWORD});
  if (error) throw new Error("Falha na autenticação do publicador ("+(error.code||"erro")+")");
  return db;
}

async function run() {
  if (process.argv.includes("--verify-only")) {
    const db = await publisher();
    const {data,error} = await db.rpc("radar_publish_source",{source_key:"verification",events:[]});
    if (error || data?.processed !== 0 || data?.skipped !== 0) {
      throw new Error("Supabase recusou a verificação da permissão ("+(error?.code||"retorno inesperado")+")");
    }
    console.log("Conta autenticada e permissão confirmada. Nenhum anúncio gravado.");
    return;
  }
  const raw = process.env.RADAR_SOURCES_JSON;
  const sources = raw?.trim() ? sourceList.parse(JSON.parse(raw)) : [];
  const dryRun = process.argv.includes("--dry-run");
  const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const reviewed = extractReviewedEvents(JSON.parse(await readFile(new URL("../data/radar-reviewed.json", import.meta.url), "utf8")), today);
  console.log("Busca diária revisada: " + reviewed.length + " anúncios elegíveis" + (dryRun ? " (simulação)" : ""));
  if (!sources.length && !reviewed.length) return;
  const db = dryRun ? null : await publisher();
  if (db && reviewed.length) {
    for (let offset = 0; offset < reviewed.length; offset += 40) {
      const { data, error } = await db.rpc("radar_publish_source", { source_key: "busca-diaria-revisada", events: reviewed.slice(offset, offset + 40) });
      if (error) throw new Error("O Supabase recusou as oportunidades revisadas (" + (error.code || "erro") + ")");
      console.log("Busca diária revisada: " + data.processed + " processados, " + data.skipped + " ignorados");
    }
  }
  let failed = 0;
  for (const source of sources) {
    try {
      const events = extractEvents(await download(source),source,today);
      if (!events.length || dryRun) {
        console.log(source.key+": "+events.length+" anúncios elegíveis"+(dryRun?" (simulação)":""));
        continue;
      }
      const {data,error} = await db.rpc("radar_publish_source",{source_key:source.key,events});
      if (error) throw new Error("Supabase recusou o lote ("+(error.code||"erro")+")");
      console.log(source.key+": "+data.processed+" processados, "+data.skipped+" ignorados");
    } catch (error) {
      failed++;
      console.error(source.key+": "+(error instanceof Error ? error.message : "Falha desconhecida"));
    }
  }
  if (failed) process.exitCode=1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().catch(error=>{console.error(error.message);process.exitCode=1;});
}
