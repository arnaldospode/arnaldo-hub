begin;

alter table public.calendar_events
  drop constraint calendar_events_status_check,
  add constraint calendar_events_status_check check (status in (
    'planejado', 'confirmado', 'realizado', 'fotografado', 'em_edicao',
    'pronto_publicacao', 'publicado', 'finalizado', 'cancelado'
  )),
  add column workflow jsonb not null default '{}'::jsonb,
  add constraint calendar_events_workflow_shape check (
    jsonb_typeof(workflow) = 'object'
    and octet_length(workflow::text) <= 100000
    and jsonb_typeof(coalesce(workflow -> 'tasks', '[]'::jsonb)) = 'array'
    and jsonb_typeof(coalesce(workflow -> 'links', '[]'::jsonb)) = 'array'
    and jsonb_typeof(coalesce(workflow -> 'reminders', '[]'::jsonb)) = 'array'
    and jsonb_typeof(coalesce(workflow -> 'performance', '{}'::jsonb)) = 'object'
  );

commit;
