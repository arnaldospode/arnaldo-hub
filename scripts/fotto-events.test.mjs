import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const source = new URL("../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    const path = specifier.startsWith("@/") ? new URL(specifier.slice(2) + ".ts", source).href : specifier;
    const result = nextResolve(path, context);
    return result.url.startsWith(source.href) ? { ...result, format: "module-typescript" } : result;
  },
});
const { cleanTitle, guessSport, proposeEvents } = await import("../src/modules/calendar/fotto.ts");
const { monthlyAverage } = await import("../src/modules/finance/analysis.ts");
const group = (key, name, date, net = 100) => ({ key, name, date, net, orders: 1 });

test("junta busca facial e número da mesma prova e preserva rodadas diferentes", () => {
  assert.equal(cleanTitle("BUSCA POR NÚMERO PEITO - CIRCUITO GLOW - ETAPA SOL"), "CIRCUITO GLOW - ETAPA SOL");
  assert.equal(cleanTitle("7º TRILHÃO TRILHATIVA - (REC NUMÉRICO)"), "7º TRILHÃO TRILHATIVA");
  assert.equal(cleanTitle("CAMPEONATO MUNICIPAL DE FUTSAL - 5ª RODADA"), "CAMPEONATO MUNICIPAL DE FUTSAL - 5ª RODADA");
  const result = proposeEvents([
    group("1", "CORRIDA K-9 - BUSCA NÚMERO DE PEITO", "2026-03-22"), group("2", "CORRIDA K-9 - BUSCA REC. FACIAL", "2026-03-23"),
    group("1,2", "CORRIDA K-9 - BUSCA NÚMERO DE PEITO,CORRIDA K-9", "2026-03-22"), group("1,3", "Misto", "2026-03-22"),
    group("3", "CAMPEONATO MUNICIPAL DE FUTSAL", "2025-12-16"), group("4", "CAMPEONATO MUNICIPAL DE FUTSAL", "2025-12-17"),
    group("5", "CORRIDA DO SESI - BUSCA FACIAL", "2026-05-01"), group("6", "CORRIDA DO SESI - BUSCA REC. FACIAL", "2026-05-24"),
  ]);
  assert.deepEqual(result.map(item => item.keys), [["3"], ["4"], ["1", "2", "1,2"], ["5"], ["6"]]);
  assert.deepEqual([result[2].date, result[2].net, result[2].sport], ["2026-03-22", 300, "Corrida de rua"]);
  assert.equal(guessSport("DESFILE FARROUPILHA"), "");
});

test("média mensal usa os 12 meses fechados e se adapta a histórico curto", () => {
  const entry = (competence, gross, kind = "receita") => ({ id: competence + kind, kind, state: "pendente", gross, fee: 0, competence, due: competence, event_id: null, account_id: null });
  const data = entries => ({ entries, payments: [], accounts: [], events: [], settings: [], today: "2026-12-24" });
  assert.deepEqual(monthlyAverage(data([entry("2025-11-30", 99900), entry("2025-12-01", 60000), entry("2026-11-30", 60000), entry("2026-12-10", 99900), entry("2026-10-01", 500, "despesa")]), "competencia"), { value: 10000, months: 12 });
  assert.deepEqual(monthlyAverage(data([entry("2026-10-05", 30000)]), "competencia"), { value: 15000, months: 2 });
  assert.equal(monthlyAverage(data([entry("2026-12-05", 30000)]), "competencia"), null);
});
