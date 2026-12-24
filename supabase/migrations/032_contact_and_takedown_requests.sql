-- 032: Contact, Takedown (Uyar-Kaldır) & KVKK submissions inbox
-- Strict KVKK privacy: RLS enabled with NO anon/authenticated policies.
-- All inserts & admin operations happen strictly server-side via supabaseAdmin + requireAdmin().

create table if not exists public.contact_submissions (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  request_type text not null check (
    request_type in ('icerik_kaldirma', 'kvkk', 'duzeltme', 'bulten', 'genel')
  ),
  status text not null default 'new' check (
    status in ('new', 'in_review', 'resolved', 'rejected')
  ),
  priority text not null default 'normal' check (
    priority in ('urgent', 'normal')
  ),
  full_name text not null,
  email text not null,
  phone text,
  organization text,
  target_url text,
  subject text not null,
  message text not null,
  kvkk_consent boolean not null default false,
  admin_notes text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contact_submissions_status_created
  on public.contact_submissions (status, created_at desc);

create index if not exists idx_contact_submissions_type_created
  on public.contact_submissions (request_type, created_at desc);

alter table public.contact_submissions enable row level security;

-- Ensure no public policies exist (idempotent cleanup in case re-run)
drop policy if exists contact_submissions_public_read on public.contact_submissions;
drop policy if exists contact_submissions_public_insert on public.contact_submissions;
