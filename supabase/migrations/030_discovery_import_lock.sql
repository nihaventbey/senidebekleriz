-- 030: Permanent DB-level protection against deleting converted/imported discovery rows.
-- Server-side checks in lib/discovery/service.ts already block deletions immediately;
-- this trigger adds defense-in-depth at the Postgres level as well.

create or replace function public.prevent_delete_imported_discovery()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status = 'imported' or old.target_id is not null then
    raise exception 'Kilitli (içeriğe dönüştürülmüş) keşif kaydı silinemez (id: %)', old.id
      using errcode = 'P0001';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_prevent_delete_imported_discovery on public.discovered_content;
create trigger trg_prevent_delete_imported_discovery
  before delete on public.discovered_content
  for each row
  execute function public.prevent_delete_imported_discovery();
