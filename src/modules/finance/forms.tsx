"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { money } from "@/modules/calendar/model";
import { deletePayment, editCalendarAmount, saveAccount, saveEntry, savePayment, uploadReceipt } from "./actions";
import { defaults, inputMoney, kinds, methods, net, parseCents, recurrenceKinds, remaining, schedule,
  type Account, type Entry, type FinancialData, type Kind, type Payment, type Recurrence } from "./model";

export function Modal({ title, close, children }: { title:string;close:()=>void;children:ReactNode }){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog className="fin-dialog" ref={ref} aria-label={title} onCancel={event=>{event.preventDefault();close();}}>
    <header><h2>{title}</h2><button type="button" className="icon-button" aria-label="Fechar" onClick={close}><X size={17}/></button></header>
    {children}
  </dialog>;
}

export const read=(form:FormData,key:string)=>String(form.get(key)??"").trim();
export const maybe=(form:FormData,key:string)=>read(form,key)||null;
const moneyFrom=(form:FormData,key:string,signed=false)=>parseCents(read(form,key)||"0",signed);
const fieldNumber=(value:unknown)=>typeof value==="number"?value:0;

export function EntriesForm({ data,entry,initialKind,duplicate,done }: {
  data:FinancialData;entry?:Entry;initialKind:Kind;duplicate?:boolean;done:(message:string)=>void;
}){
  const existing=duplicate?undefined:entry;
  const request=useRef(crypto.randomUUID());
  const [kind,setKind]=useState<Kind>(entry?.kind??initialKind);
  const [recurrence,setRecurrence]=useState<Recurrence>("nenhuma");
  const [count,setCount]=useState(2);
  const [amount,setAmount]=useState(entry?inputMoney(entry.gross):"");
  const [fee,setFee]=useState(inputMoney(entry?.fee??0));
  const [feeMode,setFeeMode]=useState<"manual"|"plataforma"|"liquido">("manual");
  const [platform,setPlatform]=useState(entry?.platform??"");
  const [first,setFirst]=useState(entry?.due??data.today);
  const [dueEdited,setDueEdited]=useState(Boolean(entry));
  const [attachment,setAttachment]=useState(duplicate?null:entry?.attachment??null);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState("");
  const projected=Boolean(existing?.calendar_field);
  const gross=parseCents(amount)??0;
  const rate=fieldNumber(data.settings.find(s=>s.kind==="plataforma"&&s.name.toLowerCase()===platform.toLowerCase())?.details.rate);
  const commission=kind!=="receita"||feeMode==="liquido"?0:feeMode==="plataforma"
    ? Number((BigInt(gross)*BigInt(Math.round(rate*100))+BigInt(5000))/BigInt(10000))
    : parseCents(fee)??0;
  const optionalCategories=data.settings.filter(item=>item.kind==="categoria"&&item.details.kind===kind);
  const categories=[...new Set([...defaults[kind],...optionalCategories.filter(item=>!item.details.parent).map(item=>item.name)])];
  const allPlatforms=[...new Set(["Fotto","Fotomix","Foco Radical","Venda direta",...data.settings.filter(s=>s.kind==="plataforma").map(s=>s.name),...data.events.map(event=>event.platform).filter(Boolean)])];
  const installmentPreview=recurrence==="parcelas"&&Number.isInteger(count)&&count>=2&&count<=120?schedule(first||data.today,recurrence,count,gross,commission):[];

  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");
    const form=new FormData(event.currentTarget);
    if(parseCents(amount)===null||(kind==="receita"&&feeMode==="manual"&&parseCents(fee)===null)||commission>gross){
      setError("Informe valores válidos. A comissão não pode superar o faturamento.");return;
    }
    setPending(true);
    try {
      if(projected&&existing){
        const result=await editCalendarAmount({event:existing.event_id,field:existing.calendar_field,expected:existing.gross,
          expected_fee:existing.fee,amount:gross,commission});
        if("error" in result)return setError(result.error);
        done("Valores do evento atualizados.");return;
      }
      let proof=attachment;
      const file=form.get("receipt");
      if(file instanceof File&&file.size){
        const upload=new FormData();upload.set("file",file);
        const result=await uploadReceipt(upload);
        if("error" in result)return setError(result.error);
        if("path" in result){proof=result.path;setAttachment(proof);}
      }
      const resale=moneyFrom(form,"resale");
      if(kind==="investimento"&&resale===null)return setError("Informe um valor de revenda válido.");
      const result=await saveEntry({
        id:existing?.id??null,request:request.current,kind,description:read(form,"description"),
        category:read(form,"category"),subcategory:read(form,"subcategory"),gross,fee:commission,
        competence:read(form,"competence"),due:kind==="transferencia"?read(form,"competence"):first,
        state:kind==="transferencia"?"pendente":read(form,"state"),method:read(form,"method"),platform:kind==="receita"?platform:"",
        notes:read(form,"notes"),attachment:proof,account_id:maybe(form,"account_id"),to_account_id:kind==="transferencia"?maybe(form,"to_account_id"):null,
        event_id:kind==="transferencia"?null:maybe(form,"event_id"),recurrence:existing?"nenhuma":recurrence,count:existing||recurrence==="nenhuma"?1:count,
        future:form.has("future"),details:kind==="investimento"?{purchase:read(form,"purchase"),resale,warranty:read(form,"warranty"),depreciation:Number(read(form,"depreciation")||0)}:{},
      });
      if("error" in result)return setError(result.error);
      done(existing?"Lançamento atualizado.":recurrence==="nenhuma"?"Lançamento cadastrado.":"Série cadastrada.");
    } catch {setError("A conexão falhou. Os campos foram mantidos para tentar novamente.");}
    finally{setPending(false);}
  }
  return <form onSubmit={submit} className="fin-form">
    <fieldset disabled={pending}>
      {projected ? <p className="fin-note">Os valores abaixo são editados diretamente no evento de origem.</p> : <>
        {!entry&&<label>Tipo<select aria-label="Tipo" value={kind} onChange={event=>{setKind(event.target.value as Kind);setRecurrence("nenhuma");}}>
          {Object.entries(kinds).map(([value,label])=><option key={value} value={value}>{label}</option>)}
        </select></label>}
        <label>Descrição<input name="description" required maxLength={180} defaultValue={entry?.description}/></label>
      </>}
      <div className="fin-form-grid">
        <label>{kind==="receita"?"Valor bruto (R$)":"Valor (R$)"}<input inputMode="decimal" value={amount} onChange={event=>setAmount(event.target.value)} required/></label>
        {!projected&&<label>{kind==="transferencia"?"Data da transferência":"Data de competência"}<input name="competence" type="date" required defaultValue={duplicate?data.today:entry?.competence??data.today} onChange={event=>{if(!dueEdited)setFirst(event.target.value);}}/></label>}
      </div>
      {!projected&&kind==="transferencia"&&<div className="fin-form-grid">
        <label>Conta de origem<select name="account_id" required defaultValue={entry?.account_id??""}><option value="">Selecionar</option>{data.accounts.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Conta de destino<select name="to_account_id" required defaultValue={entry?.to_account_id??""}><option value="">Selecionar</option>{data.accounts.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      </div>}
      {kind==="investimento"&&<label>Data da compra<input name="purchase" type="date" required defaultValue={String(entry?.details.purchase??data.today)}/></label>}
      <details className="fin-form-extra" open={projected}>
      <summary>Mais opções</summary>
      {!projected&&kind!=="transferencia"&&<div className="fin-form-grid">
          <label>Categoria<input list="fin-categories" name="category" maxLength={120} defaultValue={entry?.category}/></label>
          <datalist id="fin-categories">{categories.map(category=><option key={category} value={category}/>)}</datalist>
          <label>Subcategoria<input list="fin-subcategories" name="subcategory" maxLength={120} defaultValue={entry?.subcategory}/></label>
          <datalist id="fin-subcategories">{optionalCategories.filter(item=>item.details.parent).map(item=><option key={item.id} value={item.name}/>)}</datalist>
        </div>}
      {kind==="receita"&&<div className="fin-form-grid">
        {feeMode==="manual"&&<label>Comissões e taxas (R$)<input inputMode="decimal" value={fee} onChange={event=>setFee(event.target.value)}/></label>}
        {!projected&&<label>Plataforma<input list="fin-platforms" value={platform} maxLength={120} onChange={event=>setPlatform(event.target.value)}/></label>}
        <datalist id="fin-platforms">{allPlatforms.map(item=><option key={item} value={item}/>)}</datalist>
        <label>Comissão<select aria-label="Comissão" value={feeMode} onChange={event=>setFeeMode(event.target.value as typeof feeMode)}>
          <option value="manual">Informar valor manual</option>{!projected&&<option value="plataforma">Usar taxa da plataforma ({rate}%)</option>}<option value="liquido">Valor informado já é líquido</option>
        </select></label>
        <span className="fin-note">Valor líquido <strong>{money(gross-commission)}</strong></span>
      </div>}
      {!projected&&<>
        <div className="fin-form-grid">
          {kind!=="transferencia"&&<label>Vencimento / previsão<input type="date" value={first} onChange={event=>{setFirst(event.target.value);setDueEdited(true);}}/></label>}
          {kind!=="transferencia"&&<label>Situação<select aria-label="Situação" name="state" defaultValue={duplicate?"pendente":entry?.state??"pendente"}>
            <option value="pendente">Pendente</option><option value="previsto">Previsto</option><option value="cancelado">Cancelado</option>
          </select></label>}
          {kind!=="transferencia"&&<label>Conta financeira<select name="account_id" defaultValue={entry?.account_id??""}>
            <option value="">Selecionar</option>{data.accounts.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
          </select></label>}
          {kind!=="transferencia"&&<><label>Forma de pagamento<input name="method" list="fin-methods" defaultValue={entry?.method} maxLength={100}/></label>
            <datalist id="fin-methods">{methods.map(item=><option key={item} value={item}/>)}</datalist>
            <label>Evento vinculado<select aria-label="Evento vinculado" name="event_id" defaultValue={entry?.event_id??""}>
              <option value="">Sem evento</option>{data.events.map(item=><option key={item.id} value={item.id}>{item.title} · {item.event_date}</option>)}
            </select></label></>}
        </div>
        {kind!=="transferencia"&&!existing&&<div className="fin-form-grid">
          <label>Frequência<select aria-label="Frequência" value={recurrence} onChange={event=>setRecurrence(event.target.value as Recurrence)}>
            {Object.entries(recurrenceKinds).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select></label>
          {recurrence!=="nenhuma"&&<label>{recurrence==="parcelas"?"Número de parcelas":"Número de ocorrências"}<input type="number" min={2} max={120}
            value={count} onChange={event=>setCount(event.target.valueAsNumber||2)}/></label>}
          {installmentPreview.length>0&&<p className="fin-note">Primeira parcela {money(installmentPreview[0].gross)} · Última {money(installmentPreview.at(-1)?.gross??0)}</p>}
        </div>}
        {existing&&existing.occurrences>1&&<label className="fin-check"><input name="future" type="checkbox"/> Aplicar nesta e nas próximas ocorrências</label>}
        {kind==="investimento"&&<div className="fin-form-grid">
          <label>Revenda estimada (R$)<input inputMode="decimal" name="resale" defaultValue={inputMoney(fieldNumber(entry?.details.resale))}/></label>
          <label>Garantia<input name="warranty" maxLength={120} defaultValue={String(entry?.details.warranty??"")}/></label>
          <label>Depreciação anual (%)<input name="depreciation" type="number" min={0} max={100} step=".1" defaultValue={fieldNumber(entry?.details.depreciation)}/></label>
        </div>}
        <label>Observações<textarea name="notes" maxLength={3000} rows={3} defaultValue={entry?.notes}/></label>
        <label>Comprovante <input type="file" name="receipt" accept="application/pdf,image/jpeg,image/png,image/webp"/></label>
        {attachment&&<div className="fin-actions"><a href={`/ferramentas/financeiro/comprovante?arquivo=${encodeURIComponent(attachment)}`}>Baixar comprovante</a>
          <button type="button" className="cal-button" onClick={()=>setAttachment(null)}>Remover vínculo</button></div>}
      </>}
      </details>
      {error&&<p className="form-error" role="alert">{error}</p>}
      <button className="primary-button fin-primary" type="submit">{pending?"Salvando…":"Salvar lançamento"}</button>
    </fieldset>
  </form>;
}

export function PaymentForm({entry,data,payments,done}:{entry:Entry;data:FinancialData;payments:Payment[];done:(message:string)=>void}){
  const request=useRef(crypto.randomUUID());
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  const [confirm,setConfirm]=useState<string|null>(null);
  const balance=remaining(entry,payments);
  const isIncome=entry.kind==="receita";
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");setPending(true);
    const form=new FormData(event.currentTarget);
    try {
      const result=await savePayment({id:request.current,entry_id:entry.id,account_id:maybe(form,"account_id"),amount:moneyFrom(form,"amount"),paid_on:read(form,"date")});
      if("error" in result)return setError(result.error);
      done(isIncome?"Recebimento registrado.":"Pagamento registrado.");
    } catch {setError("Falha de conexão. Tente novamente.");}
    finally{setPending(false);}
  }
  async function remove(id:string){
    setPending(true);setError("");
    try{
      const result=await deletePayment(id);
      if("error" in result)return setError(result.error);
      done("Baixa estornada.");
    }catch{setError("Não foi possível estornar a baixa.");}
    finally{setPending(false);}
  }
  return <form className="fin-form" onSubmit={submit}>
    <fieldset disabled={pending}>
      <p>{entry.description}</p><p className="fin-note">Total líquido {money(net(entry))} · Em aberto {money(balance)}</p>
      {payments.map(payment=><div className="fin-payment-row" key={payment.id}><span>{payment.paid_on} · {money(payment.amount)}</span>
        {confirm===payment.id?<><button type="button" className="cal-button" onClick={()=>setConfirm(null)}>Voltar</button><button type="button" className="cal-button" onClick={()=>void remove(payment.id)}>Confirmar estorno</button></>
         :<button type="button" className="cal-button" onClick={()=>setConfirm(payment.id)}>Estornar baixa</button>}</div>)}
      {balance>0&&<>
        <div className="fin-form-grid">
          <label>Valor da baixa (R$)<input name="amount" inputMode="decimal" required defaultValue={inputMoney(balance)}/></label>
          <label>{isIncome?"Data de recebimento":"Data de pagamento"}<input name="date" type="date" required max={data.today} defaultValue={data.today}/></label>
        </div>
        <label>Conta da baixa<select aria-label="Conta da baixa" name="account_id" defaultValue={entry.account_id??""}><option value="">Sem conta</option>
          {data.accounts.map(account=><option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
        <button type="submit" className="primary-button fin-primary">{isIncome?"Registrar recebimento":"Registrar pagamento"}</button>
      </>}
      {error&&<p className="form-error" role="alert">{error}</p>}
    </fieldset>
  </form>;
}

export function AccountForm({account,today,done}:{account?:Account;today:string;done:(message:string)=>void}){
  const [error,setError]=useState(""),[pending,setPending]=useState(false);
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");setPending(true);
    const form=new FormData(event.currentTarget);
    try{
      const result=await saveAccount({id:account?.id??null,name:read(form,"name"),institution:read(form,"institution"),
        color:read(form,"color"),opening:moneyFrom(form,"opening",true),opening_date:read(form,"date")});
      if("error" in result)return setError(result.error);
      done("Conta salva.");
    }catch{setError("Não foi possível salvar a conta.");}finally{setPending(false);}
  }
  return <form className="fin-form" onSubmit={submit}><fieldset disabled={pending}>
    <label>Nome da conta<input name="name" maxLength={100} required defaultValue={account?.name}/></label>
    <label>Instituição<input name="institution" maxLength={140} defaultValue={account?.institution}/></label>
    <div className="fin-form-grid"><label>Saldo inicial (R$)<input name="opening" inputMode="decimal" defaultValue={inputMoney(account?.opening??0)}/></label>
      <label>Data do saldo inicial<input name="date" type="date" required defaultValue={account?.opening_date??today}/></label></div>
    <label>Cor da conta<input name="color" type="color" defaultValue={account?.color??"#d4fa52"}/></label>
    {error&&<p className="form-error" role="alert">{error}</p>}
    <button className="primary-button fin-primary" type="submit">Salvar conta</button>
  </fieldset></form>;
}
