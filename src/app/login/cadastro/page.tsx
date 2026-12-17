import { commercialSignup } from "@/modules/billing/config";
import { AccountPage } from "../account-page";
import { SignupForm } from "../signup-form";

export const metadata = { title: "Criar conta grátis" };

export default function SignupPage() {
  const legal = commercialSignup();
  return <AccountPage title="Criar conta grátis">
    {legal ? <>
      <p>Use todas as ferramentas por 7 dias após confirmar seu e-mail. O teste dispensa cartão.</p>
      <SignupForm terms={legal.terms} privacy={legal.privacy} />
    </> : <p>As novas contas ainda estão em fase de preparação. Se você já tem uma conta ou recebeu um convite, o login continua disponível.</p>}
  </AccountPage>;
}
