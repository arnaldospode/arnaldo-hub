"use client";

import { useState } from "react";
import { ColorField } from "./properties";
import { fonts, type Asset, type Identity } from "./model";

export function IdentityPanel({ initial, assets, onSave, onApply, onUpload }: {
  initial:Identity; assets:Asset[]; onSave:(identity:Identity)=>Promise<boolean>;
  onApply:(identity:Identity)=>void; onUpload:()=>void;
}) {
  const [identity,setIdentity]=useState(initial);
  const [saving,setSaving]=useState(false);
  const logos=assets.filter(asset=>asset.kind==="logo");
  const change=(patch:Partial<Identity>)=>setIdentity(current=>({...current,...patch}));
  return <section className="studio-stack" aria-label="Minha identidade visual">
    <h2>Minha identidade visual</h2>
    {([["name","Nome profissional"],["instagram","Instagram"],["site","Site"],["contact","Informações de contato"]] as const).map(([key,label])=>
      <label key={key}>{label}<input value={identity[key]} maxLength={key==="name"?100:key==="instagram"?150:250}
        onChange={event=>change({[key]:event.target.value})}/></label>)}
    <div className="studio-field-grid">
      {identity.colors.map((color,index)=><ColorField key={index} label={["Fundo","Destaque","Texto","Secundária"][index]}
        value={color} onChange={next=>change({colors:identity.colors.map((current,i)=>i===index?next:current)})}/>)}
    </div>
    {([["titleFont","Fonte dos títulos"],["bodyFont","Fonte auxiliar"]] as const).map(([key,label])=><label key={key}>{label}
      <select aria-label={label} value={identity[key]} onChange={event=>change({[key]:event.target.value as Identity[typeof key]})}>
        {fonts.map(font=><option key={font}>{font}</option>)}
      </select></label>)}
    {([["logo","Logotipo principal"],["watermark","Marca-d’água"]] as const).map(([key,label])=><label key={key}>{label}
      <select aria-label={label} value={identity[key]} onChange={event=>change({[key]:event.target.value})}>
        <option value="">Nenhum</option>{logos.map(logo=><option key={logo.path} value={logo.path}>{logo.name}</option>)}
      </select></label>)}
    {logos.length>0 && <details><summary>Logotipos secundários</summary>
      {logos.map(logo=><label key={logo.path} className="studio-check">
        <input type="checkbox" checked={identity.secondaryLogos.includes(logo.path)}
          disabled={!identity.secondaryLogos.includes(logo.path)&&identity.secondaryLogos.length>=8}
          onChange={event=>change({secondaryLogos:event.target.checked?[...identity.secondaryLogos,logo.path]:identity.secondaryLogos.filter(path=>path!==logo.path)})} />{logo.name}
      </label>)}
    </details>}
    <button className="studio-button" type="button" onClick={onUpload}>Enviar logotipo</button>
    <div className="studio-actions">
      <button type="button" disabled={saving} onClick={async()=>{setSaving(true); try {await onSave(identity);} finally {setSaving(false);}}}>{saving?"Salvando…":"Salvar identidade"}</button>
      <button type="button" onClick={()=>onApply(identity)}>Aplicar à arte</button>
    </div>
  </section>;
}
