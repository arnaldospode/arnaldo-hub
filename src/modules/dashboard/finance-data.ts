import "server-only";
import type { createSupabase } from "@/lib/supabase/server";
import { firstFinanceDate, type DailyBalance } from "./monthly-finance";

type DB = Awaited<ReturnType<typeof createSupabase>>;
type PaymentRow = { paid_on: string; amount: number; finance_entries: { kind: "receita" | "despesa" } };

export async function dashboardFinance(db: DB, userId: string, today: string) {
  const balances = new Map<string, DailyBalance>();
  const startDate = firstFinanceDate(today);
  const batchSize = 500;
  for (let start = 0; ; start += batchSize) {
    const { data, error } = await db.from("finance_payments").select("paid_on,amount,finance_entries!inner(kind)")
      .eq("user_id", userId)
      .in("finance_entries.kind", ["receita", "despesa"]).neq("finance_entries.state", "cancelado")
      .gte("paid_on", startDate).lte("paid_on", today)
      .order("paid_on").order("id").range(start, start + batchSize - 1).returns<PaymentRow[]>();
    if (error) return null;
    for (const row of data) {
      const balance = balances.get(row.paid_on) ?? { date: row.paid_on, revenue: 0, expenses: 0 };
      if (row.finance_entries.kind === "receita") balance.revenue += row.amount;
      else balance.expenses += row.amount;
      balances.set(row.paid_on, balance);
    }
    if (data.length < batchSize) return [...balances.values()];
  }
}
