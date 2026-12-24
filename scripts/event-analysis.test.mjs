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

const {
  coverageRows, summarize, analysisRanges, filteredEvents, emptyFilters, expenseTotals, platformGroup,
  recurringKey, groups, insights, change,
} = await import("../src/modules/event-analysis/model.ts");
const today = "2027-01-25";
const event = (id, fields = {}) => ({
  id, title: "Circuito", sport: "Corrida de rua", city: "Santa Maria", platform: "Fotos",
  event_date: today, status: "fotografado", earnings: 10000, fuel: 2500, food: 0, lodging: 0,
  extras: [{ label: "Pedágio", amount: 500 }], workflow: { performance: { commission: 1000, coverage: 3 } }, ...fields,
});
const entry = (fields = {}) => ({
  event_id: "a", kind: "receita", state: "pendente", gross: 5000, fee: 500, category: "Venda",
  platform: "Venda online", ...fields,
});

test("soma dados do Calendário e lançamentos vinculados uma vez e separa comissões", () => {
  const rows = coverageRows([event("a"), event("b", { status: "cancelado" }),
    event("d", { event_date: "2027-01-26" })], [
    entry(), entry({ kind: "despesa", gross: 1000, fee: 0, category: "Combustível" }),
    entry({ state: "previsto" }), entry({ state: "cancelado" }), entry({ event_id: null }),
    entry({ kind: "transferencia" }), entry({ kind: "investimento" }), entry({ event_id: "b" }),
  ], today);
  assert.equal(rows.length, 1);
  const report = summarize(rows);
  assert.deepEqual([report.gross, report.fees, report.expenses, report.profit, report.average, report.margin, report.hourly],
    [15000, 1500, 4000, 9500, 9500, 9500 / 15000, 9500 / 3]);
  assert.deepEqual(expenseTotals(rows), [["Combustível", 3500], ["Pedágio", 500]]);
  assert.equal(platformGroup(rows[0]), "Múltiplas plataformas");
});

test("preserva eventos homônimos, prejuízo sem receita e ignora ganhos sem horas no valor por hora", () => {
  const rows = coverageRows([event("a"), event("b", { earnings: null, fuel: 1000, extras: null, workflow: null }),
    event("c", { sport: "Futsal" })], [], today);
  assert.equal(groups(rows, row => row.id).length, 3);
  assert.equal(groups(rows, recurringKey).find(group => group.count === 2).count, 2);
  const loss = summarize(rows.slice(1, 2));
  assert.deepEqual([loss.profit, loss.margin, loss.hourly], [-1000, null, null]);
  assert.equal(summarize(rows).hourly, 12000 / 6);
  assert.match(insights(rows, [])[0], /1 de 3 eventos/);
  assert.deepEqual(insights([rows[0]], []), []);
  assert.equal(summarize([]).average, null);
  assert.equal(change(100, 0), null);
  assert.equal(change(-100, -200), .5);
});

test("aplica filtros em conjunto e limita as comparações a intervalos equivalentes", () => {
  const current = coverageRows([event("a"), event("b", { city: "Restinga Sêca" }), event("c", { platform: "Outra" })],
    [entry()], today);
  const { range, previous } = analysisRanges("mes", today, {});
  assert.deepEqual(range, { from: "2027-01-01", until: today });
  assert.deepEqual(previous, { from: "2026-12-01", until: "2026-12-25" });
  assert.deepEqual(analysisRanges("dias30", today, {}).previous, { from: "2026-11-27", until: "2026-12-26" });
  assert.equal(analysisRanges("personalizado", today, { from: "2027-02-30", until: today }), null);
  assert.deepEqual(filteredEvents(current, range, { ...emptyFilters, sport: "Corrida de rua", city: "Santa Maria",
    platform: "Venda online", event: "a" }).map(row => row.id), ["a"]);
});

test("estatísticas com amostra suficiente e histórico extenso preservam contagem e valores", () => {
  const rows = coverageRows(Array.from({ length: 4000 }, (_, i) => event(String(i),
    i % 2 ? { sport: "Futsal", earnings: 7000 } : {})), [], today);
  assert.equal(summarize(rows).count, 4000);
  assert.equal(summarize(rows).profit, 18000000);
  assert.match(insights(rows, [])[0], /2000 × 2000 eventos/);
  assert.equal(expenseTotals(rows)[0][1], 10000000);
});


test("recupera coberturas anteriores sem exigir atualização do status", () => {
  const rows = coverageRows([
    event("planejado", { status: "planejado", event_date: "2027-01-17" }),
    event("confirmado", { status: "confirmado", event_date: today, earnings: 0 }),
    event("legado", { status: "realizado", event_date: "2026-12-20" }),
    event("futuro", { status: "confirmado", event_date: "2027-01-26" }),
    event("cancelado", { status: "cancelado", event_date: "2027-01-16" }),
  ], [entry({ event_id: "confirmado" })], today);
  const { range } = analysisRanges("mes", today, {});
  assert.deepEqual(filteredEvents(rows, range, emptyFilters).map(row => row.id), ["planejado", "confirmado"]);
  assert.equal(rows.find(row => row.id === "confirmado").gross, 5000);
  assert.deepEqual(rows.map(row => row.id), ["planejado", "confirmado", "legado"]);
});

