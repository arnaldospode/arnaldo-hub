import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { Finance } from "@/modules/finance/finance";
import { loadFinance } from "@/modules/finance/data";
import "./finance.css";

export const metadata = { title: "Financeiro" };

export default async function FinancePage() {
  const user = await requireUser();
  const data = await loadFinance(user.id);
  if (!data) return <section className="finance-page fin-card"><h1>Financeiro</h1><p>Não foi possível carregar os dados financeiros.</p><Link href="/painel">Voltar ao painel</Link></section>;
  return <Finance data={data} />;
}
