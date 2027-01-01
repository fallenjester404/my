-- Invite Rewards database schema
-- Run in Supabase SQL Editor. Then create your admin user in Supabase Auth
-- and add that user's UUID/email to public.admin_users (instructions in README).

create extension if not exists pgcrypto;

create table if not exists public.rewards (
  id text primary key,
  name text not null,
  is_active boolean not null default true,
  stock_label text not null default 'Available',
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.redeem_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  reward_id text not null references public.rewards(id),
  status text not null default 'available' check (status in ('available','used','expired','disabled')),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  used_at timestamptz
);

create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  claim_code text not null unique,
  redeem_code_id uuid not null unique references public.redeem_codes(id),
  reward_id text not null references public.rewards(id),
  account_name text not null,
  contact_email text,
  details text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected','delivered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  delivery_due_at timestamptz not null default (now() + interval '3 days')
);

insert into public.rewards (id, name) values
 ('nitro','Discord Nitro'),
 ('netflix','Netflix Subscription'),
 ('minecraft','Minecraft Redeem Code'),
 ('roblox','Roblox Gift Card'),
 ('youtube','YouTube Subscribers')
on conflict (id) do nothing;

-- Public users cannot read the code table or write directly to any table.
alter table public.rewards enable row level security;
alter table public.admin_users enable row level security;
alter table public.redeem_codes enable row level security;
alter table public.claims enable row level security;

drop policy if exists "Public can view active rewards" on public.rewards;
create policy "Public can view active rewards" on public.rewards
 for select to anon, authenticated using (is_active = true);

-- No client policies are created for admin_users, redeem_codes or claims.
-- Admin operations use server API routes after server-side Auth + admin allowlist checks.

create or replace function public.submit_reward_claim(
  p_code text,
  p_reward_id text,
  p_account_name text,
  p_contact_email text,
  p_details text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code public.redeem_codes%rowtype;
  v_claim public.claims%rowtype;
begin
  select * into v_code
    from public.redeem_codes
    where code = upper(trim(p_code))
    for update;

  if not found then raise exception 'Invalid code.'; end if;
  if v_code.status <> 'available' then raise exception 'This code has already been claimed or is unavailable.'; end if;
  if v_code.expires_at is not null and v_code.expires_at <= now() then
    update public.redeem_codes set status = 'expired' where id = v_code.id;
    raise exception 'This code has expired.';
  end if;
  if v_code.reward_id <> p_reward_id then raise exception 'This code does not match the selected reward.'; end if;

  update public.redeem_codes
    set status = 'used', used_at = now()
    where id = v_code.id and status = 'available';

  if not found then raise exception 'This code has already been claimed.'; end if;

  insert into public.claims (claim_code, redeem_code_id, reward_id, account_name, contact_email, details, delivery_due_at)
  values (
    'IR-CLM-' || upper(substr(encode(gen_random_bytes(4),'hex'),1,8)),
    v_code.id, p_reward_id, trim(p_account_name), nullif(trim(coalesce(p_contact_email,'')),''), trim(p_details),
    now() + interval '3 days'
  ) returning * into v_claim;

  return jsonb_build_object(
    'id', v_claim.id,
    'claim_code', v_claim.claim_code,
    'status', v_claim.status,
    'delivery_due_at', v_claim.delivery_due_at
  );
end;
$$;

revoke all on function public.submit_reward_claim(text,text,text,text,text) from public;
grant execute on function public.submit_reward_claim(text,text,text,text,text) to service_role;

-- Migration safety for an existing project: add the delivery deadline column if absent.
alter table public.claims
  add column if not exists delivery_due_at timestamptz not null default (now() + interval '3 days');
