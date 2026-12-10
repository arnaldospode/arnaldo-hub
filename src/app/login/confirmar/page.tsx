import Link from "next/link";
import { AccountForm } from "../account-form";
import { AccountPage } from "../account-page";

export const metadata = { title: "Confirmar acesso", referrer: "no-referrer" as const };

export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const { token_hash, type } = await searchParams;
  if (typeof token_hash !== "string" || !/^[a-zA-Z0-9_-]{16,256}$/.test(token_hash) || (type !== "invite" && type !== "recovery")) {
    return <AccountPage title="Link inválido">
      <p>Confira se o endereço recebido por e-mail está completo.</p>
      <Link className="auth-link" href="/login/recuperar">Solicitar recuperação de senha</Link>
    </AccountPage>;
  }
  return <AccountPage title={type === "invite" ? "Confirme sua conta" : "Defina sua nova senha"}>
    <AccountForm token={{ hash: token_hash, type }} />
  </AccountPage>;
}
