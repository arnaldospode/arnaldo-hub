import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { calendarToday } from "@/modules/calendar/dates";
import { defaultSettings, settingsFields, type RadarEvent, type Submission } from "@/modules/radar/model";
import { Radar } from "@/modules/radar/radar";
import "./radar.css";

export const metadata={ title:"Radar de Eventos" };

export default async function RadarPage({ searchParams }: { searchParams: Promise<{ ver?: string }> }){
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const db=await createSupabase();
  const today=calendarToday();
  const admin=user.app_metadata?.radar_admin===true;
  const catalog=async(past:boolean)=>{
    const rows:RadarEvent[]=[];
    for(let start=0;;start+=500){
      const base=db.from("radar_events").select("*").eq("published",true);
      const query=past?base.lt("event_date",today):base.gte("event_date",today);
      const {data,error}=await query.order("event_date",{ascending:!past}).order("id").range(start,start+499).returns<RadarEvent[]>();
      if(error)return null;
      rows.push(...data);
      if(data.length<500)return rows;
    }
  };
  const [upcoming,past,favorites,profile,submissions]=await Promise.all([
    catalog(false),catalog(true),db.from("radar_favorites").select("event_id").eq("user_id",user.id),
    db.from("radar_profiles").select("settings").eq("user_id",user.id).maybeSingle(),
    db.from("radar_submissions").select("id,kind,details,created_at,reviewed_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(50).returns<Submission[]>(),
  ]);
  if(!upcoming||!past||favorites.error||profile.error||submissions.error)return <section className="radar-page radar-panel"><h1>Radar de Eventos</h1><p>O catálogo está indisponível. Tente novamente mais tarde.</p><Link href="/painel">Voltar ao painel</Link></section>;
  return <Radar key={params.ver === "sugeridos" || params.ver === "localizacao" ? params.ver : "radar"} initialNearby={params.ver === "sugeridos" || params.ver === "localizacao"} initialLocation={params.ver === "localizacao"} events={[...upcoming,...past]} favoriteIds={favorites.data.map(item=>item.event_id)} settings={settingsFields.safeParse(profile.data?.settings).data??defaultSettings} submissions={submissions.data} today={today} admin={admin}/>;
}
