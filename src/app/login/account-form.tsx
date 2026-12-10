"use client";

import { useActionState } from "react";
import { requestRecovery, setAccountPassword } from "./account-actions";

export function AccountForm({ token }: { token?: { hash: string; type: "invite" | "recovery" } }) {
  const [message, action, pending] = useActionState(token ? setAccountPassword : requestRecovery, "");
  return <form action={action} className="login-form">
    {token ? <>
      <input type="hidden" name="token_hash" value={token.hash} />
      <input type="hidden" name="type" value={token.type} />
      <label htmlFor="new-password">Nova senha</label>
      <div className="input-wrap"><input id="new-password" name="password" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></div>
      <label htmlFor="confirmation">Confirme a senha</label>
      <div className="input-wrap"><input id="confirmation" name="confirmation" type="password" autoComplete="new-password" required minLength={8} maxLength={72} /></div>
    </> : <>
      <label htmlFor="recovery-email">E-mail</label>
      <div className="input-wrap"><input id="recovery-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>
    </>}
    {message && <p className="form-error" role="status">{message}</p>}
    <button className="primary-button" disabled={pending}>{pending ? "Aguarde…" : token ? "Salvar senha" : "Enviar link"}</button>
  </form>;
}
