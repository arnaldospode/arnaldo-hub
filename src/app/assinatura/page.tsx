import { Brand } from "@/components/brand";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { calendarToday, prettyDate } from "@/modules/calendar/dates";
import { beginCheckout, cancelSubscription } from "@/modules/billing/actions";
import { accessState, nextDue, type Payment, type Subscription } from "@/modules/billing/model";
import { billingDB, gateway, receiptUrl } from "@/modules/billing/server";
import { legalUrls, paymentPath, planPrice } from "@/modules/billing/config";
import { syncSubscription } from "@/modules/billing/sync";
import { signOut } from "@/app/login/actions";
import "../(privado)/perfil/profile.css";

export const metadata = { title:"Minha assinatura" };

const messages: Record<string,string> = {
  enviado:"Aguardando confirmação do pagamento pelo Asaas. Atualize a página para consultar o status.",
  atualizado:"Situação do pagamento atualizada.",
  cancelado:"Checkout interrompido.",
  expirado:"O checkout expirou. Você pode iniciar outro.",
  encerrado:"Renovação cancelada.",
  erro:"Não foi possível concluir a operação. Consulte a situação da assinatura antes de tentar novamente.",
  semresposta:"Não conseguimos confirmar com o Asaas se já existe um pagamento seu. Por segurança, nenhuma cobrança nova foi aberta. Tente novamente em alguns minutos.",
  indisponivel:"Pagamento indisponível. Tente novamente mais tarde.",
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
  const { user, state } = await requireAccount();
  if (!gateway()) {
    const expires = state.trialEndsAt;
    const date = expires ? new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "long", timeStyle: "short", timeZone: "America/Sao_Paulo",
    }).format(new Date(expires)) : null;
    return <main className="profile-page subscription-page">
      <header className="profile-heading"><Brand /><h1>{state.access ? "Meu acesso" : "Seu teste gratuito terminou"}</h1></header>
      <section className="profile-card grid gap-4">
        {state.access ? <p>{date ? `Seu período gratuito termina em ${date} (horário de Brasília).` : "Sua conta tem acesso ao Hub."}</p>
          : <p>O acesso às ferramentas está suspenso. Seus eventos, projetos e lançamentos continuam guardados.</p>}
        <p>As assinaturas serão liberadas em uma próxima etapa.</p>
        {state.access && <Link className="auth-link" href="/painel">Voltar ao painel</Link>}
        <form action={signOut}><button className="auth-link">Sair</button></form>
      </section>
    </main>;
  }
  const { retorno } = await searchParams;
  // The webhook is the fast path. This check covers delayed or lost deliveries.
  if (retorno !== "atualizado" && await syncSubscription(user.id)) redirect(paymentPath + "?retorno=atualizado");
  const billing = await readBilling(user.id);
  const { terms, privacy } = legalUrls();
  const open = billing?.history.find(item=>!item.cancelled_at);
  const subscription = open ?? billing?.history[0];
  const pending = billing?.payments.find(item=>item.subscription_id===open?.id && ["PENDING","OVERDUE","REFUSED"].includes(item.status));
  const paid = billing?.payments.find(item=>item.subscription_id===open?.id && ["RECEIVED","CONFIRMED"].includes(item.status));
  const next = pending && (!paid || pending.due_date > paid.due_date) ? pending.due_date : paid ? nextDue(paid.due_date) : null;
  const now = new Date();
  const trialEnded = state.trialEndsAt && Date.parse(state.trialEndsAt) <= now.getTime() && !state.access;
  const checkoutExpired = !!open && !open.provider_subscription && Date.parse(open.checkout_expires_at) <= now.getTime();
  const canCheckout = Boolean(gateway() && terms && privacy && (!open || checkoutExpired || (open.checkout_id && !open.provider_subscription)));
  return <main className="profile-page subscription-page">
    <header className="profile-heading">
      <Brand />
      {state.access && <Link href="/perfil">Voltar ao perfil</Link>}
      <h1>Minha assinatura</h1>
      <p>Fotógrafo Esportivo Hub{process.env.BILLING_ASAAS_MODE === "sandbox" ? " · Ambiente de testes" : ""}</p>
      {trialEnded && <p role="status">Seu teste gratuito terminou. Seus dados estão guardados e o acesso volta após a confirmação do pagamento.</p>}
    </header>
    {retorno && Object.hasOwn(messages,retorno) && <p role="status">{messages[retorno]}</p>}
    {!billing ? <section className="profile-card"><p role="alert">Assinaturas indisponíveis neste ambiente.</p></section> : <>
      <section className="profile-card grid gap-4">
        <div><h2>Acesso completo</h2><p>{money.format(billing.configuration.price_cents/100)} por mês</p></div>
        <p>Calendário, Financeiro, Editor de Artes e Radar de Eventos. Renovação mensal por cartão de crédito, com cancelamento pelo perfil e sem fidelidade.</p>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div><dt>Situação</dt><dd>{accessState({today:calendarToday(now),now:now.toISOString(),subscription,payments:billing.payments,trial:billing.trial,allowed:state.privileged===true})}</dd></div>
          {subscription?.provider_subscription && <div><dt>Mensalidade contratada</dt><dd>{money.format(subscription.price_cents/100)}</dd></div>}
          {subscription?.provider_subscription && <div><dt>Contratação</dt><dd>{displayDate(subscription.created_at.slice(0,10))}</dd></div>}
          {open && pending && (!paid || pending.due_date > paid.due_date) && <div><dt>Última cobrança em aberto</dt><dd>{labels[pending.status] ?? "Em processamento"}</dd></div>}
          {next && <div><dt>Próxima cobrança estimada</dt><dd>{displayDate(next)}</dd></div>}
          {billing.trial && <div><dt>Fim do teste</dt><dd>{new Intl.DateTimeFormat("pt-BR",{dateStyle:"medium",timeStyle:"short",timeZone:"America/Sao_Paulo"}).format(new Date(billing.trial))}</dd></div>}
        </dl>
        <div className="flex flex-wrap gap-3">
          {canCheckout && <form action={beginCheckout}><button className="profile-button">{open && !checkoutExpired ? "Retomar checkout" : `Assinar por ${planPrice}/mês`}</button></form>}
        </div>
        {open && !open.provider_subscription && !canCheckout && <p>O checkout está em verificação. Atualize a página após a confirmação do Asaas.</p>}
        {gateway() && open?.provider_subscription && <form action={cancelSubscription} className="grid gap-3 justify-items-start">
          <label><input type="checkbox" name="confirm" required /> Confirmo o cancelamento da renovação mensal.</label>
          <button className="profile-button">Cancelar renovação</button>
        </form>}
        {!gateway() && <p role="status">O pagamento está temporariamente indisponível.</p>}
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
    <form action={signOut}><button className="auth-link">Sair</button></form>
  </main>;
}
