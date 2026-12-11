export const metadata = { title: "Política de Privacidade do Sandbox" };

export default function SandboxPrivacy() {
  return (
    <article className="grid gap-4">
      <h1 className="text-3xl font-semibold">Política de Privacidade do Sandbox</h1>
      <p>Esta página descreve o tratamento de dados na prévia de testes do Fotógrafo Esportivo Hub.</p>
      <h2 className="text-xl font-semibold">Dados usados no teste</h2>
      <p>O Supabase de teste gerencia a conta e armazena os registros criados na prévia. Cookies de sessão mantêm o acesso durante a navegação. A aplicação usa a Vercel para hospedagem e pode registrar informações técnicas para investigar falhas.</p>
      <h2 className="text-xl font-semibold">Checkout</h2>
      <p>Os dados informados no checkout são enviados ao Asaas Sandbox. O Hub registra informações necessárias à simulação, como o identificador, o valor e a situação do pagamento. O Hub não coleta o número completo nem o código de segurança do cartão.</p>
      <h2 className="text-xl font-semibold">Cuidados com os dados</h2>
      <p>Use dados fictícios de clientes e cartões de teste. Para solicitar a remoção dos dados da sua conta de teste, entre em contato com o responsável que lhe concedeu acesso à prévia.</p>
    </article>
  );
}
