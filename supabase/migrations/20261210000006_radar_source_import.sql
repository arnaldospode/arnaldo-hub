begin;

alter table public.radar_events add column automated_source text;
create unique index radar_automated_source_once on public.radar_events(automated_source,source_url)
  where automated_source is not null;

create function public.radar_publish_source(source_key text, events jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item public.radar_events;
  payload jsonb;
  changed integer;
  imported integer := 0;
  skipped integer := 0;
begin
  if auth.uid() is null or
    (select auth.jwt() -> 'app_metadata' -> 'radar_publisher') is distinct from 'true'::jsonb or
    (select auth.jwt() -> 'is_anonymous') is not distinct from 'true'::jsonb then
    raise insufficient_privilege using message = 'Publicador do Radar não autorizado.';
  end if;
  if source_key is null or source_key !~ '^[a-z0-9-]{1,60}$' or
    jsonb_typeof(events) is distinct from 'array' or octet_length(events::text) > 100000 then
    raise invalid_parameter_value using message = 'Lote inválido.';
  end if;
  if jsonb_array_length(events) > 40 then
    raise invalid_parameter_value using message = 'Lote excede 40 eventos.';
  end if;

  -- Serialize publishers, including different sources that might report the same event.
  perform pg_advisory_xact_lock(hashtextextended('radar_publish_source',0));
  for payload in select value from jsonb_array_elements(events) loop
    item := jsonb_populate_record(null::public.radar_events,payload);
    if item.state is distinct from 'RS' or item.sport is null or item.sport not in ('Corrida de rua','Futebol de campo','Futsal') or
      item.confidence is null or item.confidence not in ('oficial','adiado','cancelado') or
      item.source_url is null or item.source_url !~ '^https://[^/@[:space:]]+(/|$)' or
      item.event_date is null or
      (item.confidence = 'oficial' and (item.event_date < (now() at time zone 'America/Sao_Paulo')::date or
        item.event_date > (now() at time zone 'America/Sao_Paulo')::date + 730)) then
      skipped := skipped+1;
      continue;
    end if;

    begin
      update public.radar_events existing set
        title=item.title, sport=item.sport,
        event_date=case when item.confidence='oficial' then item.event_date else existing.event_date end,
        event_time=case when item.confidence='oficial' then item.event_time else existing.event_time end,
        city=item.city, venue=item.venue, organizer=item.organizer, confidence=item.confidence,
        latitude=coalesce(item.latitude,existing.latitude), longitude=coalesce(item.longitude,existing.longitude), verified_at=now()
      where existing.automated_source=source_key and existing.source_url=item.source_url;
      get diagnostics changed = row_count;

      if changed=0 and item.confidence='oficial' then
        insert into public.radar_events
          (title,sport,event_date,event_time,city,state,venue,organizer,source_url,confidence,latitude,longitude,automated_source,verified_at,published)
        select item.title,item.sport,item.event_date,item.event_time,item.city,item.state,item.venue,item.organizer,
          item.source_url,item.confidence,item.latitude,item.longitude,source_key,now(),true
        where not exists(select 1 from public.radar_events as existing where existing.source_url=item.source_url)
        on conflict do nothing;
        get diagnostics changed = row_count;
      end if;
    exception when unique_violation or check_violation or not_null_violation then
      changed := 0;
    end;
    imported := imported+changed;
    skipped := skipped+1-changed;
  end loop;
  return jsonb_build_object('processed',imported,'skipped',skipped);
end $$;

revoke all on function public.radar_publish_source(text,jsonb) from public,anon;
grant execute on function public.radar_publish_source(text,jsonb) to authenticated;

commit;
