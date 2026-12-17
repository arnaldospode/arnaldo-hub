"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CalendarPlus, ExternalLink, Heart, LocateFixed, Radar as RadarIcon, Search, X } from "lucide-react";
import { prettyDate } from "@/modules/calendar/dates";
import { favoriteEvent, importRadar, publishRadar, saveRadarSettings, searchNearbyRadar, submitRadar } from "./actions";
import { confidence, defaultFilters, modalities, orderNames, regions, safeUrl, selectEvents, states, suggestEvents, suggestionRadius, type Filters, type RadarEvent, type Settings, type Submission } from "./model";

const tabs=["Explorar eventos","Eventos sugeridos","Eventos favoritos","Histórico"] as const;
const flags={recent:"Recém-anunciados",favorite:"Favoritos",official:"Confirmados por fonte oficial",open:"Inscrições abertas",contact:"Com contato",participants:"Com estimativa de participantes"} as const;
const missing="Não informado";
const date=(value:string)=>prettyDate(value,{dateStyle:"medium"});

function EventSourceLink({ sourceUrl }: { sourceUrl: string }) {
  const href = safeUrl(sourceUrl);
  if (!href) return null;

  return (
    <a href={href} target="_blank" rel="noreferrer">
      <ExternalLink size={16} aria-hidden="true" /> Ver fonte do evento
    </a>
  );
}

