import "server-only";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { download, extractEvents, publisher } from "../../../scripts/radar-daily.mjs";
import { distance, point, states, suggestionRadius } from "./model";

const stateNames = {
  AC:"Acre", AL:"Alagoas", AP:"Amapá", AM:"Amazonas", BA:"Bahia", CE:"Ceará", DF:"Distrito Federal",
  ES:"Espírito Santo", GO:"Goiás", MA:"Maranhão", MT:"Mato Grosso", MS:"Mato Grosso do Sul", MG:"Minas Gerais",
  PA:"Pará", PB:"Paraíba", PR:"Paraná", PE:"Pernambuco", PI:"Piauí", RJ:"Rio de Janeiro", RN:"Rio Grande do Norte",
  RS:"Rio Grande do Sul", RO:"Rondônia", RR:"Roraima", SC:"Santa Catarina", SP:"São Paulo", SE:"Sergipe", TO:"Tocantins",
};
const stateLabels = Object.fromEntries(Object.entries(stateNames).flatMap(([uf, name]) => [[uf, uf], [name, uf]]));
const sourceSchema = z.object({
  key: z.string().regex(/^[a-z0-9-]{1,45}$/),
  url: z.url({protocol: /^https$/}).max(1500).refine(value => {
    const url = new URL(value);
    return !url.username && !url.password && !url.port;
  }),
  sport: z.enum(["Corrida de rua", "Futebol de campo", "Futsal"]),
  states: z.array(z.string().refine(value => states.includes(value))).min(1).max(27),
  center: point,
  extentKm: z.number().min(1).max(1800),
  listing: z.literal("m1").optional(),
});
type Source = z.infer<typeof sourceSchema>;
type Event = ReturnType<typeof extractEvents>[number];
export type DiscoveredEvent = Pick<Event, "title" | "city" | "state" | "event_date" | "source_url"> & { km: number };

const initialSource: Source = {
  key: "m1-running", url: "https://eventos.m1running.com.br/eventos", sport: "Corrida de rua",
  center: {lat: -29.7, lng: -53.1}, extentKm: 450, states: ["RS"], listing: "m1",
};

function sources() {
  const raw = process.env.RADAR_NEARBY_SOURCES_JSON;
  if (!raw) return [initialSource];
  const extra = z.array(sourceSchema.omit({ listing: true })).max(12).parse(JSON.parse(raw));
  const all = [initialSource, ...extra];
  if (new Set(all.map(source => source.key)).size !== all.length) throw new Error("Identificadores de fonte repetidos.");
  return all;
}

async function readEvents(source: Source, today: string) {
  const body = await download(source, 7000);
  const parse = (html: string, url: string) =>
    extractEvents(html, { ...source, url, requireSport: !!source.listing }, today, stateLabels)
      .filter(event => source.states.includes(event.state));
  if (!source.listing) return parse(body, source.url);

  const origin = new URL(source.url).origin;
  const urls = [...new Set(Array.from(body.matchAll(/href="(https:\/\/eventos\.m1running\.com\.br\/evento\/[a-z0-9/-]+)"/gi), match => match[1]))].slice(0, 16);
  const details = await Promise.allSettled(urls.map(async url => {
    if (new URL(url).origin !== origin) return [];
    return parse(await download({ url }, 5000), url);
  }));
  if (urls.length && details.every(result => result.status === "rejected")) throw new Error("Páginas dos eventos indisponíveis.");
  return details.flatMap(result => result.status === "fulfilled" ? result.value : []);
}

const refreshSource = unstable_cache(async (source: Source, today: string, canPublish: boolean) => {
  const events = await readEvents(source, today);
  if (!events.length || !canPublish) return { events, catalogUpdated: false };

  try {
    const db = await publisher();
    for (let offset = 0; offset < events.length; offset += 40) {
      const { error } = await db.rpc("radar_publish_source", { source_key: "regional-" + source.key, events: events.slice(offset, offset + 40) });
      if (error) throw error;
    }
    return { events, catalogUpdated: true };
  } catch {
    // Confirmed source links remain useful during an authentication or write outage.
    return { events, catalogUpdated: false };
  }
}, ["radar-regional-sources-v1"], { revalidate: 21600 });

export async function discoverRegion(origin: z.infer<typeof point>, today: string) {
  const regional = sources().filter(source =>
    (distance(origin, { latitude: source.center.lat, longitude: source.center.lng }) ?? Infinity) <= source.extentKm + suggestionRadius,
  ).slice(0, 3);
  if (!regional.length) return { covered: false, available: true, catalogUpdated: false, events: [] as DiscoveredEvent[] };

  const canPublish = !!process.env.RADAR_PUBLISHER_EMAIL && !!process.env.RADAR_PUBLISHER_PASSWORD;
  const attempts = await Promise.allSettled(regional.map(source => refreshSource(source, today, canPublish)));
  const successful = attempts.flatMap(attempt => attempt.status === "fulfilled" ? [attempt.value] : []);
  const nearby = new Map<string, DiscoveredEvent>();
  for (const result of successful) for (const event of result.events) {
    if (event.confidence !== "oficial") continue;
    const km = distance(origin, event);
    if (km === null || km > suggestionRadius) continue;
    nearby.set(event.source_url, {
      title: event.title, city: event.city, state: event.state, event_date: event.event_date, source_url: event.source_url, km,
    });
  }
  return {
    covered: true, available: successful.length > 0, catalogUpdated: successful.some(result => result.catalogUpdated),
    events: [...nearby.values()].sort((a, b) => a.km - b.km).slice(0, 12),
  };
}
