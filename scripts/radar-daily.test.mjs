import test from "node:test";
import assert from "node:assert/strict";
import { extractEvents } from "./radar-daily.mjs";

const source={key:"fixture",url:"https://organizador.example/calendario",sport:"Futsal"};
const day="2026-12-10";
const valid={
  "@type":"SportsEvent",name:"Partida de teste",startDate:"2026-12-20T19:30:00-03:00",
  url:"/partida",location:{address:{addressRegion:"RS",addressLocality:"São Pedro do Sul",addressCountry:"BR"},geo:{latitude:"-29.62",longitude:"-54.18"}},
};
const parse=value=>extractEvents(JSON.stringify(value),source,day);

test("extrai anúncio com origem, horário local e coordenadas da fonte",()=>{
  const [item]=extractEvents('<script type="application/ld+json">'+JSON.stringify({"@graph":[valid]})+'</script>',source,day);
  assert.deepEqual([item.state,item.event_date,item.event_time,item.source_url,item.latitude,item.longitude],["RS","2026-12-20","19:30","https://organizador.example/partida",-29.62,-54.18]);
});
test("rejeita data inválida ou passada, destino externo e localidade fora do RS",()=>{
  assert.deepEqual(parse([
    {...valid,startDate:"2026-02-30"},{...valid,startDate:"2026-12-01"},{...valid,url:"https://outra.example/"},
    {...valid,location:{address:{addressRegion:"SP",addressLocality:"São Paulo"}}},
  ]),[]);
});
test("trata cancelamento e preserva ausência de coordenadas",()=>{
  const [item]=parse({...valid,eventStatus:"https://schema.org/EventCancelled",location:{address:valid.location.address}});
  assert.equal(item.confidence,"cancelado");
  assert.equal(item.latitude,null);
  assert.equal(item.longitude,null);
});
test("ignora endereço ambíguo ou anúncios sem URL individual na mesma página",()=>{
  assert.deepEqual(parse([valid,{...valid,name:"Outro evento"}]),[]);
  assert.deepEqual(parse([{...valid,url:undefined},{...valid,name:"Outro evento",url:undefined}]),[]);
});

test("publica somente a revisão do dia e rejeita fontes duplicadas", async () => {
  const { extractReviewedEvents } = await import("./radar-daily.mjs");
  const event = {title:"Corrida confirmada",sport:"Corrida de rua",event_date:"2027-04-04",city:"Santa Maria",state:"RS",
    source_url:"https://example.org/evento#detalhes",confidence:"oficial",verified_on:"2026-12-16"};
  assert.equal(extractReviewedEvents([event], "2026-12-16")[0].source_url, "https://example.org/evento");
  assert.deepEqual(extractReviewedEvents([event], "2026-12-17"), []);
  assert.deepEqual(extractReviewedEvents([{...event,event_date:"2026-12-15"}], "2026-12-16"), []);
  assert.throws(() => extractReviewedEvents([event, {...event,source_url:"https://example.org/evento"}], "2026-12-16"));
});

test("aceita fonte regional de outro estado somente quando configurada", () => {
  const source = { url: "https://example.org/corrida", sport: "Corrida de rua", requireSport: true };
  const event = {
    "@type": "SportsEvent", name: "Corrida da cidade", sport: "Corrida de Rua", startDate: "2027-02-01",
    location: { address: { addressLocality: "São Paulo", addressRegion: "São Paulo", addressCountry: "BR" } },
  };
  const read = value => extractEvents(JSON.stringify(value), source, "2026-12-17", { "São Paulo": "SP" });
  assert.deepEqual(extractEvents(JSON.stringify(event), source, "2026-12-17"), []);
  assert.equal(read(event)[0].state, "SP");
  assert.deepEqual(read({ ...event, sport: "Ciclismo" }), []);
});
