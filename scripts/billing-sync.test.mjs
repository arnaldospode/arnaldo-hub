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
const { needsSync } = await import("../src/modules/billing/model.ts");

test("consulta o Asaas só enquanto não há pagamento cobrindo hoje", () => {
  assert.equal(needsSync([], "2026-12-24"), true);
  assert.equal(needsSync([{ status: "PENDING", due_date: "2026-12-24" }], "2026-12-24"), true);
  assert.equal(needsSync([{ status: "CONFIRMED", due_date: "2026-12-24" }], "2027-01-23"), false);
  assert.equal(needsSync([{ status: "CONFIRMED", due_date: "2026-12-24" }], "2027-01-24"), true);
});
