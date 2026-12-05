create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create table if not exists public.shiny_submissions (
  id uuid primary key default gen_random_uuid(),
  pokemon_id integer not null check (pokemon_id between 1 and 649),
  pokemon text not null check (length(btrim(pokemon)) between 1 and 50),
  trainer text not null check (length(btrim(trainer)) between 1 and 80),
  encounters integer check (encounters > 0),
  location text not null check (length(btrim(location)) between 1 and 120),
  method text not null check (method in ('5× horde', '3× horde', 'Single encounter', 'Swarm', 'Egg', 'Fossil', 'Fishing', 'Other')),
  date date not null,
  nature text not null check (nature in (
    'Adamant', 'Bashful', 'Bold', 'Brave', 'Calm', 'Careful', 'Docile', 'Gentle', 'Hardy',
    'Hasty', 'Impish', 'Jolly', 'Lax', 'Lonely', 'Mild', 'Modest', 'Naive', 'Naughty',
    'Quiet', 'Quirky', 'Rash', 'Relaxed', 'Sassy', 'Serious', 'Timid'
  )),
  ivs jsonb not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  constraint shiny_submissions_ivs_valid check (
    case
      when jsonb_typeof(ivs) <> 'object' then false
      when (
        jsonb_typeof(ivs -> 'hp') is distinct from 'number'
        or jsonb_typeof(ivs -> 'attack') is distinct from 'number'
        or jsonb_typeof(ivs -> 'defense') is distinct from 'number'
        or jsonb_typeof(ivs -> 'specialAttack') is distinct from 'number'
        or jsonb_typeof(ivs -> 'specialDefense') is distinct from 'number'
        or jsonb_typeof(ivs -> 'speed') is distinct from 'number'
      ) then false
      else
        (ivs ->> 'hp')::numeric between 0 and 31 and trunc((ivs ->> 'hp')::numeric) = (ivs ->> 'hp')::numeric
        and (ivs ->> 'attack')::numeric between 0 and 31 and trunc((ivs ->> 'attack')::numeric) = (ivs ->> 'attack')::numeric
        and (ivs ->> 'defense')::numeric between 0 and 31 and trunc((ivs ->> 'defense')::numeric) = (ivs ->> 'defense')::numeric
        and (ivs ->> 'specialAttack')::numeric between 0 and 31 and trunc((ivs ->> 'specialAttack')::numeric) = (ivs ->> 'specialAttack')::numeric
        and (ivs ->> 'specialDefense')::numeric between 0 and 31 and trunc((ivs ->> 'specialDefense')::numeric) = (ivs ->> 'specialDefense')::numeric
        and (ivs ->> 'speed')::numeric between 0 and 31 and trunc((ivs ->> 'speed')::numeric) = (ivs ->> 'speed')::numeric
    end
  ),
  constraint shiny_submissions_review_state check (
    (status = 'pending' and reviewed_at is null and reviewed_by is null)
    or (status in ('approved', 'rejected') and reviewed_at is not null)
  )
);

create table if not exists public.failed_shiny_encounters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  pokemon_id integer not null check (pokemon_id between 1 and 649),
  pokemon text not null check (length(btrim(pokemon)) between 1 and 50),
  trainer text not null check (length(btrim(trainer)) between 1 and 80),
  date date,
  created_at timestamptz not null default now()
);

create table if not exists public.member_shiny_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  favorite_shiny_id uuid references public.shiny_submissions (id) on delete set null,
  dream_pokemon_id integer check (dream_pokemon_id between 1 and 649),
  updated_at timestamptz not null default now()
);

create index if not exists shiny_submissions_status_created_at_idx
  on public.shiny_submissions (status, created_at desc);

alter table public.admin_users enable row level security;
alter table public.shiny_submissions enable row level security;
alter table public.failed_shiny_encounters enable row level security;
alter table public.member_shiny_preferences enable row level security;

revoke all on public.admin_users from anon, authenticated;
grant select on public.admin_users to authenticated;
grant select on public.admin_users to service_role;
drop policy if exists "Admins can read their own admin record" on public.admin_users;
create policy "Admins can read their own admin record"
  on public.admin_users for select to authenticated
  using (user_id = auth.uid());

revoke all on public.shiny_submissions from anon, authenticated;
grant select (id, pokemon_id, pokemon, trainer, encounters, location, method, date, nature, ivs, status)
  on public.shiny_submissions to anon;
grant select (id, pokemon_id, pokemon, trainer, encounters, location, method, date, nature, ivs, status, created_at)
  on public.shiny_submissions to authenticated;
grant insert (pokemon_id, pokemon, trainer, encounters, location, method, date, nature, ivs)
  on public.shiny_submissions to anon, authenticated;
grant update (status, reviewed_at, reviewed_by)
  on public.shiny_submissions to authenticated;

drop policy if exists "Anyone can read approved shinies" on public.shiny_submissions;
create policy "Anyone can read approved shinies"
  on public.shiny_submissions for select to anon
  using (status = 'approved');

drop policy if exists "Admins can read all submissions" on public.shiny_submissions;
create policy "Admins can read all submissions"
  on public.shiny_submissions for select to authenticated
  using (exists (
    select 1 from public.admin_users
    where admin_users.user_id = auth.uid()
  ));

drop policy if exists "Anyone can submit a pending shiny" on public.shiny_submissions;
create policy "Anyone can submit a pending shiny"
  on public.shiny_submissions for insert to anon, authenticated
  with check (status = 'pending' and reviewed_at is null and reviewed_by is null);

drop policy if exists "Admins can review submissions" on public.shiny_submissions;
create policy "Admins can review submissions"
  on public.shiny_submissions for update to authenticated
  using (exists (
    select 1 from public.admin_users
    where admin_users.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.admin_users
    where admin_users.user_id = auth.uid()
  ) and reviewed_by = auth.uid());

revoke all on public.failed_shiny_encounters from anon, authenticated;
grant select on public.failed_shiny_encounters to anon, authenticated;
grant insert (owner_id, pokemon_id, pokemon, trainer, date)
  on public.failed_shiny_encounters to authenticated;
grant delete on public.failed_shiny_encounters to authenticated;

revoke all on public.member_shiny_preferences from public, anon, authenticated;

drop policy if exists "Anyone can read failed shiny encounters" on public.failed_shiny_encounters;
create policy "Anyone can read failed shiny encounters"
  on public.failed_shiny_encounters for select to anon, authenticated
  using (true);

drop policy if exists "Admins can add their own failed encounters" on public.failed_shiny_encounters;
create policy "Admins can add their own failed encounters"
  on public.failed_shiny_encounters for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
    )
  );

drop policy if exists "Admins can delete their own failed encounters" on public.failed_shiny_encounters;
create policy "Admins can delete their own failed encounters"
  on public.failed_shiny_encounters for delete to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
    )
  );
