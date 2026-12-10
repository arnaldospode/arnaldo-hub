import { AccountForm } from "../account-form";
import { AccountPage } from "../account-page";

export const metadata = { title: "Recuperar senha", referrer: "no-referrer" as const };

export default function RecoveryPage() {
  return <AccountPage title="Recuperar senha">
    <p>Informe o e-mail associado à sua conta.</p>
    <AccountForm />
  </AccountPage>;
}
