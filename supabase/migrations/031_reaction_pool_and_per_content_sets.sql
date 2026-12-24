-- 031: Expanded 14-item cultural reaction pool + per-content AI/editor reaction sets
-- Safe, idempotent migration. Requires migration 029 to have been applied first.

-- 1. Expand content_reactions CHECK constraint to allow all 14 curated reaction keys
alter table public.content_reactions
  drop constraint if exists content_reactions_reaction_key_check;

alter table public.content_reactions
  add constraint content_reactions_reaction_key_check
  check (
    reaction_key in (
      'inspiring',
      'thoughtful',
      'informative',
      'loved',
      'worth_seeing',
      'worth_reading',
      'respect',
      'concerning',
      'surprising',
      'proud',
      'exciting',
      'nostalgic',
      'moving',
      'important'
    )
  );

-- 2. Add per-content reaction_keys arrays (empty array falls back to context-aware inference)
alter table public.cultural_news
  add column if not exists reaction_keys text[] not null default '{}';

alter table public.articles
  add column if not exists reaction_keys text[] not null default '{}';

alter table public.editorial_columns
  add column if not exists reaction_keys text[] not null default '{}';

-- 3. Update toggle_content_reaction RPC to validate all 14 reaction keys
create or replace function public.toggle_content_reaction(
  p_content_type text,
  p_content_id uuid,
  p_reaction_key text,
  p_delta integer
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_delta integer;
  v_next_count integer;
begin
  if p_content_type not in ('news', 'column', 'article', 'event') then
    raise exception 'Invalid content_type: %', p_content_type;
  end if;

  if p_reaction_key not in (
    'inspiring',
    'thoughtful',
    'informative',
    'loved',
    'worth_seeing',
    'worth_reading',
    'respect',
    'concerning',
    'surprising',
    'proud',
    'exciting',
    'nostalgic',
    'moving',
    'important'
  ) then
    raise exception 'Invalid reaction_key: %', p_reaction_key;
  end if;

  if p_delta >= 0 then
    v_delta := 1;
  else
    v_delta := -1;
  end if;

  insert into public.content_reactions (content_type, content_id, reaction_key, count, updated_at)
  values (p_content_type, p_content_id, p_reaction_key, greatest(0, v_delta), now())
  on conflict (content_type, content_id, reaction_key)
  do update set
    count = greatest(0, public.content_reactions.count + v_delta),
    updated_at = now()
  returning count into v_next_count;

  return v_next_count;
end;
$$;

revoke all on function public.toggle_content_reaction(text, uuid, text, integer) from public;
grant execute on function public.toggle_content_reaction(text, uuid, text, integer) to service_role;
