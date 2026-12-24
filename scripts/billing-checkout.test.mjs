import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";

const source = new URL("../src/", import.meta.url);
const stub = code => "data:text/javascript," + encodeURIComponent(code);
const stubs = {
  "server-only": stub(""),
  "next/navigation": stub("export const redirect = url => { throw Object.assign(new Error('redirect'), { url }); };"),
  "next/cache": stub("export const revalidatePath = () => {};"),
  "@/lib/auth": stub("export const requireAccount = async () => ({ user: { id: 'u1' } });"),
  "./config": stub("export const paymentPath = '/assinatura'; export const legalUrls = () => ({ terms: 't', privacy: 'p' });"),
  "./server": stub(`const f = globalThis.fake;
    export const gateway = () => ({}), callbackOrigin = () => "https://hub.test", receiptUrl = () => null;
    export const checkoutUrl = id => "checkout:" + id, billingDB = () => f.db();
    export const asaas = (path, schema, method = "GET") => f.asaas(path, method);`),
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (stubs[specifier]) return { url: stubs[specifier], shortCircuit: true, format: "module" };
    let path = specifier.startsWith("@/") ? new URL(specifier.slice(2) + ".ts", source).href : specifier;
    if (path.startsWith("./") && context.parentURL?.startsWith(source.href)) path += ".ts";
    const result = nextResolve(path, context);
    return result.url.startsWith(source.href) ? { ...result, format: "module-typescript" } : result;
  },
});

const OLD = "f79f8af9-5e93-44a9-bad3-9c1a28e3bd4f", NEW = "b07c654c-c863-4f8e-8953-bcd8c15f62a4";
const paid = { id: "pay_1", subscription: "sub_1", checkoutSession: OLD, billingType: "CREDIT_CARD", status: "CONFIRMED", value: 19.9, dueDate: "2026-12-24" };
let rows, created, answer, stores;
globalThis.fake = {
  db: () => ({
    rpc: async () => { if (stores) rows[0].provider_subscription = "sub_1"; return { data: stores, error: null }; },
    from(table) {
      const filters = []; let change, inserted;
      const run = single => {
        if (table !== "billing_subscriptions") return { data: single ? { price_cents: 1990 } : [], error: null };
        if (inserted) { rows.push({ id: "s2", checkout_id: null, provider_subscription: null, cancelled_at: null, ...inserted }); return { data: rows.at(-1), error: null }; }
        const found = rows.filter(row => filters.every(test => test(row)));
        if (change) found.forEach(row => Object.assign(row, change));
        return { data: single ? found[0] ?? null : found, error: null };
      };
      const query = {
        select: () => query, returns: () => query,
        update: value => { change = value; return query; }, insert: value => { inserted = value; return query; },
        eq: (key, value) => { filters.push(row => row[key] === value); return query; },
        is: (key, value) => { filters.push(row => row[key] === value); return query; },
        lte: (key, value) => { filters.push(row => row[key] <= value); return query; },
        single: async () => run(true), maybeSingle: async () => run(true),
        then: (done, fail) => Promise.resolve(run(false)).then(done, fail),
      };
      return query;
    },
  }),
  async asaas(path, method) {
    if (method === "POST") { created++; return { id: NEW }; }
    return answer();
  },
};
const { beginCheckout } = await import("../src/modules/billing/actions.ts");
const go = () => beginCheckout().then(() => assert.fail(), error => error.url ?? Promise.reject(error));

beforeEach(() => {
  console.error = () => {};
  created = 0; stores = true;
  rows = [{ id: "s1", user_id: "u1", checkout_id: OLD, provider_subscription: null, cancelled_at: null, price_cents: 1990,
    created_at: "2026-12-24T10:00:00.000Z", checkout_expires_at: "2026-12-24T11:00:00.000Z" }];
});

test("sem resposta do Asaas não abre nova assinatura nem descarta a anterior", async () => {
  answer = () => { throw new Error("Asaas HTTP 503"); };
  assert.equal(await go(), "/assinatura?retorno=semresposta");
  assert.equal(created, 0);
  assert.equal(rows[0].cancelled_at, null);
});

test("checkout vencido, mas pago, é reconhecido em vez de cobrado de novo", async () => {
  answer = () => ({ data: [paid], hasMore: false });
  assert.equal(await go(), "/assinatura?retorno=atualizado");
  assert.equal(created, 0);
});

test("cobrança que não pôde ser registrada também bloqueia", async () => {
  stores = false;
  answer = () => ({ data: [paid], hasMore: false });
  assert.equal(await go(), "/assinatura?retorno=semresposta");
  assert.equal(created, 0);
});

test("checkout vencido e comprovadamente não pago permite outro", async () => {
  answer = () => ({ data: [], hasMore: false });
  assert.equal(await go(), "checkout:" + NEW);
  assert.equal(created, 1);
  assert.equal(rows.filter(row => !row.cancelled_at).length, 1);
});
