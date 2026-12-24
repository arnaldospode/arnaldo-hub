"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { signIn } from "./actions";
import { keepValues, PasswordInput } from "./fields";

export function LoginForm() {
  const [error, action, pending] = useActionState(signIn, "");
  const [visible, setVisible] = useState(false);

  return (
    <form action={action} onSubmit={keepValues(action)} className="login-form">
      <label htmlFor="email">E-mail</label>
      <div className="input-wrap">
        <Mail size={18} aria-hidden="true" />
        <input id="email" name="email" type="email" placeholder="voce@exemplo.com" autoComplete="username" required />
      </div>

      <label htmlFor="password">Senha</label>
      <PasswordInput id="password" name="password" autoComplete="current-password" placeholder="Digite sua senha" visible={visible} onToggle={() => setVisible(!visible)} />

      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="primary-button" disabled={pending} type="submit">
        {pending ? "Entrando…" : "Entrar no Hub"} <ArrowRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
}