const { editions, metrics, difference } = await import("../src/modules/event-analysis/compare.ts");
test("edições com nomes diferentes, datas repetidas, despesas e métricas proporcionais", () => {
  const workflow = { seriesName:"Copa", edition:"2026", performance:{ games:2, sold:8, published:40, orders:4, coverage:3, editing:1, sold7:0, sold15:5 } };
  const rows = coverageRows([event("a",{workflow}),event("b",{workflow,title:"Rodada final"}),
    event("c",{workflow:{...workflow,edition:"2027"}})],[],today);
  const grouped = editions([...rows, rows[0]],true);
  assert.equal(grouped.length,2);
  assert.equal(editions(rows,false).length,3);
  const items = grouped[0].items;
  const values = Object.fromEntries(metrics(items,"sold").map(row=>[row.label,row.value]));
  assert.deepEqual([values["Dias de cobertura"],values["Lucro líquido"],values["Lucro por hora"],values["Vendas por jogo ou prova"],values["Receita por foto vendida"],values["Ticket médio bruto"]],[1,14000,1750,4,1250,2500]);
  assert.equal(values["Vendidas / publicadas"],.2);
  assert.equal(metrics(items,"sold7")[0].value,0);
  assert.equal(metrics(items,"sold15")[0].value,10);
  assert.equal(metrics(items,"sold30")[0].value,null);
  assert.deepEqual(difference(0,4),{delta:4,rate:null});
  assert.deepEqual(difference(null,0),{delta:null,rate:null});
  assert.deepEqual(difference(20,10),{delta:-10,rate:-.5});
});

const { revenueBreakdown } = await import("../src/modules/finance/analysis.ts");
const { movements } = await import("../src/modules/finance/model.ts");
test("Financeiro e Análise conciliam bruto, comissões e receita sem evento", () => {
  const row = (fields) => ({ id: "x", kind: "receita", state: "pendente", gross: 0, fee: 0, competence: today, due: today,
    event_id: null, account_id: null, calendar_field: null, ...fields });
  const ledger = movements([
    row({ id: "a:earnings", event_id: "a", gross: 80000, fee: 10000, calendar_field: "earnings" }),
    row({ id: "b:earnings", event_id: "b", gross: 65450, calendar_field: "earnings" }),
    row({ id: "avulsa", gross: 80000 }),
    row({ id: "despesa", kind: "despesa", gross: 5000 }),
  ], [], "competencia");
  const finance = revenueBreakdown(ledger);
  assert.deepEqual(finance, { gross: 225450, fees: 10000, revenue: 215450, unlinked: 80000 });
  const clean = { fuel: 0, extras: [] };
  const report = summarize(coverageRows([
    event("a", { ...clean, earnings: 80000, workflow: { performance: { commission: 10000 } } }),
    event("b", { ...clean, earnings: 65450, workflow: {} }),
  ], [], today));
  assert.deepEqual([report.gross, report.fees, report.revenue], [145450, 10000, 135450]);
  assert.equal(finance.revenue - finance.unlinked, report.revenue);
});

const { cashBalance, paidIndex, paymentFromRow, paymentTarget, remaining, statusLabel } = await import("../src/modules/finance/model.ts");
test("venda do Calendário entra no saldo só depois da baixa", () => {
  const id = "00000000-0000-0000-0000-0000000000a1:earnings";
  const sale = { id, kind: "receita", state: "pendente", gross: 80000, fee: 10000, competence: today, due: today,
    event_id: id.split(":")[0], account_id: null, calendar_field: "earnings" };
  const target = paymentTarget(id);
  assert.deepEqual(target, { entry_id: null, event_id: id.split(":")[0], calendar_field: "earnings" });
  assert.equal(paymentTarget("e:extra:3").calendar_field, "extra:3");
  assert.equal(paymentTarget("e").entry_id, "e");
  assert.equal(cashBalance([], [sale], [], today), 0);
  assert.equal(remaining(sale, []), 70000);
  assert.equal(statusLabel(sale, [], today), "A receber");
  const payments = [paymentFromRow({ id: "p", ...target, account_id: null, amount: 70000, paid_on: today })];
  assert.equal(payments[0].entry_id, id);
  assert.equal(cashBalance([], [sale], payments, today), 70000);
  assert.equal(statusLabel(sale, paidIndex(payments).get(id), today), "Recebido");
});

const { periodResult } = await import("../src/modules/calendar/model.ts");
test("evento cancelado perde a venda e mantém as despesas", () => {
  const active = periodResult(event("a"));
  const cancelled = periodResult(event("a", { status: "cancelado" }));
  assert.deepEqual([active.received, active.expenses, active.profit], [9000, 3000, 6000]);
  assert.deepEqual([cancelled.gross, cancelled.commission, cancelled.expenses, cancelled.profit], [0, 0, 3000, -3000]);
});
