"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { ArrowDown, ArrowUp, Copy, Download, Eye, EyeOff, FolderOpen, Group, Images as ImageIcon, Layers, Lock, Plus, Redo2, Shapes, Trash2, Type, Undo2, Ungroup, Unlock } from "lucide-react";
import { removeProject, saveIdentity, saveProject, uploadStudioAsset } from "./actions";
import { ArtCanvas, optimizeUpload, readyImages } from "./canvas";
import { IdentityPanel } from "./identity";
import { assetUrl, createLayer, formats, shapes, type ArtDocument, type Asset, type Format, type Identity, type Layer, type Project } from "./model";
import { ColorField, Properties } from "./properties";
import { pointInLayer, renderArt } from "./render";
import { campaignLabels, templateDocument, templates, type Campaign, type Template } from "./templates";

type Current={id:string;name:string;document:ArtDocument;revision:number|null};
type History={past:ArtDocument[];future:ArtDocument[]};
type Tool="Modelos"|"Elementos"|"Imagens"|"Logotipos"|"Identidade"|"Meus projetos";
const panels=[["Modelos",Shapes],["Elementos",Type],["Imagens",ImageIcon],["Logotipos",ImageIcon],["Identidade",Shapes],["Meus projetos",FolderOpen]] as const;
const json=(name:string,art:ArtDocument)=>JSON.stringify({name:name.trim(),art});
const start=():Current=>({id:crypto.randomUUID(),name:"Nova arte",document:templateDocument("Editorial","story","confirmada"),revision:null});
const outputTypes={"image/png":"png","image/jpeg":"jpg","image/webp":"webp"} as const;
const limit=(value:number)=>Math.max(-12000,Math.min(12000,value));

