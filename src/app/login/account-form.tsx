"use client";

import { useActionState, useState, type FormEvent } from "react";
import { requestRecovery, setAccountPassword } from "./account-actions";
import { keepValues, NewPassword, passwordFits } from "./fields";

export function AccountForm({ token }: { token?: { hash: string; type: "invite" | "recovery" } }) {
  const [message, action, pending] = useActionState(token ? setAccountPassword : requestRecovery, "");
  const [submitted, setSubmitted] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    setSubmitted(true);
    const password = String(data.get("password"));
    const wrong = !token ? null : !passwordFits(password) ? "password" : password !== data.get("confirmation") ? "confirmation" : null;
    if (wrong) {
      event.preventDefault();
      (event.currentTarget.elements.namedItem(wrong) as HTMLElement).focus();
      return;
    }
    keepValues(action)(event);
  }
  return <form action={action} onSubmit={submit} noValidate={!!token} className="login-form">
    {token ? <>
      <input type="hidden" name="token_hash" value={token.hash} />
      <input type="hidden" name="type" value={token.type} />
      <NewPassword label="Nova senha" submitted={submitted} />
    </> : <>
      <label htmlFor="recovery-email">E-mail</label>
      <div className="input-wrap"><input id="recovery-email" name="email" type="email" autoComplete="email" required maxLength={254} /></div>
    </>}
    {message && <p className="form-error" role="status">{message}</p>}
    <button className="primary-button" disabled={pending}>{pending ? "Aguarde…" : token ? "Salvar senha" : "Enviar link"}</button>
  </form>;
}
