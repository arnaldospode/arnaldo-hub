import assert from "node:assert/strict";
import { test } from "node:test";
import { coverageResult } from "../src/modules/landing/result.ts";

test("o simulador desconta comissão e gastos, inclusive quando há prejuízo", () => {
  assert.deepEqual(coverageResult({ photos: 92, price: 15, rate: 12, costs: 240 }), { gross: 1380, commission: 165.6, profit: 974.4 });
  assert.equal(coverageResult({ photos: 0, price: 15, rate: 12, costs: 240 }).profit, -240);
});