function Popup({title,children,close}:{title:string;children:ReactNode;close:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  return <dialog className="radar-dialog" aria-label={title} ref={node=>{dialog.current=node;if(node&&!node.open)node.showModal();}} onCancel={event=>{event.preventDefault();close();}}>
    <header className="radar-head"><h2>{title}</h2><button type="button" className="icon-button" aria-label="Fechar" onClick={close}><X size={18}/></button></header>{children}
  </dialog>;
}
function Input({label,name,type="text",value,max,required=false}:{label:string;name:string;type?:string;value?:string;max?:number;required?:boolean}){
  return <label>{label}<input name={name} type={type} defaultValue={value} maxLength={max} required={required}/></label>;
}
function LocationFields({current,onSave}:{current:Settings;onSave:(draft:Settings)=>void}){
  const [name,setName]=useState(current.location);
  const [lat,setLat]=useState(current.origin?.lat.toString()??"");
  const [lng,setLng]=useState(current.origin?.lng.toString()??"");
  const [sports,setSports]=useState(current.sports);
  const [error,setError]=useState("");
  const [locating,setLocating]=useState(false);
  const locate=()=>{
    if(!navigator.geolocation){setError("Localização indisponível neste navegador.");return;}
    setLocating(true);setError("");
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setLat(String(coords.latitude));setLng(String(coords.longitude));setLocating(false);
    },()=>{setError("Não foi possível obter a localização. Confira a permissão do navegador.");setLocating(false);},{timeout:10000});
  };
  return <form className="radar-form" onSubmit={event=>{
    event.preventDefault();
    const both=Boolean(lat.trim()&&lng.trim());
    const a=Number(lat.replace(",",".")),b=Number(lng.replace(",","."));
    if((!both&&(lat.trim()||lng.trim()))||!Number.isFinite(a)||!Number.isFinite(b)||Math.abs(a)>90||Math.abs(b)>180){setError("Informe as duas coordenadas válidas ou deixe ambas em branco.");return;}
    onSave({...current,sports,location:name,origin:both?{lat:a,lng:b}:null});
  }}>
    <label>Nome da localização<input maxLength={160} value={name} onChange={event=>setName(event.target.value)}/></label>
    <div className="radar-fields"><label>Latitude<input inputMode="decimal" value={lat} onChange={event=>setLat(event.target.value)}/></label><label>Longitude<input inputMode="decimal" value={lng} onChange={event=>setLng(event.target.value)}/></label></div>
    <details className="radar-preference">
      <summary>Modalidades de interesse{sports.length ? ` (${sports.length})` : ""}</summary>
      <p>Selecione as modalidades que deseja ver nas sugestões. Sem seleção, serão exibidas todas.</p>
      <div className="radar-options">{modalities.map(sport => <label key={sport}>
        <input type="checkbox" checked={sports.includes(sport)} onChange={event => {
          const checked = event.target.checked;
          setSports(value => checked ? [...value, sport] : value.filter(item => item !== sport));
        }} /> {sport}
      </label>)}</div>
    </details>
    <div className="radar-actions"><button type="button" disabled={locating} onClick={locate}><LocateFixed size={16}/> Usar localização atual</button><button className="radar-primary">Salvar preferências</button></div>
    {error&&<p role="alert">{error}</p>}
    <p>A distância é calculada em linha reta e depende das coordenadas do evento.</p>
  </form>;
}
function CatalogFields({admin}:{admin:boolean}){
  return <>
    <div className="radar-fields"><Input name="title" label="Nome oficial" max={160} required/>
      <label>Modalidade<select name="sport" required><option value="">Selecione</option>{modalities.map(sport=><option key={sport}>{sport}</option>)}</select></label>
      <Input name="event_date" label="Data" type="date" required/><Input name="city" label="Cidade" max={110} required/>
      <label>Estado<select name="state" required><option value="">Selecione</option>{states.map(state=><option key={state}>{state}</option>)}</select></label>
      <Input name="organizer" label="Organizador" max={160}/><Input name="source_url" label="Fonte verificável" type="url" max={1500} required/>
      {admin&&<>
        <Input name="event_time" label="Horário" type="time"/><Input name="venue" label="Endereço ou local" max={160}/>
        <Input name="registration_url" label="Link de inscrição" type="url" max={1500}/>
        <Input name="commercial_email" label="E-mail comercial público" type="email" max={254}/>
        <Input name="whatsapp" label="WhatsApp comercial com DDI (só dígitos)" max={15}/>
        <Input name="latitude" label="Latitude"/><Input name="longitude" label="Longitude"/>
        <Input name="announcement_date" type="date" label="Data do anúncio"/>
        <Input name="participants" label="Estimativa divulgada de participantes" max={8}/>
        <label>Inscrições abertas<select name="registration_open"><option value="">Não informado</option><option value="sim">Sim</option><option value="nao">Não</option></select></label>
        <label>Confiabilidade<select name="confidence">{Object.entries(confidence).filter(([key])=>key!=="pendente").map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
      </>}
    </div>
    <label>Informações complementares<textarea name="notes" maxLength={2000} rows={3}/></label>
  </>;
}

export function Radar({events,favoriteIds,settings,submissions,today,admin,initialNearby=false,initialLocation=false}:{initialNearby?:boolean;initialLocation?:boolean;events:RadarEvent[];favoriteIds:string[];settings:Settings;submissions:Submission[];today:string;admin:boolean}){
  const [tab,setTab]=useState<typeof tabs[number]>(initialNearby ? tabs[1] : tabs[0]);
  const [filters,setFilters]=useState(defaultFilters);
  const [mode,setMode]=useState<"cards"|"list">("cards");
  const [view,setView]=useState<"details"|"import"|"suggest"|"report"|"settings"|"admin"|null>(initialLocation ? "settings" : null);
  const [event,setEvent]=useState<RadarEvent|null>(null);
  const [notice,setNotice]=useState<{message?:string;error?:string;href?:string}>({});
  const [busy,setBusy]=useState(false);
  const [limit,setLimit]=useState(24);
  const [searchName,setSearchName]=useState("");
  const [currentOrigin,setCurrentOrigin]=useState<Settings["origin"]>(null);
  const [locatingNearby,setLocatingNearby]=useState(false);
  const [nearbyError,setNearbyError]=useState("");
  const [searchingNearby, setSearchingNearby] = useState(false);
  const [searchResult, setSearchResult] = useState<Awaited<ReturnType<typeof searchNearbyRadar>>>();
  async function searchNearby(location: NonNullable<Settings["origin"]>) {
    setSearchResult(undefined);
    setSearchingNearby(true);
    try { setSearchResult(await searchNearbyRadar(location)); }
    catch { setSearchResult({ error: "A busca falhou. Tente novamente." }); }
    finally { setSearchingNearby(false); }
  }
  const nearby=tab==="Eventos sugeridos";
  const origin=currentOrigin??settings.origin;
  function locateNearby(search = false){
    if(!navigator.geolocation){setNearbyError("A localização não está disponível neste navegador.");return;}
    setNearbyError("");
    setLocatingNearby(true);
    navigator.geolocation.getCurrentPosition(({coords})=>{
      const location = { lat: coords.latitude, lng: coords.longitude };
      setCurrentOrigin(location);
      setSearchResult(undefined);
      setLimit(24);
      setLocatingNearby(false);
      if (search) void searchNearby(location);
    },()=>{
      setNearbyError("Não foi possível obter sua localização. Confira a permissão do navegador ou defina uma localização principal.");
      setLocatingNearby(false);
    },{timeout:10000});
  }
  const ids=useMemo(()=>new Set(favoriteIds),[favoriteIds]);
  const rows=useMemo(()=>nearby?suggestEvents(events,filters,{...settings,origin},ids,today):selectEvents(events,{...filters,favorite:filters.favorite||tab==="Eventos favoritos"},settings,ids,today,tab==="Histórico"),[events,filters,settings,ids,today,tab,nearby,origin]);
  const favoritePast=useMemo(()=>tab==="Eventos favoritos"?selectEvents(events,{...filters,favorite:true},settings,ids,today,true):[],[events,filters,settings,ids,today,tab]);
  const visible=[...rows,...favoritePast];
  const uncatalogued = searchResult?.events?.filter(item => !events.some(event => event.source_url === item.source_url)) ?? [];
  function change<K extends keyof Filters>(key:K,value:Filters[K]){setFilters(current=>({...current,[key]:value}));setLimit(24);}
  function open(next:typeof view,item?:RadarEvent){setNotice({});if(item)setEvent(item);setView(next);}
  async function task(action:()=>Promise<typeof notice>,close=false){
    setNotice({});setBusy(true);
    try{const result=await action();setNotice(result);if(close&&!result.error)setView(null);}
    catch{setNotice({error:"Falha de conexão. Tente novamente."});}
    finally{setBusy(false);}
  }
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const form=new FormData(e.currentTarget);
    if(view==="import"&&event)void task(()=>importRadar(event.id,form),true);
    if(view==="suggest")void task(()=>submitRadar(form),true);
    if(view==="report"&&event)void task(()=>submitRadar(form,event.id),true);
    if(view==="admin")void task(()=>publishRadar(form),true);
  }
  const status=(<>{notice.error&&<p role="alert" className="radar-feedback">{notice.error}</p>}{notice.message&&<p role="status" className="radar-feedback">{notice.message} {notice.href&&<Link href={notice.href}>Abrir compromisso</Link>}</p>}</>);
  return <div className="radar-page">
    <header className="radar-hero"><div><span className="radar-mark"><RadarIcon size={22}/></span><h1>Radar de Eventos</h1><p>Encontre eventos esportivos e planeje suas próximas coberturas.</p></div><div className="radar-actions">
      <button type="button" onClick={()=>open("settings")}>Localização</button><button type="button" className="radar-primary" onClick={()=>open("suggest")}>Sugerir evento</button>
      {admin&&<button type="button" onClick={()=>open("admin")}>Publicar anúncio verificado</button>}
    </div></header>
    <nav className="radar-tabs" aria-label="Seções do Radar">{tabs.map(item=><button type="button" key={item} aria-current={item===tab?"page":undefined} onClick={()=>{setTab(item);setLimit(24);}}>{item}</button>)}</nav>
    {nearby&&<section className="radar-panel" aria-label="Localização das sugestões">
      <div className="radar-head"><div><h2>Até {suggestionRadius} km em linha reta</h2>
        <p>{currentOrigin?"Usando a localização atual nesta aba.":settings.origin?("Usando "+(settings.location||"a localização principal")+"."):"Escolha uma localização para descobrir eventos próximos."}</p>
      </div><div className="radar-actions">
        <button type="button" className="radar-primary" disabled={searchingNearby || locatingNearby}
          onClick={() => origin ? void searchNearby(origin) : locateNearby(true)}><Search size={16} />{searchingNearby ? "Consultando fontes…" : "Buscar eventos perto de mim"}</button>
        <button type="button" disabled={locatingNearby || searchingNearby} onClick={() => locateNearby()}><LocateFixed size={16}/>{locatingNearby?"Obtendo localização…":"Usar minha localização atual"}</button>
        {currentOrigin?<button type="button" disabled={searchingNearby} onClick={()=>{setCurrentOrigin(null);setSearchResult(undefined);setNearbyError("");setLimit(24);}}>Voltar à localização principal</button>:
          <button type="button" onClick={()=>open("settings")}>{settings.origin?"Editar localização principal":"Definir localização principal"}</button>}
      </div></div>
      {nearbyError&&<p role="alert">{nearbyError}</p>}
      {searchResult?.error && <p className="radar-feedback" role="alert">{searchResult.error}</p>}
      {searchResult?.message && <p className="radar-feedback" role="status">{searchResult.message}</p>}
      {!!uncatalogued.length && <div className="radar-source-results">
        <h3>Confirmados nas fontes · aguardando integração ao catálogo</h3>
        <ul>{uncatalogued.map(item => <li key={item.source_url}>
          <a href={item.source_url} target="_blank" rel="noreferrer">{item.title} <ExternalLink size={13} aria-hidden="true" /></a>
          <small>{date(item.event_date)} · {item.city}/{item.state} · {Math.round(item.km)} km em linha reta</small>
        </li>)}</ul>
      </div>}
    </section>}
    <section className="radar-panel" aria-label="Busca e filtros">
      <div className="radar-search"><Search size={18}/><input aria-label="Buscar eventos" type="search" placeholder="Evento, cidade, modalidade ou organizador" value={filters.query} onChange={e=>change("query",e.target.value)} maxLength={160}/></div>
      <details><summary>Filtros avançados</summary>
        <div className="radar-fields">
          <label>Cidade<input value={filters.city} onChange={e=>change("city",e.target.value)} maxLength={120}/></label>
          <label>Estado<select value={filters.state} onChange={e=>change("state",e.target.value)}><option value="">Todos</option>{states.map(state=><option key={state}>{state}</option>)}</select></label>
          <label>Região<select value={filters.region} onChange={e=>change("region",e.target.value)}><option value="">Todas</option>{Object.keys(regions).map(region=><option key={region}>{region}</option>)}</select></label>
          {!nearby&&<label>Raio em linha reta (km)<input type="number" min={0} max={5000} list="radar-radii" value={filters.radius} onChange={e=>change("radius",e.target.valueAsNumber||0)}/><datalist id="radar-radii">{[0,25,50,100,150,200,300,500].map(km=><option key={km} value={km}>{km?String(km):"Todo o Brasil"}</option>)}</datalist></label>}
          <label>De<input type="date" value={filters.from} onChange={e=>change("from",e.target.value)}/></label>
          <label>Até<input type="date" value={filters.until} onChange={e=>change("until",e.target.value)}/></label>
          <label>Organizador<input value={filters.organizer} onChange={e=>change("organizer",e.target.value)} maxLength={160}/></label>
          <label>Dia da semana<select value={filters.weekday} onChange={e=>change("weekday",e.target.value)}><option value="">Todos</option>{["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"].map((day,index)=><option key={day} value={index}>{day}</option>)}</select></label>
          <label>Turno<select value={filters.shift} onChange={e=>change("shift",e.target.value as Filters["shift"])}><option value="">Todos</option><option value="day">Diurno</option><option value="night">Noturno</option></select></label>
        </div>
        {!nearby&&filters.radius>0&&!settings.origin&&<p role="status">Defina a localização para calcular a distância.</p>}
        <fieldset><legend>Modalidades</legend><div className="radar-checks">{modalities.map(sport=><label key={sport}><input type="checkbox" checked={filters.sports.includes(sport)} onChange={e=>change("sports",e.target.checked?[...filters.sports,sport]:filters.sports.filter(item=>item!==sport))}/>{sport}</label>)}</div></fieldset>
        <fieldset><legend>Características</legend><div className="radar-checks">{Object.entries(flags).map(([name,label])=>{const key=name as keyof typeof flags;return <label key={name}><input type="checkbox" checked={filters[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>;})}</div></fieldset>
        <div className="radar-actions"><button type="button" onClick={()=>{setFilters(defaultFilters);setLimit(24);}}>Limpar filtros</button></div>
        <div className="radar-actions"><label>Nome da pesquisa<input maxLength={60} value={searchName} onChange={e=>setSearchName(e.target.value)}/></label><button type="button" disabled={!searchName.trim()||busy} onClick={()=>void task(()=>saveRadarSettings({...settings,saved:[...settings.saved.filter(item=>item.name!==searchName.trim()),{name:searchName.trim(),filters}].slice(-10)}))}>Salvar pesquisa</button></div>
        {settings.saved.length>0&&<div className="radar-actions" aria-label="Pesquisas salvas">{settings.saved.map(item=><button key={item.name} type="button" onClick={()=>{setFilters(item.filters);setLimit(24);}}>{item.name}</button>)}</div>}
      </details>
    </section>
    {!view&&status}
    <div className="radar-head"><p role="status">{visible.length} {visible.length===1?"evento encontrado":"eventos encontrados"}</p><div className="radar-actions">
      {nearby?<p>Mais próximos primeiro</p>:<label>Ordenar por<select value={filters.order} onChange={e=>change("order",e.target.value as Filters["order"])}>{Object.entries(orderNames).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>}
      <button type="button" aria-pressed={mode==="cards"} onClick={()=>setMode("cards")}>Cards</button><button type="button" aria-pressed={mode==="list"} onClick={()=>setMode("list")}>Lista</button>
    </div></div>
    {visible.length===0?<section className="radar-panel radar-empty"><RadarIcon size={34}/><h2>{nearby?"Nenhum evento sugerido por enquanto":"Nenhum evento nesta seleção"}</h2><p>{nearby?(origin?"As sugestões mostram próximos eventos do catálogo com coordenadas disponíveis. Você pode ampliar a busca em Explorar eventos.":"Defina a localização principal ou use sua posição atual para ver as sugestões."):(events.length?"Ajuste os filtros para ampliar a pesquisa.":"O catálogo recebe anúncios com fonte verificável após revisão.")}</p></section>:
      <div className={mode==="cards"?"radar-grid":"radar-list"}>{visible.slice(0,limit).map(({event:item,km,recent,favorite,soon})=><article className="radar-panel radar-card" key={item.id}>
        <div className="radar-head"><span className="radar-tag">{item.sport}</span><button type="button" className="icon-button" disabled={busy} aria-label={favorite?"Remover favorito":"Favoritar"} aria-pressed={favorite} onClick={()=>void task(()=>favoriteEvent(item.id,!favorite))}><Heart size={18} fill={favorite?"currentColor":"none"}/></button></div>
        <h2>{item.title}</h2><p>{date(item.event_date)} · {item.city}/{item.state}</p>
        <p>{confidence[item.confidence]}{recent?" · Novo anúncio":""}{soon?" · Próximos 7 dias":""}</p>
        {km!==null&&<p>{Math.round(km)} km em linha reta</p>}
        <div className="radar-actions">
          <EventSourceLink sourceUrl={item.source_url} />
          <button type="button" onClick={()=>open("details",item)}>Ver detalhes</button>
          <button type="button" disabled={item.confidence==="adiado"||item.confidence==="cancelado"} onClick={()=>open("import",item)}><CalendarPlus size={16}/> Calendário</button>
        </div>
      </article>)}</div>}
    {limit<visible.length&&<div className="radar-actions"><button type="button" onClick={()=>setLimit(limit+24)}>Carregar mais eventos</button></div>}
    {tab==="Histórico"&&<section className="radar-panel"><h2>Minhas sugestões e correções</h2>{!submissions.length?<p>Nenhuma contribuição enviada.</p>:<ul>{submissions.map(item=><li key={item.id}>{item.kind==="sugestao"?String(item.details.title??"Sugestão"):"Correção"} · {date(item.created_at.slice(0,10))} · {item.reviewed_at?"Revisada":"Em revisão"}</li>)}</ul>}</section>}
    {view&&<Popup title={view==="settings"?"Localização principal":view==="suggest"?"Sugerir evento":view==="report"?"Informar erro":view==="admin"?"Publicar anúncio verificado":view==="import"?"Revisar compromisso":event?.title??"Detalhes"} close={()=>setView(null)}>
      {view==="settings"?<LocationFields current={settings} onSave={next=>void task(()=>saveRadarSettings(next),true)}/>:view==="details"&&event?<div className="radar-form">
        <dl className="radar-fields">{Object.entries({Modalidade:event.sport,Data:date(event.event_date),Horário:event.event_time?.slice(0,5),Localidade:event.city+"/"+event.state,Endereço:event.venue,Organizador:event.organizer,"E-mail comercial":event.commercial_email,WhatsApp:event.whatsapp,Participantes:event.participants,"Status da fonte":confidence[event.confidence],"Inscrições abertas":event.registration_open===null?null:event.registration_open?"Sim":"Não","Data do anúncio":event.announcement_date?date(event.announcement_date):null,"Última verificação":event.verified_at?date(event.verified_at.slice(0,10)):null}).map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value||missing}</dd></div>)}</dl>
        {event.notes&&<p>{event.notes}</p>}
        <div className="radar-actions">
          <EventSourceLink sourceUrl={event.source_url} />
          {safeUrl(event.registration_url)&&<a href={safeUrl(event.registration_url)} target="_blank" rel="noreferrer">Inscrição</a>}
          {event.whatsapp&&<a href={"https://wa.me/"+encodeURIComponent(event.whatsapp)} target="_blank" rel="noreferrer">WhatsApp</a>}
          {event.commercial_email&&<a href={"mailto:"+encodeURIComponent(event.commercial_email)}>Enviar e-mail</a>}
          <button type="button" disabled={!safeUrl(event.source_url)} onClick={async()=>{try{await navigator.clipboard.writeText(event.source_url);setNotice({message:"Link da fonte copiado."});}catch{setNotice({error:"Não foi possível copiar o link."});}}}>Compartilhar fonte</button>
          <button type="button" onClick={()=>open("report",event)}>Informar erro</button>
        </div>
      </div>:<form className="radar-form" onSubmit={submit}>
        {view==="report"?<><label>O que precisa ser corrigido?<textarea name="notes" rows={4} maxLength={2000} required/></label><Input name="source_url" label="Fonte da correção, se disponível" type="url" max={1500}/></>:view==="import"&&event?<><p>Confira os dados. Se o anúncio já estiver no Calendário, abriremos o compromisso existente.</p><div className="radar-fields">
          <Input name="title" label="Nome" value={event.title} max={160} required/><Input name="sport" label="Modalidade" value={event.sport} max={120} required/>
          <Input name="event_date" label="Data" value={event.event_date} type="date" required/><Input name="event_time" label="Horário" value={event.event_time?.slice(0,5)} type="time"/>
          <Input name="city" label="Cidade" value={event.city+"/"+event.state} max={120} required/><Input name="venue" label="Local" value={event.venue} max={160}/>
        </div><label>Observações<textarea name="notes" rows={4} maxLength={3000} defaultValue={[event.organizer&&"Organizador: "+event.organizer,event.commercial_email,event.whatsapp&&"WhatsApp: "+event.whatsapp,event.notes].filter(Boolean).join("\n")}/></label></>:<CatalogFields admin={view==="admin"}/>}
        <button className="radar-primary" disabled={busy}>{view==="import"?"Confirmar no Calendário":view==="admin"?"Publicar no catálogo":"Enviar para revisão"}</button>
      </form>}{status}
    </Popup>}
  </div>;
}
