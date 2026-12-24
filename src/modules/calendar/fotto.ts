export type FottoGroup = { key: string; name: string; date: string; net: number; orders: number };
export type FottoProposal = { keys: string[]; title: string; date: string; sport: string; net: number; orders: number };

const variant = /[-–—\s(]*\b(?:fotos oficiais\s*-\s*r[nf]|(?:busca|por|reconhecimento|rec)[\s.]*(?:por\s+)?(?:rec[\s.]*)?(?:reconhecimento\s+)?(?:facial|fac|num[ée]ric[oa]|n[úu]m[ée]ric[oa]|numeral|n[úu]mero(?:\s+de)?(?:\s+peito)?))(?![\p{L}])\)?(?:`ok)?[-–—\s]*/giu;
const plain = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Fotto keeps face and bib-number searches as separate events of the same race.
export function cleanTitle(name: string) {
  const title = name.replace(variant, " ").replace(/\s+/g, " ").replace(/^[\s\-–—]+|[\s\-–—]+$/g, "").trim();
  return title.length > 2 ? title : name.trim();
}

export function guessSport(title: string) {
  const text = plain(title);
  const rules: [RegExp, string][] = [
    [/futsal|liga das gurias|liga dos guris|enclin|festival renner/, "Futsal"], [/futebol 7|society|varzeano/, "Futebol 7"], [/futebol|serie [ab]\b/, "Futebol de campo"],
    [/beach tennis/, "Beach tennis"], [/tenis|\batc\b/, "Tênis"], [/volei/, "Vôlei"], [/handebol/, "Handebol"], [/hipic/, "Rodeios e esportes equestres"],
    [/pedal|ciclis/, "Ciclismo"], [/trail|trilha|montanha\w* itaara/, "Corrida de trilha"], [/crossfit/, "CrossFit"],
    [/corrida|corre\b|correr|rustica|maratona|\brun\b|running|nightrun|circuito (glow|sesc|historico)|gofit|go fit|treinao|conesul/, "Corrida de rua"],
  ];
  return rules.find(([pattern]) => pattern.test(text))?.[1] ?? "";
}

export function proposeEvents(groups: FottoGroup[]): FottoProposal[] {
  type Draft = FottoProposal & { id: string; variant: boolean };
  const drafts: Draft[] = [];
  const days = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
  for (const group of groups.filter(item => !item.key.includes(",")).sort((a, b) => a.date.localeCompare(b.date))) {
    const title = cleanTitle(group.name), id = plain(title), isVariant = title !== group.name.trim();
    const match = drafts.find(item => item.id === id && (item.variant || isVariant) && days(item.date, group.date) <= 7);
    if (match) {
      match.keys.push(group.key);
      match.net += group.net;
      match.orders += group.orders;
      match.variant ||= isVariant;
    } else drafts.push({ id, variant: isVariant, keys: [group.key], title: title.slice(0, 160), date: group.date, sport: guessSport(title), net: group.net, orders: group.orders });
  }
  // An order with photos of several events is linked only when all of them became one event.
  for (const group of groups.filter(item => item.key.includes(","))) {
    const match = drafts.find(item => group.key.split(",").every(key => item.keys.includes(key)));
    if (!match) continue;
    match.keys.push(group.key);
    match.net += group.net;
    match.orders += group.orders;
  }
  return drafts.map(({ keys, title, date, sport, net, orders }) => ({ keys, title, date, sport, net, orders }));
}
