"use client";

import { startTransition, useState, type FormEvent } from "react";
import { Check, Eye, EyeOff, LockKeyhole } from "lucide-react";

// React clears a form after its action runs. Dispatching the action from the
// submit event keeps what the person typed when the server returns an error.
export function keepValues(action: (form: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  };
}

export const minimumPassword = 8;
export const passwordFits = (value: string) => value.length >= minimumPassword && new TextEncoder().encode(value).length <= 72;

export function PasswordInput({ id, name, value, onChange, autoComplete, visible, onToggle, placeholder, invalid, describedBy, onBlur }: {
  id: string; name: string; value?: string; onChange?: (value: string) => void; autoComplete: string; visible: boolean;
  onToggle?: () => void; placeholder?: string; invalid?: boolean; describedBy?: string; onBlur?: () => void;
}) {
  return <div className="input-wrap">
    <LockKeyhole size={18} aria-hidden="true" />
    <input id={id} name={name} type={visible ? "text" : "password"} value={value} onChange={onChange && (event => onChange(event.target.value))}
      onBlur={onBlur} autoComplete={autoComplete} placeholder={placeholder} aria-invalid={invalid || undefined} aria-describedby={describedBy} required />
    {onToggle && <button type="button" className="password-toggle" aria-label={visible ? "Ocultar senha" : "Mostrar senha"} onClick={onToggle}>
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>}
  </div>;
}

// Password and confirmation, checked while the person types.
export function NewPassword({ label = "Senha", submitted }: { label?: string; submitted: boolean }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [left, setLeft] = useState({ password: false, confirmation: false });
  const long = password.length >= minimumPassword;
  const fits = passwordFits(password);
  const same = confirmation === password;
  const passwordError = !fits && (submitted || (left.password && password !== ""));
  // Warn early only when the typed text can no longer become the password.
  const confirmationError = !same && (submitted || (confirmation !== "" && (left.confirmation || !password.startsWith(confirmation))));
  const matched = same && long && confirmation !== "";
  return <>
    <label htmlFor="password">{label}</label>
    <PasswordInput id="password" name="password" value={password} onChange={setPassword} autoComplete="new-password" visible={visible}
      onToggle={() => setVisible(!visible)} onBlur={() => setLeft(value => ({ ...value, password: true }))} invalid={passwordError} describedBy="password-hint" />
    <p id="password-hint" className="field-hint" data-state={passwordError ? "error" : fits ? "ok" : undefined}>
      {fits && <Check size={14} aria-hidden="true" />}{long && !fits ? "Essa senha é longa demais. Use até 72 caracteres." : "Pelo menos 8 caracteres"}
    </p>
    <label htmlFor="confirmation">Repita a senha</label>
    <PasswordInput id="confirmation" name="confirmation" value={confirmation} onChange={setConfirmation} autoComplete="new-password" visible={visible}
      onBlur={() => setLeft(value => ({ ...value, confirmation: true }))} invalid={confirmationError} describedBy="confirmation-hint" />
    <p id="confirmation-hint" className="field-hint" role="status" data-state={confirmationError ? "error" : matched ? "ok" : undefined}>
      {matched && <Check size={14} aria-hidden="true" />}{confirmationError ? confirmation ? "As senhas não são iguais. Corrija aqui ou na senha acima." : "Repita a senha para continuar."
        : matched ? "As senhas são iguais" : ""}
    </p>
  </>;
}
