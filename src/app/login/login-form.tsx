"use client";

import { useActionState, useState } from "react";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { signIn } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(signIn, { message: "" });
  const [visible, setVisible] = useState(false);

  return (
    <form action={action} className="login-form">
      <label htmlFor="email">E-mail</label>
      <div className="input-wrap">
        <Mail size={18} aria-hidden="true" />
        <input id="email" name="email" type="email" placeholder="voce@exemplo.com" autoComplete="username" required />
      </div>

      <label htmlFor="password">Senha</label>
      <div className="input-wrap">
        <LockKeyhole size={18} aria-hidden="true" />
        <input id="password" name="password" type={visible ? "text" : "password"} placeholder="Digite sua senha" autoComplete="current-password" required />
        <button type="button" className="password-toggle" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>

      {state.message && <div className="form-error" role="alert">
        <p>{state.message}</p>
        {state.diagnostic && <p>Diagnóstico Sandbox · servidor respondeu · {state.diagnostic}</p>}
      </div>}
      <button className="primary-button" disabled={pending} type="submit">
        {pending ? "Entrando…" : "Entrar no Hub"} <ArrowRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
}
