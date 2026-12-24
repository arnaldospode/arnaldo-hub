"use client";

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { ArrowRight, Mail, MailCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { keepValues, NewPassword, passwordFits } from "./fields";
import { inboxFor, validEmail } from "./inbox";
import { confirmRegistration, registerAccount, resendConfirmation, type SignupState } from "./signup-actions";

export function SignupForm({ terms, privacy }: { terms: string; privacy: string }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(registerAccount, { status: "idle" });
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [dismissed, setDismissed] = useState<SignupState | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const sent = state.status === "sent" && dismissed !== state ? state : null;
  const nameError = submitted && name.trim().length < 2;
  const emailError = submitted && !validEmail(email);
  const consentError = submitted && !consent;

  function submit(event: FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    setSubmitted(true);
    const password = String(data.get("password"));
    const wrong = name.trim().length < 2 ? "name" : !validEmail(email) ? "email" : !passwordFits(password) ? "password"
      : password !== data.get("confirmation") ? "confirmation" : !consent ? "consent" : null;
    if (wrong) {
      event.preventDefault();
      (event.currentTarget.elements.namedItem(wrong) as HTMLElement).focus();
      return;
    }
    keepValues(action)(event);
  }

  return <>
    {sent && <SignupSent email={sent.email} onEdit={() => {
      setDismissed(state);
      setTimeout(() => (form.current?.elements.namedItem("email") as HTMLElement | null)?.focus());
    }} />}
    {/* Stays mounted so that correcting the e-mail does not erase the other fields. */}
    <div hidden={!!sent}>
      <h1>Crie sua conta</h1>
      <p className="signup-lead">Use todas as ferramentas por 7 dias. Não pedimos cartão.</p>
      <form ref={form} action={action} onSubmit={submit} className="login-form" noValidate>
        <label htmlFor="name">Nome</label>
        <div className="input-wrap">
          <UserRound size={18} aria-hidden="true" />
          <input id="name" name="name" autoComplete="name" value={name} onChange={event => setName(event.target.value)} maxLength={120} placeholder="Como você assina suas fotos"
            aria-invalid={nameError || undefined} aria-describedby="name-hint" required />
        </div>
        <p id="name-hint" className="field-hint" data-state="error">{nameError && "Informe seu nome."}</p>

        <label htmlFor="email">E-mail</label>
        <div className="input-wrap">
          <Mail size={18} aria-hidden="true" />
          <input id="email" name="email" type="email" inputMode="email" autoCapitalize="none" spellCheck={false} autoComplete="email" value={email} onChange={event => setEmail(event.target.value)}
            maxLength={254} placeholder="voce@exemplo.com" aria-invalid={emailError || undefined} aria-describedby="email-hint" required />
        </div>
        <p id="email-hint" className="field-hint" data-state="error">{emailError && "Informe um e-mail completo, como voce@exemplo.com."}</p>

        <NewPassword submitted={submitted} />

        <label className="signup-consent"><input name="consent" type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)}
          aria-invalid={consentError || undefined} aria-describedby="consent-hint" required /> <span>Li e aceito os <a href={terms} target="_blank" rel="noreferrer">Termos de uso</a> e a <a href={privacy} target="_blank" rel="noreferrer">Política de privacidade</a>.</span></label>
        <p id="consent-hint" className="field-hint" data-state="error">{consentError && "Marque esta opção para criar a conta."}</p>

        {state.status === "error" && !pending && <p className="form-error" role="alert">{state.message}</p>}
        <button className="primary-button" disabled={pending}>{pending ? "Criando sua conta…" : "Criar conta grátis"} {!pending && <ArrowRight size={18} aria-hidden="true" />}</button>
      </form>
      <p className="auth-switch">Já tem conta? <Link href="/login">Entrar</Link></p>
    </div>
  </>;
}

const wait = 60;

function SignupSent({ email, onEdit }: { email: string; onEdit: () => void }) {
  const [seconds, setSeconds] = useState(wait);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const title = useRef<HTMLHeadingElement>(null);
  const inbox = inboxFor(email);
  const counting = seconds > 0;

  useEffect(() => { title.current?.focus(); }, []);
  useEffect(() => {
    if (!counting) return;
    const timer = setInterval(() => setSeconds(value => value - 1), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  const resend = () => start(async () => {
    setMessage(await resendConfirmation(email));
    setSeconds(wait);
  });

  return <div className="signup-sent">
    <div className="viewfinder" aria-hidden="true">
      <MailCheck size={58} strokeWidth={1.5} />
      <i /><i /><i /><i />
    </div>
    <h1 ref={title} tabIndex={-1}>Falta só um clique</h1>
    <p>Enviamos o link de confirmação para</p>
    <p className="signup-address">{email}</p>
    <p>Abra o e-mail e toque no link. Seus 7 dias começam nessa hora.</p>
    {inbox && <a className="primary-button" href={inbox.url} target="_blank" rel="noreferrer">Abrir o {inbox.name}</a>}
    <div className="signup-help">
      <p>Não chegou? Olhe no spam e na aba Promoções.</p>
      <div>
        <button type="button" onClick={resend} disabled={pending || counting}>{pending ? "Reenviando…" : counting ? `Reenviar em ${seconds} s` : "Reenviar o link"}</button>
        <button type="button" onClick={onEdit}>Corrigir o e-mail</button>
      </div>
      <p role="status">{message}</p>
      <p>Se este e-mail já tiver uma conta, o link não chega. Nesse caso, <Link href="/login">entre com sua senha</Link>.</p>
    </div>
  </div>;
}

export function SignupConfirmation({ token }: { token: string }) {
  const [message, action, pending] = useActionState(confirmRegistration, "");
  return <form action={action} className="login-form">
    <input type="hidden" name="token_hash" value={token} />
    {message && <p className="form-error" role="alert">{message}</p>}
    <button className="primary-button" disabled={pending}>{pending ? "Confirmando…" : "Confirmar meu e-mail"}</button>
  </form>;
}
