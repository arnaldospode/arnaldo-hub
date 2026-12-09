-- Espaço para dados internos dos módulos, fora dos schemas expostos pela API.
begin;
create schema if not exists hub_private;
revoke all on schema hub_private from public, anon, authenticated;
commit;
