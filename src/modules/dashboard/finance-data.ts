import "server-only";
import type { createSupabase } from "@/lib/supabase/server";
import type { Regime } from "@/modules/finance/model";
import { chartRange, firstFinanceDate, type DailyBalance } from "./monthly-finance";

type DB = Awaited<ReturnType<typeof createSupabase>>;
type LedgerRow = { competence: string; kind: "receita" | "despesa"; gross: number; fee: number };
type CalendarPaymentRow = { paid_on: string; amount: number; calendar_field: string };
type PaymentRow = { paid_on: string; amount: number; finance_entries: { kind: "receita" | "despesa" } };

async function collectBalances<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
  movement: (row: T) => { date: string; kind: "receita" | "despesa"; amount: number },
) {
  const balances = new Map<string, DailyBalance>();
  const batchSize = 500;
  for (let start = 0; ; start += batchSize) {
    const { data, error } = await read(start, start + batchSize - 1);
    if (error || !data) return null;
    for (const row of data) {
      const { date, kind, amount } = movement(row);
      const balance = balances.get(date) ?? { date, revenue: 0, expenses: 0 };
      if (kind === "receita") balance.revenue += amount;
      else balance.expenses += amount;
      balances.set(date, balance);
    }
    if (data.length < batchSize) return [...balances.values()];
  }
}

export async function dashboardFinance(db: DB, userId: string, today: string) {
  const startDate = firstFinanceDate(today);
  const [competencia, entries, calendar] = await Promise.all([
    collectBalances(
      (from, to) => db.from("finance_ledger").select("competence,kind,gross,fee")
        .eq("user_id", userId).in("kind", ["receita", "despesa"]).eq("state", "pendente")
        .gte("competence", startDate).lte("competence", chartRange(today, "year", "competencia").end)
        .order("competence").order("id").range(from, to).returns<LedgerRow[]>(),
      row => ({ date: row.competence, kind: row.kind, amount: row.gross - row.fee }),
    ),
    collectBalances(
      (from, to) => db.from("finance_payments").select("paid_on,amount,finance_entries!inner(kind)")
        .eq("user_id", userId)
        .in("finance_entries.kind", ["receita", "despesa"]).neq("finance_entries.state", "cancelado")
        .gte("paid_on", startDate).lte("paid_on", today)
        .order("paid_on").order("id").range(from, to).returns<PaymentRow[]>(),
      row => ({ date: row.paid_on, kind: row.finance_entries.kind, amount: row.amount }),
    ),
    collectBalances(
      (from, to) => db.from("finance_payments").select("paid_on,amount,calendar_field")
        .eq("user_id", userId).not("event_id", "is", null)
        .gte("paid_on", startDate).lte("paid_on", today)
        .order("paid_on").order("id").range(from, to).returns<CalendarPaymentRow[]>(),
      row => ({ date: row.paid_on, kind: row.calendar_field === "earnings" ? "receita" : "despesa", amount: row.amount }),
    ),
  ]);
  // Rows of the same day are summed by financeSeries.
  const caixa = entries && calendar ? [...entries, ...calendar] : null;
  return { competencia, caixa } satisfies Record<Regime, DailyBalance[] | null>;
}
