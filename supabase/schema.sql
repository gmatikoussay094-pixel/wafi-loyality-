-- WAFI loyalty schema. Admins are added separately:
--   insert into public.app_admins(email) values ('<admin email>');
create table public.app_admins (email text primary key check (email = lower(email)));

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  created_at timestamptz not null default now()
);

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  reward text not null check (char_length(reward) between 2 and 100),
  stamps_required int not null default 10 check (stamps_required between 2 and 30),
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
  stamps int not null default 0 check (stamps >= 0),
  rewards int not null default 0,
  created_at timestamptz not null default now(),
  unique (shop_id, customer_id)
);

create table public.stamp_events (
  id bigint generated always as identity primary key,
  card_id uuid not null references public.cards(id) on delete cascade,
  kind text not null check (kind in ('stamp', 'redeem')),
  by_user uuid not null,
  created_at timestamptz not null default now()
);
create index on public.cards (customer_id);
create index on public.shops (owner_id);
create index on public.stamp_events (card_id, created_at);

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u join public.app_admins a on a.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null);
$$;

create function public.owns_shop(p_shop uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.shops where id = p_shop and owner_id = auth.uid());
$$;

-- One profile per auth user, whatever the sign-in method.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name'))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.join_shop(p_shop uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not exists (select 1 from public.shops where id = p_shop and approved) then
    raise exception 'shop_not_available';
  end if;
  insert into public.cards (shop_id, customer_id) values (p_shop, auth.uid())
  on conflict (shop_id, customer_id) do nothing;
end $$;

create function public.card_action(p_code text, p_kind text) returns json
language plpgsql security definer set search_path = '' as $$
declare c public.cards; s public.shops; who text;
begin
  select * into c from public.cards where code = lower(trim(p_code)) for update;
  if found then
    select * into s from public.shops where id = c.shop_id and owner_id = auth.uid() and approved;
  end if;
  -- Same answer for unknown codes and other merchants' cards.
  if s.id is null then raise exception 'card_not_found'; end if;
  if p_kind = 'stamp' then
    if c.stamps >= s.stamps_required then raise exception 'card_full'; end if;
    if exists (select 1 from public.stamp_events where card_id = c.id and kind = 'stamp'
               and created_at > now() - interval '30 seconds') then
      raise exception 'too_soon';
    end if;
    update public.cards set stamps = stamps + 1 where id = c.id returning * into c;
  elsif p_kind = 'redeem' then
    if c.stamps < s.stamps_required then raise exception 'not_enough_stamps'; end if;
    update public.cards set stamps = stamps - s.stamps_required, rewards = rewards + 1
      where id = c.id returning * into c;
  else
    raise exception 'bad_action';
  end if;
  insert into public.stamp_events (card_id, kind, by_user) values (c.id, p_kind, auth.uid());
  select full_name into who from public.profiles where id = c.customer_id;
  return json_build_object('customer', who, 'stamps', c.stamps,
                           'required', s.stamps_required, 'reward', s.reward);
end $$;

create function public.set_shop_approved(p_shop uuid, p_approved boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.shops set approved = p_approved where id = p_shop;
end $$;

alter table public.app_admins enable row level security;
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.cards enable row level security;
alter table public.stamp_events enable row level security;

revoke all on public.app_admins, public.profiles, public.shops, public.cards, public.stamp_events from anon, authenticated;
grant select on public.profiles, public.shops, public.cards, public.stamp_events to authenticated;
grant update (full_name) on public.profiles to authenticated;
grant insert (name, reward, stamps_required) on public.shops to authenticated;
grant update (name, reward, stamps_required) on public.shops to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy shops_read on public.shops for select to authenticated
  using (approved or owner_id = (select auth.uid()) or (select public.is_admin()));
create policy shops_insert on public.shops for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy shops_update on public.shops for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy cards_read on public.cards for select to authenticated
  using (customer_id = (select auth.uid()) or public.owns_shop(shop_id) or (select public.is_admin()));
create policy events_read on public.stamp_events for select to authenticated
  using (exists (select 1 from public.cards c where c.id = card_id));

revoke execute on function public.is_admin(), public.owns_shop(uuid), public.handle_new_user(),
  public.join_shop(uuid), public.card_action(text, text), public.set_shop_approved(uuid, boolean),
  public.rls_auto_enable() from public, anon, authenticated;
grant execute on function public.is_admin(), public.owns_shop(uuid), public.join_shop(uuid),
  public.card_action(text, text), public.set_shop_approved(uuid, boolean) to authenticated;
