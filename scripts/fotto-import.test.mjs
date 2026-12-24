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
const { readFotto, summarizeFotto } = await import("../src/modules/finance/fotto.ts");
const header = "Pedido;Status do Pagamento;Nome do Comprador;E-mail do Comprador;Ids dos Eventos;Nomes dos Eventos;Data do Pagamento;Meus Ganhos;Quantidade de Fotos e Vídeos;Valor da Compra;Outros Fotógrafos";
const line = (id, fields = {}) => {
  const f = { status: "Pago", ids: "10", name: "Final  de Futsal", day: "05/12/2026 10:00:00", net: "R$\u00a01.010,79", photos: "2", gross: "R$\u00a01.200,00", others: "R$\u00a00,00", ...fields };
  return [id, f.status, '"Fulana; de Tal"', "fulana@example.com", f.ids, f.name, f.day, f.net, f.photos, f.gross, f.others].join(";");
};

test("lê o CSV do Fotto sem levar dados de compradores", () => {
  const result = readFotto("\ufeff" + [header, line("BR1001"), line("BR1002", { ids: "20,10", others: "R$ 100,00" }), line("BR1003", { day: "" }), line("BR1001")].join("\r\n") + "\r\n");
  assert.equal(result.skipped, 1);
  assert.equal(result.orders.length, 2);
  assert.deepEqual(result.orders[0], { order_id: "BR1001", event_key: "10", event_name: "Final de Futsal", paid_on: "2026-12-05", net: 101079, gross: 120000, photos: 2, paid: true });
  assert.equal(result.orders[1].event_key, "10,20");
  assert.equal(result.orders[1].gross, 110000);
  assert.doesNotMatch(JSON.stringify(result), /fulana/i);
});

test("ignora reembolso e venda sem ganho no resumo e recusa outro arquivo", () => {
  const { orders } = readFotto([header, line("BR1001"), line("BR1002", { status: "Reembolsado", net: "-R$ 10,79" }), line("BR1003", { net: "R$ 0,00" })].join("\n"));
  const summary = summarizeFotto(orders);
  assert.deepEqual([summary.count, summary.ignored, summary.net, summary.fees], [1, 2, 101079, 18921]);
  assert.equal(readFotto("Data;Valor\n01/01/2026;10"), null);
});
