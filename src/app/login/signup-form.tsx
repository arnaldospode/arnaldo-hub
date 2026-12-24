"use client";

import { useActionState } from "react";
import { confirmRegistration, registerAccount } from "./signup-actions";

export function SignupForm({ terms, privacy }: { terms: string; privacy: string }) {
  const [message, action, pending] = useActionState(registerAccount, "");
  return <form action={action} className="login-form">
    <label>Nome<input name="name" autoComplete="name" minLength={2} maxLength={120} required /></label>
    <label>E-mail<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
    <label>Senha<input name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
    <label>Confirme a senha<input name="confirmation" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></label>
    <label className="signup-consent"><input name="consent" type="checkbox" required /> <span>Li e aceito os <a href={terms} target="_blank" rel="noreferrer">Termos de uso</a> e a <a href={privacy} target="_blank" rel="noreferrer">Política de privacidade</a>.</span></label>
    <button className="primary-button" disabled={pending}>{pending ? "Enviando…" : "Criar conta grátis"}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}

export function SignupConfirmation({ token }: { token: string }) {
  const [message, action, pending] = useActionState(confirmRegistration, "");
  return <form action={action} className="login-form">
    <input type="hidden" name="token_hash" value={token} />
    <button className="primary-button" disabled={pending}>{pending ? "Confirmando…" : "Confirmar meu e-mail"}</button>
    {message && <p role="status">{message}</p>}
  </form>;
}
