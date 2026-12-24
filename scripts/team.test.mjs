import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const source = new URL("../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    const result = nextResolve(specifier.startsWith("@/") ? new URL(specifier.slice(2) + ".ts", source).href : specifier, context);
    return result.url.startsWith(source.href) ? { ...result, format: "module-typescript" } : result;
  },
});
const { groupMessage, memberSchema, personalMessage, sameDay, weekDays, whatsapp } = await import("../src/modules/team/model.ts");

const ana = { id: "m1", name: "Ana Lima", role: "Fotógrafo", phone: "55999990000", rate: 15000, notes: "", active: true };
const event = { id: "e1", title: "Final & Futsal", event_date: "2027-03-14", event_time: "15:00:00", city: "Santa Maria/RS", venue: "CDM", status: "confirmado" };
const item = { id: "a1", event_id: "e1", member_id: "m1", role: "Fotógrafo", arrival: "14:00:00", place: "", fee: 15000, confirmation: "pendente", notes: "", expense_id: null };

test("a semana vai de segunda a domingo, inclusive na virada do ano", () => {
  assert.deepEqual([weekDays(undefined, "2026-12-27")[0], weekDays("2027-01-01", "2026-12-24")[6]], ["2026-12-21", "2027-01-03"]);
  assert.equal(weekDays("invalida", "2026-12-24")[0], "2026-12-21");
});
test("avisa conflito no mesmo dia, ignorando recusas e cancelados", () => {
  const other = { ...event, id: "e2" }, second = { ...item, id: "a2", event_id: "e2" };
  assert.equal(sameDay("m1", event, [event, other], [item, second]).length, 1);
  assert.equal(sameDay("m1", event, [event, other], [item, { ...second, confirmation: "recusado" }]).length, 0);
  assert.equal(sameDay("m1", event, [event, { ...other, status: "cancelado" }], [item, second]).length, 0);
});
test("a mensagem leva hora e local, não o valor nem linhas vazias", () => {
  const text = personalMessage(ana, item, event);
  assert.match(text, /Chegar às: 14:00/);
  assert.match(text, /Local: CDM, Santa Maria\/RS/);
  assert.doesNotMatch(text, /150|null|undefined|false|Posição/);
  assert.match(personalMessage(ana, item, { ...event, status: "cancelado" }), /cancelado/);
  assert.doesNotMatch(groupMessage(event, [{ ...item, confirmation: "recusado" }], [ana]), /Ana/);
  const url = new URL(whatsapp(ana.phone, text));
  assert.equal(url.pathname, "/5555999990000");
  assert.equal(url.searchParams.get("text"), text);
});
test("aceita telefone formatado e recusa incompleto", () => {
  const base = { name: "Ana", role: "", rate: 0, notes: "" };
  assert.equal(memberSchema.parse({ ...base, phone: "(55) 99999-0000" }).phone, "55999990000");
  assert.equal(memberSchema.safeParse({ ...base, phone: "9999" }).success, false);
});
