-- 029: Engagement metrics — news view counter & silent cultural reactions
-- Safe, idempotent migration with RLS and atomic SECURITY DEFINER RPCs.

alter table public.cultural_news
  add column if not exists view_count integer not null default 0;

create index if not exists idx_cultural_news_most_read
  on public.cultural_news (view_count desc, published_at desc)
  where is_published = true;

create table if not exists public.content_reactions (
  content_type text not null check (content_type in ('news', 'column', 'article', 'event')),
  content_id uuid not null,
  reaction_key text not null check (reaction_key in ('inspiring', 'thoughtful', 'worth_seeing', 'loved')),
  count integer not null default 0 check (count >= 0),
  updated_at timestamptz not null default now(),
  primary key (content_type, content_id, reaction_key)
);

alter table public.content_reactions enable row level security;

drop policy if exists content_reactions_public_read on public.content_reactions;
create policy content_reactions_public_read
  on public.content_reactions
  for select
  to anon, authenticated
  using (true);

create or replace function public.increment_news_view(p_news_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.cultural_news
  set view_count = coalesce(view_count, 0) + 1
  where id = p_news_id
    and is_published = true;
end;
$$;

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

  if p_reaction_key not in ('inspiring', 'thoughtful', 'worth_seeing', 'loved') then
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

revoke all on function public.increment_news_view(uuid) from public;
grant execute on function public.increment_news_view(uuid) to service_role;

revoke all on function public.toggle_content_reaction(text, uuid, text, integer) from public;
grant execute on function public.toggle_content_reaction(text, uuid, text, integer) to service_role;
