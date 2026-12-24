import { dateKey, parseDate } from "@/modules/calendar/dates";

export type FottoOrder = {
  order_id: string; event_key: string; event_name: string; paid_on: string;
  gross: number; net: number; photos: number; paid: boolean;
};
export const batchSize = 1000;

const columns = {
  order: "Pedido", status: "Status do Pagamento", ids: "Ids dos Eventos", names: "Nomes dos Eventos",
  paidAt: "Data do Pagamento", net: "Meus Ganhos", photos: "Quantidade de Fotos e Vídeos",
  gross: "Valor da Compra", others: "Outros Fotógrafos",
} as const;

function readRows(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[index + 1] === '"') { cell += '"'; index++; }
      else quoted = false;
    } else if (char === '"' && cell === "") quoted = true;
    else if (char === ";") { row.push(cell); cell = ""; }
    else if (char === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (char !== "\r") cell += char;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter(items => items.some(item => item.trim()));
}

function cents(value: string) {
  const match = value.replace(/[\sR$.]/g, "").match(/^(\d{1,9})(?:,(\d{1,2}))?$/);
  return match ? Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0")) : null;
}

// Runs in the browser. Buyer name, e-mail, phone and document are discarded here.
export function readFotto(text: string): { orders: FottoOrder[]; skipped: number } | null {
  const [header, ...rows] = readRows(text.replace(/^\uFEFF/, ""));
  const at = Object.fromEntries(Object.entries(columns).map(([key, name]) =>
    [key, header?.findIndex(item => item.trim() === name) ?? -1])) as Record<keyof typeof columns, number>;
  if (Object.values(at).some(index => index < 0)) return null;
  const orders = new Map<string, FottoOrder>();
  let skipped = 0;
  for (const row of rows) {
    const read = (key: keyof typeof columns) => (row[at[key]] ?? "").trim();
    const day = read("paidAt").match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    const paid = day && parseDate(`${day[3]}-${day[2]}-${day[1]}`);
    // Refunds may come with negative or blank amounts. They are kept as unpaid to undo a sale imported earlier.
    const settled = read("status") === "Pago";
    const total = settled ? cents(read("gross")) : 0, net = settled ? cents(read("net")) : 0, others = settled ? cents(read("others")) : 0, photos = Number(read("photos"));
    const key = read("ids").split(",").map(item => item.trim()).filter(Boolean).sort().join(",").slice(0, 200);
    const id = read("order");
    if (!paid || total === null || net === null || others === null || !key || !/^[A-Za-z0-9-]{4,40}$/.test(id)) { skipped++; continue; }
    orders.set(id, {
      order_id: id, event_key: key, event_name: read("names").replace(/\s+/g, " ").slice(0, 160).trim() || "Evento " + key.slice(0, 100),
      paid_on: dateKey(paid), net, gross: Math.max(net, total - others),
      photos: Number.isInteger(photos) && photos >= 0 && photos <= 100000 ? photos : 0, paid: settled,
    });
  }
  return { orders: [...orders.values()], skipped };
}

export function summarizeFotto(orders: FottoOrder[]) {
  const valid = orders.filter(order => order.paid && order.net > 0);
  const events = new Map<string, { name: string; net: number; orders: number }>();
  const years = new Map<string, number>();
  let gross = 0, net = 0;
  for (const order of valid) {
    gross += order.gross;
    net += order.net;
    const group = events.get(order.event_key) ?? { name: order.event_name, net: 0, orders: 0 };
    group.net += order.net;
    group.orders++;
    events.set(order.event_key, group);
    years.set(order.paid_on.slice(0, 4), (years.get(order.paid_on.slice(0, 4)) ?? 0) + order.net);
  }
  const days = valid.map(order => order.paid_on).sort();
  return { count: valid.length, ignored: orders.length - valid.length, gross, fees: gross - net, net, from: days[0], until: days.at(-1),
    events: [...events.values()].sort((a, b) => b.net - a.net), years: [...years].sort() };
}
