begin;

alter table public.calendar_events
  add column color text,
  add constraint calendar_events_color_hex
    check (color is null or color ~ '^#[0-9a-f]{6}$');

commit;