export function Studio({ initialProjects, initialAssets, initialIdentity }: {
  initialProjects:Project[]; initialAssets:Asset[]; initialIdentity:Identity;
}) {
  const [projects,setProjects]=useState(initialProjects);
  const [assets,setAssets]=useState(initialAssets);
  const [identity,setIdentity]=useState(initialIdentity);
  // The initial ID is assigned in the browser when an unsaved design is saved.
  const [current,setCurrent]=useState<Current>(()=>({id:"",name:"Nova arte",document:templateDocument("Editorial","story","confirmada"),revision:null}));
  const [saved,setSaved]=useState(()=>json(current.name,current.document));
  const [selected,setSelected]=useState<string[]>([]);
  const [history,setHistory]=useState<History>({past:[],future:[]});
  const [tool,setTool]=useState<Tool>("Modelos");
  const [campaign,setCampaign]=useState<Campaign>("confirmada");
  const [template,setTemplate]=useState<Template>("Editorial");
  const [brandTemplates,setBrandTemplates]=useState(false);
  const [preview,setPreview]=useState(false);
  const [zoom,setZoom]=useState(100);
  const [guides,setGuides]=useState(true);
  const [multi,setMulti]=useState(false);
  const [sort,setSort]=useState<"created_at"|"updated_at">("updated_at");
  const [exportType,setExportType]=useState<keyof typeof outputTypes>("image/png");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [saving,setSaving]=useState(false);
  const [saveError,setSaveError]=useState(false);
  const [deletion,setDeletion]=useState<Project|null>(null);
  const [pendingTemplate,setPendingTemplate]=useState<{template:Template;format:Format}|null>(null);
  const [surface,setSurface]=useState(400);
  const stage=useRef<HTMLDivElement>(null);
  const fileInput=useRef<HTMLInputElement>(null);
  const destination=useRef<{kind:Asset["kind"];layer?:string;add:boolean}>({kind:"photo",add:true});
  const inFlight=useRef<Promise<boolean>|null>(null);
  const drag=useRef<{before:ArtDocument; ids:string[]; x:number;y:number;rect:DOMRect}|null>(null);
  const art=current.document;
  const selection=art.layers.filter(l=>selected.includes(l.id));
  const active=selection.at(-1);
  const size=formats[art.format];
  const dirty=saved!==json(current.name,art);

  useEffect(()=>{
    const element=stage.current;
    if(!element) return;
    const observer=new ResizeObserver(([entry])=>setSurface(entry.contentRect.width));
    observer.observe(element);
    return ()=>observer.disconnect();
  },[]);

  const persist=useCallback((snapshot:Current, force=false):Promise<boolean>=>{
    if(inFlight.current) return inFlight.current;
    if(!force&&saved===json(snapshot.name,snapshot.document)) return Promise.resolve(true);
    const id=snapshot.id||crypto.randomUUID();
    const task=(async()=>{
      setSaving(true);
      try {
        const result=await saveProject(id,snapshot.revision,snapshot.name,snapshot.document);
        if(!result.project) {
          setMessage(result.error);setSaveError(true);return false;
        }
        const project=result.project;
        setSaved(json(snapshot.name,snapshot.document));
        setSaveError(false);
        setCurrent(existing=>existing.id===snapshot.id?{...existing,id:project.id,revision:project.revision}:existing);
        setProjects(list=>[project,...list.filter(item=>item.id!==project.id)]);
        return true;
      } catch {
        setMessage("Não foi possível salvar. Você pode tentar novamente.");setSaveError(true);return false;
      } finally {setSaving(false);inFlight.current=null;}
    })();
    inFlight.current=task;
    return task;
  },[saved]);

  useEffect(()=>{
    if(!dirty||saving||saveError||!current.name.trim()||drag.current) return;
    const timer=window.setTimeout(()=>void persist(current),950);
    return ()=>window.clearTimeout(timer);
  },[current,dirty,saving,saveError,persist]);
  useEffect(()=>{
    if(!dirty) return;
    function warn(event:BeforeUnloadEvent) {event.preventDefault();event.returnValue="";}
    window.addEventListener("beforeunload",warn);
    return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);

  function replaceDocument(next:ArtDocument) {
    if(next===art) return;
    setHistory(previous=>({past:[...previous.past.slice(-39),art],future:[]}));
    setCurrent(existing=>({...existing,document:next}));
  }

  function updateLayers(next:Layer[]) {replaceDocument({...art,layers:next});}
  function patch(id:string, change:Partial<Layer>) {updateLayers(art.layers.map(layer=>layer.id===id?{...layer,...change}:layer));}
  function undo() {
    const previous=history.past.at(-1);
    if(!previous) return;
    setHistory({past:history.past.slice(0,-1),future:[art,...history.future]});
    setCurrent({...current,document:previous});
  }
  function redo() {
    const next=history.future[0];
    if(!next) return;
    setHistory({past:[...history.past,art],future:history.future.slice(1)});
    setCurrent({...current,document:next});
  }
  function choose(layer:Layer, extend=false) {
    if(extend) setSelected(ids=>ids.includes(layer.id)?ids.filter(id=>id!==layer.id):[...ids,layer.id]);
    else setSelected(layer.group?art.layers.filter(item=>item.group===layer.group).map(item=>item.id):[layer.id]);
  }
  function add(layer:Layer) {
    if(art.layers.length>=100) return setMessage("O projeto suporta até 100 camadas.");
    setSelected([layer.id]);updateLayers([...art.layers,layer]);
  }
  function removeLayers() {
    updateLayers(art.layers.filter(layer=>!selected.includes(layer.id)||layer.locked));
    setSelected([]);
  }
  function duplicateLayers() {
    const source=selection.filter(layer=>!layer.locked);
    if(!source.length||art.layers.length+source.length>100) return;
    const groups=new Map<string,string>();
    const copies=source.map(layer=>{
      const group=layer.group;
      if(group&&!groups.has(group)) groups.set(group,crypto.randomUUID());
      return {...layer,id:crypto.randomUUID(),group:group?groups.get(group):undefined,x:limit(layer.x+24),y:limit(layer.y+24),name:`${layer.name.slice(0,92)} (cópia)`};
    });
    setSelected(copies.map(layer=>layer.id));updateLayers([...art.layers,...copies]);
  }
  function reorder(direction:1|-1) {
    if(!active||active.locked) return;
    const layers=[...art.layers], index=layers.findIndex(layer=>layer.id===active.id), to=index+direction;
    if(to<0||to>=layers.length) return;
    [layers[index],layers[to]]=[layers[to],layers[index]];updateLayers(layers);
  }
  function group(unbind=false) {
    if(!selection.length||(!unbind&&selection.length<2)) return;
    const id=unbind?undefined:crypto.randomUUID();
    updateLayers(art.layers.map(layer=>selected.includes(layer.id)&&!layer.locked?{...layer,group:id}:layer));
  }
  function align(position:"left"|"center"|"right"|"top"|"middle"|"bottom") {
    if(!active||active.locked) return;
    const x={left:0,center:(size.width-active.w)/2,right:size.width-active.w};
    const y={top:0,middle:(size.height-active.h)/2,bottom:size.height-active.h};
    if(position in x) patch(active.id,{x:x[position as keyof typeof x]});
    else patch(active.id,{y:y[position as keyof typeof y]});
  }
  function selectTemplate(model:Template,format:Format) {
    if(history.past.length||current.revision!==null) setPendingTemplate({template:model,format});
    else applyTemplate(model,format);
  }
  function applyTemplate(model:Template,format:Format) {
    const design=templateDocument(model,format,campaign);
    setTemplate(model);
    replaceDocument(brandTemplates?withIdentity(design,identity):design);
    setSelected([]);setPendingTemplate(null);
  }
  function load(snapshot:Current) {
    setCurrent(snapshot);setSaved(json(snapshot.name,snapshot.document));setHistory({past:[],future:[]});
    setSelected([]);setSaveError(false);setMessage("");
  }
  async function switchProject(project?:Project) {
    if (inFlight.current) return;
    setBusy(true);
    try {
      if(dirty&&!await persist(current)) return;
      load(project??start());
    } finally {setBusy(false);}
  }
  async function copyProject(project:Pick<Current,"name"|"document">) {
    if (inFlight.current) return;
    setBusy(true);
    try {
      if(!saveError&&dirty&&!await persist(current)) return;
      const copy={...project,id:crypto.randomUUID(),name:`${project.name.slice(0,92)} (cópia)`,revision:null};
      const result=await saveProject(copy.id,null,copy.name,copy.document);
      if(!result.project) return setMessage(result.error);
      setProjects(list=>[result.project,...list]);load(result.project);setMessage("Projeto duplicado.");
    } catch {setMessage("Não foi possível duplicar o projeto.");}
    finally {setBusy(false);}
  }
  async function deleteProject(project:Project) {
    setBusy(true);
    try {
      if(inFlight.current) await inFlight.current;
      const result=await removeProject(project.id);
      if(result.error) return setMessage(result.error);
      if(current.id===project.id) load(start());
      setProjects(list=>list.filter(item=>item.id!==project.id));
      setDeletion(null);setMessage("Projeto excluído.");
    } catch {setMessage("Não foi possível excluir o projeto.");}
    finally {setBusy(false);}
  }

  function requestFile(kind:Asset["kind"],layer?:string,addToArt=true) {
    destination.current={kind,layer,add:addToArt};fileInput.current?.click();
  }
  function insertAsset(asset:Asset) {
    add(createLayer(asset.kind==="photo"?"image":"logo",{
      asset:asset.path,name:asset.name.slice(0,100),x:220,y:size.height*.2,w:640,h:asset.kind==="logo"?300:540,
    }));
  }
  async function sendFile(file:File) {
    const {kind,layer,add:shouldAdd}=destination.current;
    setBusy(true);
    try {
      const form=new FormData();
      form.set("file",await optimizeUpload(file));form.set("kind",kind);
      const result=await uploadStudioAsset(form);
      if(!result.asset) return setMessage(result.error);
      setAssets(list=>[result.asset,...list]);
      if(layer) patch(layer,{asset:result.asset.path});
      else if(shouldAdd) insertAsset(result.asset);
      setMessage("Imagem disponível na biblioteca.");
    } catch(error) {setMessage(error instanceof Error?error.message:"Não foi possível enviar a imagem.");}
    finally {setBusy(false);}
  }
  function withIdentity(source:ArtDocument,value:Identity) {
    const [background,accent,text,secondary]=value.colors;
    const height=formats[source.format].height;
    const layers=source.layers.filter(layer=>!layer.identityLayer).map(layer=>layer.kind==="text"
      ? {...layer,color:layer.size>90?accent:text,font:layer.size>90?value.titleFont:value.bodyFont}
      : layer.kind==="shape"?{...layer,color:accent,secondary}:layer);
    const paths=[value.logo,...value.secondaryLogos].filter(Boolean);
    paths.forEach((asset,index)=>layers.push(createLayer("logo",{asset,name:"Logotipo da identidade",identityLayer:true,x:65+index*105,y:60,w:92,h:80})));
    if(value.watermark) layers.push(createLayer("logo",{asset:value.watermark,name:"Marca-d’água pessoal",identityLayer:true,x:785,y:height-230,w:235,h:165,opacity:.35}));
    const signature=[value.name,value.instagram,value.site,value.contact].filter(Boolean).join("  ·  ");
    if(signature) layers.push(createLayer("text",{name:"Assinatura",identityLayer:true,text:signature,x:65,y:height-83,w:950,h:60,color:text,font:value.bodyFont,size:25}));
    return {...source,background,secondary,layers};
  }
  function applyIdentity(value:Identity) {
    const branded=withIdentity(art,value);
    if(branded.layers.length>100) return setMessage("Remova camadas antes de aplicar a identidade.");
    replaceDocument(branded);
  }
  async function storeIdentity(value:Identity) {
    try {
      const result=await saveIdentity(value);
      if(result.error) {setMessage(result.error);return false;}
      setIdentity(value);setMessage("Identidade visual salva.");return true;
    } catch {setMessage("Não foi possível salvar a identidade.");return false;}
  }

  function begin(event:PointerEvent<HTMLCanvasElement>) {
    if(preview||busy||event.button!==0) return;
    const rect=event.currentTarget.getBoundingClientRect();
    const px=(event.clientX-rect.left)*size.width/rect.width,py=(event.clientY-rect.top)*size.height/rect.height;
    const picked=art.layers.findLast(layer=>!layer.hidden&&pointInLayer(px,py,layer));
    if(!picked) {setSelected([]);return;}
    const extend=multi||event.shiftKey;
    choose(picked,extend);
    if(picked.locked||extend) return;
    const ids=picked.group?art.layers.filter(layer=>layer.group===picked.group&&!layer.locked&&!layer.hidden).map(layer=>layer.id):[picked.id];
    drag.current={before:art,ids,x:event.clientX,y:event.clientY,rect};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event:PointerEvent<HTMLCanvasElement>) {
    const d=drag.current;
    if(!d) return;
    let dx=(event.clientX-d.x)*size.width/d.rect.width,dy=(event.clientY-d.y)*size.height/d.rect.height;
    const first=d.before.layers.find(layer=>layer.id===d.ids[0])!;
    if(guides&&!event.altKey) {
      const targetX=[0,(size.width-first.w)/2,size.width-first.w].find(value=>Math.abs(first.x+dx-value)<12);
      const targetY=[0,(size.height-first.h)/2,size.height-first.h].find(value=>Math.abs(first.y+dy-value)<12);
      if(targetX!==undefined) dx=targetX-first.x;
      if(targetY!==undefined) dy=targetY-first.y;
    }
    const layers=d.before.layers.map(layer=>d.ids.includes(layer.id)?{...layer,x:limit(layer.x+dx),y:limit(layer.y+dy)}:layer);
    setCurrent(previous=>({...previous,document:{...d.before,layers}}));
  }
  function finish() {
    const state=drag.current;
    if(!state) return;
    drag.current=null;
    if(art!==state.before) setHistory(previous=>({past:[...previous.past.slice(-39),state.before],future:[]}));
  }

  useEffect(()=>{
    function keys(event:KeyboardEvent) {
      if(busy||preview||/INPUT|TEXTAREA|SELECT/.test((event.target as HTMLElement)?.tagName)||event.altKey) return;
      const command=event.ctrlKey||event.metaKey,key=event.key.toLowerCase();
      if(command&&key==="z") {event.preventDefault();if(event.shiftKey) redo();else undo();}
      else if(command&&key==="y") {event.preventDefault();redo();}
      else if(command&&key==="d") {event.preventDefault();duplicateLayers();}
      else if(command&&key==="g") {event.preventDefault();group(event.shiftKey);}
      else if(command&&key==="s") {event.preventDefault();void persist(current,true);}
      else if(key==="delete"&&selected.length) {event.preventDefault();removeLayers();}
      else if(key.startsWith("arrow")&&selected.length) {
        event.preventDefault();
        const step=event.shiftKey?10:1;
        const dx=key==="arrowleft"?-step:key==="arrowright"?step:0;
        const dy=key==="arrowup"?-step:key==="arrowdown"?step:0;
        updateLayers(art.layers.map(layer=>selected.includes(layer.id)&&!layer.locked?{...layer,x:limit(layer.x+dx),y:limit(layer.y+dy)}:layer));
      }
    }
    window.addEventListener("keydown",keys);
    return ()=>window.removeEventListener("keydown",keys);
  });

  async function exportArt() {
    setBusy(true);
    try {
      const images=await readyImages(art);
      const canvas=document.createElement("canvas");
      renderArt(canvas,art,images);
      if(art.transparent&&exportType==="image/jpeg") {
        const ctx=canvas.getContext("2d");
        if(ctx) {ctx.globalCompositeOperation="destination-over";ctx.fillStyle=art.background;ctx.fillRect(0,0,canvas.width,canvas.height);}
      }
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,exportType,.95));
      if(!blob||blob.type!==exportType) return setMessage("Seu navegador não exporta este formato. Escolha outro.");
      const url=URL.createObjectURL(blob), link=document.createElement("a");
      link.href=url;link.download=`${current.name.trim().replace(/[^\p{L}\p{N}_-]+/gu,"-")||"arte"}.${outputTypes[exportType]}`;
      document.body.append(link);link.click();link.remove();window.setTimeout(()=>URL.revokeObjectURL(url),10000);
      setMessage("Arte exportada.");
    } catch {setMessage("Não foi possível exportar. Confira as imagens do projeto.");}
    finally {setBusy(false);}
  }

  const viewScale=Math.max(.06,Math.min(surface/size.width,(surface < 460 ? 375 : 560)/size.height,.72)*zoom/100);
  const names=[...projects].sort((a,b)=>b[sort].localeCompare(a[sort]));

  return <div className="studio-app">
    <div className="studio-top">
      <label className="studio-project-name">Nome do projeto<input maxLength={100} value={current.name}
        onBlur={()=>{if(!current.name.trim())setCurrent(item=>({...item,name:"Nova arte"}));}}
        onChange={event=>setCurrent({...current,name:event.target.value})}/></label>
      <div className="studio-actions">
        <button type="button" title="Desfazer" aria-label="Desfazer" disabled={!history.past.length||busy} onClick={undo}><Undo2 size={17}/></button>
        <button type="button" title="Refazer" aria-label="Refazer" disabled={!history.future.length||busy} onClick={redo}><Redo2 size={17}/></button>
        <button type="button" disabled={saving||busy} onClick={()=>void persist(current,true)}>{saving?"Salvando…":"Salvar projeto"}</button>
        <button type="button" aria-pressed={preview} onClick={()=>setPreview(!preview)}>Pré-visualização</button>
      </div>
      <div className="studio-export">
        <label className="sr-only" htmlFor="studio-export-format">Formato de exportação</label>
        <select id="studio-export-format" value={exportType} onChange={event=>setExportType(event.target.value as typeof exportType)}>
          <option value="image/png">PNG</option><option value="image/jpeg">JPG</option><option value="image/webp">WebP</option>
        </select>
        <button type="button" className="primary-button" disabled={busy} onClick={exportArt}><Download size={17}/> Exportar</button>
      </div>
    </div>
    {message && <p className="studio-message" role="status">{message}<button type="button" onClick={()=>setMessage("")} aria-label="Fechar mensagem">×</button></p>}
    <fieldset disabled={busy} className="studio-grid">
      <aside className="studio-tool-panel" aria-label="Ferramentas do estúdio">
        <nav className="studio-tool-tabs" aria-label="Ferramentas">
          {panels.map(([tab,Icon])=><button key={tab} type="button" aria-pressed={tool===tab} onClick={()=>setTool(tab)}><Icon size={15}/>{tab}</button>)}
        </nav>
        {tool==="Modelos"&&<div className="studio-stack">
          <label>Formato<select aria-label="Formato" value={art.format} onChange={event=>selectTemplate(template,event.target.value as Format)}>
            {Object.entries(formats).map(([key,value])=><option key={key} value={key}>{value.label} · {value.width} × {value.height}</option>)}
          </select></label>
          <label>Tipo de divulgação<select aria-label="Tipo de divulgação" value={campaign} onChange={event=>setCampaign(event.target.value as Campaign)}>
            {Object.entries(campaignLabels).map(([key,value])=><option key={key} value={key}>{value}</option>)}
          </select></label>
          <label className="studio-check"><input type="checkbox" checked={brandTemplates} onChange={event=>setBrandTemplates(event.target.checked)}/> Aplicar minha identidade aos modelos</label>
          <div className="studio-templates">
            {templates.map(model=><button key={model} type="button" aria-pressed={template===model} onClick={()=>selectTemplate(model,art.format)}>
              <TemplatePreview template={model} format={art.format} campaign={campaign}/><span>{model}</span>
            </button>)}
          </div>
        </div>}
        {tool==="Elementos"&&<div className="studio-stack">
          <button className="studio-button" type="button" onClick={()=>add(createLayer("text"))}><Plus size={16}/> Adicionar texto</button>
          <div className="studio-actions">{Object.entries(shapes).map(([key,label])=><button key={key} type="button"
            onClick={()=>add(createLayer("shape",{shape:key as Layer["shape"],name:label,w:400,h:200,color:"#d4fa52"}))}>{label}</button>)}</div>
          <ColorField label="Cor de fundo" value={art.background} onChange={background=>replaceDocument({...art,background})}/>
          <label className="studio-check"><input type="checkbox" checked={art.gradient} onChange={event=>replaceDocument({...art,gradient:event.target.checked})}/> Gradiente de fundo</label>
          {art.gradient&&<ColorField label="Fim do gradiente" value={art.secondary} onChange={secondary=>replaceDocument({...art,secondary})}/>}
          <label className="studio-check"><input type="checkbox" checked={art.transparent} onChange={event=>replaceDocument({...art,transparent:event.target.checked})}/> Fundo transparente</label>
        </div>}
        {(tool==="Imagens"||tool==="Logotipos")&&<div className="studio-stack">
          <button className="studio-button" type="button" onClick={()=>requestFile(tool==="Imagens"?"photo":"logo")}><Plus size={16}/> {tool==="Imagens"?"Enviar fotografia":"Enviar logotipo"}</button>
          <div className="studio-assets">
            {assets.filter(item=>item.kind===(tool==="Imagens"?"photo":"logo")).map(asset=><div key={asset.path}>
              <button type="button" title={`Adicionar ${asset.name}`} onClick={()=>insertAsset(asset)}>
                {/* Authenticated browser image requests retain the user's session. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" src={assetUrl(asset.path)} alt=""/><span>{asset.name}</span>
              </button>
              {active&&!active.locked&&["image","logo"].includes(active.kind)&&<button type="button" onClick={()=>patch(active.id,{asset:asset.path})}>Substituir</button>}
            </div>)}
          </div>
        </div>}
        {tool==="Identidade"&&<IdentityPanel initial={identity} assets={assets} onSave={storeIdentity} onApply={applyIdentity} onUpload={()=>requestFile("logo",undefined,false)}/>}
        {tool==="Meus projetos"&&<div className="studio-stack">
          <button className="studio-button" type="button" disabled={saving} onClick={()=>void switchProject()}><Plus size={16}/> Novo projeto</button>
          {saveError&&<button className="studio-button" type="button" onClick={()=>void copyProject(current)}>Guardar edição aberta como cópia</button>}
          <label>Ordenar por<select aria-label="Ordenar por" value={sort} onChange={event=>setSort(event.target.value as typeof sort)}><option value="updated_at">Última edição</option><option value="created_at">Criação</option></select></label>
          <div className="studio-projects">
            {names.map(project=><article key={project.id}>
              <button type="button" disabled={saving} onClick={()=>void switchProject(project)} aria-label={`Abrir ${project.name}`}>
                <ArtCanvas art={project.document} scale={.057}/><span>{project.name}</span>
              </button>
              <div className="studio-actions">
                <button type="button" aria-label={`Duplicar projeto ${project.name}`} disabled={saving} onClick={()=>void copyProject(project)}><Copy size={15}/></button>
                <button type="button" aria-label={`Excluir projeto ${project.name}`} onClick={()=>setDeletion(project)}><Trash2 size={15}/></button>
              </div>
            </article>)}
          </div>
          {!names.length&&<p>Seus projetos salvos aparecerão aqui.</p>}
        </div>}
      </aside>
      <section className="studio-workspace" aria-label="Área de edição">
        <div className="studio-stage-controls">
          <span>{size.width} × {size.height} px</span>
          <label>Zoom <input type="range" aria-label="Zoom da prévia" min={35} max={180} value={zoom} onChange={event=>setZoom(event.target.valueAsNumber)}/> {zoom}%</label>
          <label className="studio-check"><input type="checkbox" checked={guides} onChange={event=>setGuides(event.target.checked)}/> Guias</label>
        </div>
        <div className="studio-stage" ref={stage}>
          <div className={`studio-art ${preview?"studio-preview":""}`} style={{width:size.width*viewScale,height:size.height*viewScale}}>
            <ArtCanvas art={art} scale={viewScale} label="Prancheta da arte" onPointerDown={begin} onPointerMove={move} onPointerEnd={finish}
              onImageError={()=>setMessage("Uma imagem da arte não pôde ser carregada.")}/>
            {!preview&&guides&&<span className="studio-guide" aria-hidden="true"/>}
            {!preview&&selection.filter(layer=>!layer.hidden).map(layer=><span className="studio-selection" key={layer.id} aria-hidden="true"
              style={{left:layer.x*viewScale,top:layer.y*viewScale,width:layer.w*viewScale,height:layer.h*viewScale,transform:`rotate(${layer.rotation}deg)`}}/>)}
          </div>
        </div>
        <p className="studio-save-status" aria-live="polite">{saving?"Salvando…":saveError?"Alterações ainda não salvas":dirty?"Alterações em edição":current.revision!==null?"Projeto salvo":"Arte nova"}</p>
      </section>
      <aside className="studio-properties-panel" aria-label="Camadas e propriedades">
        <div className="studio-stack">
          <h2><Layers size={17}/> Camadas</h2>
          <label className="studio-check"><input type="checkbox" checked={multi} onChange={event=>setMulti(event.target.checked)}/> Seleção múltipla</label>
          <div className="studio-actions studio-layer-actions">
            <button type="button" aria-label="Trazer para frente" title="Trazer para frente" disabled={!active} onClick={()=>reorder(1)}><ArrowUp size={16}/></button>
            <button type="button" aria-label="Enviar para trás" title="Enviar para trás" disabled={!active} onClick={()=>reorder(-1)}><ArrowDown size={16}/></button>
            <button type="button" aria-label="Agrupar" title="Agrupar" disabled={selection.length<2} onClick={()=>group()}><Group size={16}/></button>
            <button type="button" aria-label="Desagrupar" title="Desagrupar" disabled={!selection.some(layer=>layer.group)} onClick={()=>group(true)}><Ungroup size={16}/></button>
            <button type="button" aria-label="Duplicar camadas" title="Duplicar camadas" disabled={!selection.length} onClick={duplicateLayers}><Copy size={16}/></button>
            <button type="button" aria-label="Excluir camadas" title="Excluir camadas" disabled={!selection.length} onClick={removeLayers}><Trash2 size={16}/></button>
          </div>
          <div className="studio-layer-list">
            {[...art.layers].reverse().map(layer=><div className="studio-layer" data-selected={selected.includes(layer.id)} key={layer.id}>
              <button type="button" aria-pressed={selected.includes(layer.id)} onClick={event=>choose(layer,multi||event.shiftKey)}><span>{layer.name||"Sem nome"}</span></button>
              <button type="button" aria-label={`${layer.hidden?"Mostrar":"Ocultar"} ${layer.name}`} onClick={()=>patch(layer.id,{hidden:!layer.hidden})}>{layer.hidden?<EyeOff size={15}/>:<Eye size={15}/>}</button>
              <button type="button" aria-label={`${layer.locked?"Desbloquear":"Bloquear"} ${layer.name}`} onClick={()=>patch(layer.id,{locked:!layer.locked})}>{layer.locked?<Lock size={15}/>:<Unlock size={15}/>}</button>
            </div>)}
          </div>
          {active&&<><h2>Propriedades</h2><Properties key={active.id} layer={active} update={change=>patch(active.id,change)} align={align}
            replace={()=>requestFile(active.kind==="logo"?"logo":"photo",active.id)}/></>}
        </div>
      </aside>
    </fieldset>
    <input type="file" hidden ref={fileInput} accept="image/jpeg,image/png,image/webp" onChange={event=>{
      const file=event.target.files?.[0];event.target.value="";if(file) void sendFile(file);
    }}/>
    {(deletion||pendingTemplate)&&<Confirm title={deletion?"Excluir projeto?":"Aplicar modelo?"}
      description={deletion?deletion.name:"A nova composição substituirá as camadas atuais. Você poderá desfazer."}
      confirm={deletion?"Excluir projeto":"Aplicar modelo"} disabled={busy}
      onCancel={()=>{setDeletion(null);setPendingTemplate(null);}}
      onConfirm={()=>{if(deletion) void deleteProject(deletion);else if(pendingTemplate) applyTemplate(pendingTemplate.template,pendingTemplate.format);}}/>}
  </div>;
}

function TemplatePreview({template,format,campaign}:{template:Template;format:Format;campaign:Campaign}) {
  const document=useMemo(()=>templateDocument(template,format,campaign),[template,format,campaign]);
  return <ArtCanvas art={document} scale={.056}/>;
}

function Confirm({title,description,confirm,disabled,onCancel,onConfirm}:{
  title:string;description:string;confirm:string;disabled:boolean;onCancel:()=>void;onConfirm:()=>void;
}) {
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{dialog.current?.showModal();},[]);
  return <dialog ref={dialog} className="studio-confirm" onCancel={onCancel}>
    <h2>{title}</h2><p>{description}</p><div className="studio-actions">
      <button type="button" disabled={disabled} onClick={onCancel}>Cancelar</button>
      <button type="button" disabled={disabled} onClick={onConfirm}>{confirm}</button>
    </div>
  </dialog>;
}
