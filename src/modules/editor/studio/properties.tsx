"use client";

import { useState } from "react";
import { fonts, type Layer } from "./model";

export function ColorField({ label, value, onChange }: { label:string; value:string; onChange:(value:string)=>void }) {
  const [draft,setDraft]=useState<string|null>(null);
  return <label className="studio-color-label">{label}<span className="studio-color-input">
    <input type="color" aria-label={`Seletor: ${label}`} value={value} onChange={event=>{setDraft(null);onChange(event.target.value);}} />
    <input aria-label={`HEX: ${label}`} value={draft??value} maxLength={7} spellCheck={false}
      onChange={event=>{
        const value=event.target.value;
        setDraft(value);
        if(/^#[a-f\d]{6}$/i.test(value)) onChange(value);
      }} onBlur={()=>setDraft(null)} />
    </span></label>;
}

export function Properties({ layer, update, replace, align }: {
  layer:Layer; update:(patch:Partial<Layer>)=>void; replace:()=>void;
  align:(axis:"left"|"center"|"right"|"top"|"middle"|"bottom")=>void;
}) {
  function number(key: keyof Layer, label:string, min:number, max:number, step=1) {
    return <label key={key}>{label}<input type="number" value={Number((layer[key] as number).toFixed(2))} min={min} max={max} step={step}
      onChange={event=>{if(Number.isFinite(event.target.valueAsNumber)) update({[key]:Math.max(min,Math.min(max,event.target.valueAsNumber))});}} /></label>;
  }
  function check(key: "gradient", label:string) {
    return <label className="studio-check"><input type="checkbox" checked={layer[key]} onChange={event=>update({[key]:event.target.checked})} /> {label}</label>;
  }
  const visual=layer.kind==="image"||layer.kind==="logo";
  return <fieldset className="studio-properties" disabled={layer.locked || layer.hidden}>
    <label>Nome da camada<input value={layer.name} maxLength={100} onChange={event=>update({name:event.target.value})} /></label>
    {layer.kind==="text" && <>
      <label>Texto<textarea aria-label="Texto" rows={3} value={layer.text} maxLength={2200} onChange={event=>update({text:event.target.value})} /></label>
      <label>Fonte<select aria-label="Fonte" value={layer.font} onChange={event=>update({font:event.target.value as Layer["font"]})}>{fonts.map(font=><option key={font}>{font}</option>)}</select></label>
      <div className="studio-field-grid">
        {number("size","Tamanho da fonte",6,1200)}{number("weight","Peso",100,900,100)}
        {number("spacing","Entre letras",-30,200,.5)}{number("leading","Entre linhas",.4,4,.05)}
      </div>
      <label>Alinhamento do texto<select aria-label="Alinhamento do texto" value={layer.align} onChange={event=>update({align:event.target.value as Layer["align"]})}>
        <option value="left">Esquerda</option><option value="center">Centro</option><option value="right">Direita</option>
      </select></label>
    </>}
    <details open><summary>Posição e tamanho</summary>
      <div className="studio-field-grid">
        {number("x","Posição X",-12000,12000)}{number("y","Posição Y",-12000,12000)}
        {number("w","Largura",1,12000)}{number("h","Altura",1,12000)}
        {number("rotation","Rotação",-3600,3600)}{number("opacity","Opacidade",0,1,.05)}
      </div>
      <div className="studio-actions" aria-label="Alinhar à arte">
        {Object.entries({left:"Esq.",center:"Centro X",right:"Dir.",top:"Topo",middle:"Centro Y",bottom:"Base"}).map(([key,label])=>
          <button type="button" key={key} onClick={()=>align(key as Parameters<typeof align>[0])}>{label}</button>)}
      </div>
    </details>
    <details><summary>{visual?"Recorte e ajustes":"Cor e efeitos"}</summary>
      {visual && <>
        <button type="button" className="studio-button" onClick={replace}>Substituir imagem</button>
        <label>Enquadramento<select aria-label="Enquadramento" value={layer.fit} onChange={event=>update({fit:event.target.value as Layer["fit"]})}><option value="cover">Preencher</option><option value="contain">Imagem inteira</option></select></label>
        <div className="studio-field-grid">
          {number("crop","Zoom do recorte",1,8,.05)}{number("cropX","Recorte X",-1,1,.05)}
          {number("cropY","Recorte Y",-1,1,.05)}{number("brightness","Brilho",0,3,.05)}
          {number("contrast","Contraste",0,3,.05)}{number("saturation","Saturação",0,3,.05)}
          {number("overlay","Opacidade da sobreposição",0,1,.05)}
        </div>
      </>}
      <ColorField label={visual?"Cor da sobreposição":"Cor principal"} value={layer.color} onChange={color=>update({color})}/>
      {check("gradient","Aplicar gradiente")}
      {layer.gradient && <ColorField label="Cor secundária" value={layer.secondary} onChange={secondary=>update({secondary})}/>}
      {layer.kind==="text" && <>
        <div className="studio-field-grid">{number("outline","Espessura do contorno",0,35,.5)}{number("shadow","Intensidade da sombra",0,100)}</div>
        <ColorField label="Cor do contorno" value={layer.outlineColor} onChange={outlineColor=>update({outlineColor})}/>
        <ColorField label="Cor da sombra" value={layer.shadowColor} onChange={shadowColor=>update({shadowColor})}/>
      </>}
    </details>
  </fieldset>;
}
