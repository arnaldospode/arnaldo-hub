import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { calendarToday, prettyDate } from "@/modules/calendar/dates";
import { beginCheckout, cancelSubscription, startTrial } from "@/modules/billing/actions";
import { accessState, nextDue, type Payment, type Subscription } from "@/modules/billing/model";
import { billingDB, isPilot, legalUrls, receiptUrl } from "@/modules/billing/server";
import "../profile.css";

export const metadata = { title:"Minha assinatura" };

const messages: Record<string,string> = {
  teste:"Período de teste iniciado.",
  enviado:"Retorno do checkout recebido. A situação será atualizada após a confirmação do Asaas.",
  cancelado:"Checkout interrompido.",
  expirado:"O checkout expirou.",
  encerrado:"Renovação cancelada no Sandbox.",
  erro:"Não foi possível concluir a operação. Consulte a situação da assinatura antes de tentar novamente.",
  indisponivel:"Operação indisponível neste ambiente.",
  documentos:"Os links de Termos de Uso e Política de Privacidade estão indisponíveis.",
  "url-retorno":"A variável BILLING_SANDBOX_RETURN_URL precisa conter a URL HTTPS da prévia.",
  "chave-asaas":"A variável ASAAS_SANDBOX_API_KEY está ausente ou não tem o formato de uma chave do Asaas Sandbox.",
  "token-webhook":"A variável ASAAS_SANDBOX_WEBHOOK_TOKEN precisa conter pelo menos 32 caracteres.",
};
const labels: Record<string,string> = {
  RECEIVED:"Pago",CONFIRMED:"Confirmado",PENDING:"Pendente",OVERDUE:"Vencido",REFUSED:"Recusado",REFUNDED:"Estornado",
};
const money = new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"});
const displayDate = (value: string) => prettyDate(value,{dateStyle:"medium"});

async function readBilling(userId: string) {
  try {
    const db = billingDB();
    const [configuration, trial, subscriptions] = await Promise.all([
      db.from("billing_configuration").select("*").single(),
      db.from("billing_trials").select("expires_at").eq("user_id",userId).maybeSingle(),
      db.from("billing_subscriptions").select("*").eq("user_id",userId).order("created_at",{ascending:false}).limit(50),
    ]);
    if (configuration.error || trial.error || subscriptions.error) return null;
    const history: Subscription[] = subscriptions.data;
    const entries = history.length
      ? await db.from("billing_payments").select("*").in("subscription_id",history.map(item=>item.id)).order("due_date",{ascending:false}).limit(100)
      : { data:[],error:null };
    if (entries.error) return null;
    return { configuration:configuration.data,trial:trial.data?.expires_at,history,payments:entries.data as Payment[] };
  } catch {
    return null;
  }
}

export default async function SubscriptionPage({ searchParams }: { searchParams:Promise<{ retorno?:string }> }) {
  const user = await requireUser();
  if (!isPilot(user.id)) notFound();
  const [{ retorno }, billing] = await Promise.all([searchParams,readBilling(user.id)]);
  const { terms, privacy } = legalUrls();
  const open = billing?.history.find(item=>!item.cancelled_at);
  const subscription = open ?? billing?.history[0];
  const pending = billing?.payments.find(item=>item.subscription_id===open?.id && ["PENDING","OVERDUE","REFUSED"].includes(item.status));
  const paid = billing?.payments.find(item=>item.subscription_id===open?.id && ["RECEIVED","CONFIRMED"].includes(item.status));
  const next = pending?.due_date ?? (paid ? nextDue(paid.due_date) : null);
  const now = new Date();
  const trialActive = !!billing?.trial && Date.parse(billing.trial)>now.getTime();
  const canCheckout = !trialActive && (!open || (!!open.checkout_id && !open.provider_subscription && Date.parse(open.checkout_expires_at)>now.getTime()));
  return <section className="profile-page">
    <header className="profile-heading">
      <Link href="/perfil">Voltar ao perfil</Link>
      <h1>Minha assinatura</h1>
      <p>Fotógrafo Esportivo Hub · ambiente de testes do Asaas</p>
    </header>
    {retorno && Object.hasOwn(messages,retorno) && <p role="status">{messages[retorno]}</p>}
    {!billing ? <section className="profile-card"><p role="alert">Assinaturas indisponíveis neste ambiente.</p></section> : <>
      <section className="profile-card grid gap-4">
        <div><h2>Acesso completo</h2><p>{money.format(billing.configuration.price_cents/100)} por mês</p></div>
        <p>Calendário, Financeiro, Editor de Artes e Radar de Eventos. Renovação mensal por cartão de crédito, com cancelamento pelo perfil e sem fidelidade.</p>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt>Situação</dt><dd>{accessState({today:calendarToday(now),now:now.toISOString(),subscription,payments:billing.payments,trial:billing.trial,graceDays:billing.configuration.grace_days,allowed:user.app_metadata.billing_free_access===true})}</dd></div>
          {subscription?.provider_subscription && <div><dt>Mensalidade contratada</dt><dd>{money.format(subscription.price_cents/100)}</dd></div>}
          {subscription?.provider_subscription && <div><dt>Contratação</dt><dd>{displayDate(subscription.created_at.slice(0,10))}</dd></div>}
          {next && <div><dt>Próxima cobrança estimada</dt><dd>{displayDate(next)}</dd></div>}
          {billing.trial && <div><dt>Fim do teste</dt><dd>{new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(new Date(billing.trial))}</dd></div>}
        </dl>
        <div className="flex flex-wrap gap-3">
          {!billing.trial && !subscription && billing.configuration.trial_days>0 && <form action={startTrial}><button className="profile-button">Iniciar teste de {billing.configuration.trial_days} dias</button></form>}
          {canCheckout && terms && privacy && <form action={beginCheckout}><button className="profile-button">{open ? "Retomar checkout" : "Assinar no Sandbox"}</button></form>}
        </div>
        {open && !open.provider_subscription && !canCheckout && <p>O checkout está em verificação. Atualize a página após a confirmação do Asaas.</p>}
        {open?.provider_subscription && <form action={cancelSubscription} className="grid gap-3 justify-items-start">
          <label><input type="checkbox" name="confirm" required /> Confirmo o cancelamento da renovação mensal.</label>
          <button className="profile-button">Cancelar renovação</button>
        </form>}
        <p>O Asaas processa os dados do cartão em uma página de pagamento própria.</p>
        {terms && privacy && <p className="flex flex-wrap gap-4"><a href={terms}>Termos de uso</a><a href={privacy}>Política de privacidade</a></p>}
      </section>
      <section className="profile-card grid gap-3"><h2>Histórico de pagamentos</h2>
        {billing.payments.length===0 ? <p>Nenhum pagamento registrado.</p> : <ul className="grid gap-3">
          {billing.payments.map(item=>{
            const receipt=receiptUrl(item.receipt_url);
            return <li key={item.provider_id} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <time dateTime={item.due_date}>{displayDate(item.due_date)}</time>
              <strong>{money.format(item.amount_cents/100)}</strong>
              <span>{labels[item.status] ?? "Em processamento"}</span>
              {receipt && <a href={receipt} target="_blank" rel="noopener noreferrer">Comprovante</a>}
            </li>;
          })}
        </ul>}
      </section>
    </>}
  </section>;
}
