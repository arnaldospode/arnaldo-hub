import { AccountPage } from "../account-page";
import { SignupConfirmation } from "../signup-form";

export const metadata = { title: "Confirmar cadastro", referrer: "no-referrer" as const };

export default async function ConfirmSignup({ searchParams }: { searchParams: Promise<{ token_hash?: string }> }) {
  const { token_hash: token } = await searchParams;
  return <AccountPage title="Confirme seu e-mail">
    {typeof token === "string" && /^[a-zA-Z0-9_-]{16,256}$/.test(token)
      ? <><p>Confirme seu endereço para acessar o Hub e iniciar seus 7 dias de teste.</p><SignupConfirmation token={token} /></>
      : <p>Confira o link de confirmação enviado por e-mail.</p>}
  </AccountPage>;
}
