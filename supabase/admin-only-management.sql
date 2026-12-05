alter table public.admin_users
  add column if not exists role text not null default 'admin';
alter table public.admin_users
  drop constraint if exists admin_users_role_check;
alter table public.admin_users
  add constraint admin_users_role_check check (role in ('admin', 'super_admin'));
alter table public.admin_users
  add column if not exists game_username text;

create unique index if not exists admin_users_game_username_unique
  on public.admin_users (lower(game_username))
  where game_username is not null;

alter table public.shiny_submissions
  add column if not exists owner_id uuid references auth.users (id) on delete set null;
alter table public.shiny_submissions
  alter column encounters drop not null;
alter table public.shiny_submissions
  drop constraint if exists shiny_submissions_reviewed_by_fkey;
alter table public.shiny_submissions
  add constraint shiny_submissions_reviewed_by_fkey
  foreign key (reviewed_by) references auth.users (id) on delete set null;
alter table public.shiny_submissions
  drop constraint if exists shiny_submissions_review_state;
alter table public.shiny_submissions
  add constraint shiny_submissions_review_state check (
    (status = 'pending' and reviewed_at is null and reviewed_by is null)
    or (status in ('approved', 'rejected') and reviewed_at is not null)
  );

drop table if exists public.shiny_evidence;
alter table public.shiny_submissions
  drop column if exists evidence_url;

create table if not exists public.failed_shiny_encounters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete set null,
  pokemon_id integer not null check (pokemon_id between 1 and 649),
  pokemon text not null check (length(btrim(pokemon)) between 1 and 50),
  trainer text not null check (length(btrim(trainer)) between 1 and 80),
  date date,
  created_at timestamptz not null default now()
);

create table if not exists public.team_access_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  game_username text not null check (game_username ~ '^[A-Za-z0-9_.-]{2,32}$'),
  verification_note text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  constraint team_access_requests_review_state check (
    (status = 'pending' and reviewed_at is null and reviewed_by is null)
    or (status in ('approved', 'rejected') and reviewed_at is not null)
  )
);

create table if not exists public.member_shiny_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  favorite_shiny_id uuid references public.shiny_submissions (id) on delete set null,
  dream_pokemon_id integer check (dream_pokemon_id between 1 and 649),
  updated_at timestamptz not null default now()
);

alter table public.team_access_requests
  add column if not exists verification_note text;
alter table public.team_access_requests
  drop constraint if exists team_access_requests_reviewed_by_fkey;
alter table public.team_access_requests
  add constraint team_access_requests_reviewed_by_fkey
  foreign key (reviewed_by) references auth.users (id) on delete set null;
alter table public.team_access_requests
  drop constraint if exists team_access_requests_review_state;
alter table public.team_access_requests
  add constraint team_access_requests_review_state check (
    (status = 'pending' and reviewed_at is null and reviewed_by is null)
    or (status in ('approved', 'rejected') and reviewed_at is not null)
  );
alter table public.team_access_requests
  drop constraint if exists team_access_requests_verification_note_check;
alter table public.team_access_requests
  add constraint team_access_requests_verification_note_check check (
    verification_note is null
    or char_length(btrim(verification_note)) between 5 and 500
  );

create index if not exists shiny_submissions_owner_status_idx
  on public.shiny_submissions (owner_id, status);
create unique index if not exists team_access_requests_pending_user_unique
  on public.team_access_requests (user_id)
  where status = 'pending';
create unique index if not exists team_access_requests_pending_username_unique
  on public.team_access_requests (lower(game_username))
  where status = 'pending';

alter table public.admin_users enable row level security;
alter table public.shiny_submissions enable row level security;
alter table public.failed_shiny_encounters enable row level security;
alter table public.team_access_requests enable row level security;
alter table public.member_shiny_preferences enable row level security;

revoke all on public.admin_users from anon, authenticated;
grant select on public.admin_users to authenticated;
grant select on public.admin_users to service_role;

revoke all on public.shiny_submissions from anon, authenticated;
grant select (id, pokemon_id, pokemon, trainer, encounters, location, method, date, nature, ivs, status)
  on public.shiny_submissions to anon, authenticated;
grant select (id, owner_id, pokemon_id, pokemon, trainer, encounters, location, method, date, nature, ivs, status, created_at, reviewed_at, reviewed_by)
  on public.shiny_submissions to authenticated;
grant insert (owner_id, pokemon_id, pokemon, trainer, encounters, location, method, date, nature, ivs, status, reviewed_at, reviewed_by)
  on public.shiny_submissions to authenticated;
grant update (owner_id, pokemon_id, pokemon, trainer, encounters, location, method, date, nature, ivs, status, reviewed_at, reviewed_by)
  on public.shiny_submissions to authenticated;
grant delete on public.shiny_submissions to authenticated;

revoke all on public.team_access_requests from anon, authenticated;
grant select on public.team_access_requests to authenticated;
grant insert (user_id, game_username, verification_note, status) on public.team_access_requests to authenticated;
grant update (status, reviewed_at, reviewed_by) on public.team_access_requests to authenticated;

revoke all on public.member_shiny_preferences from public, anon, authenticated;

revoke all on public.failed_shiny_encounters from anon, authenticated;
grant select (id, pokemon_id, pokemon, trainer, date, created_at)
  on public.failed_shiny_encounters to anon, authenticated;
grant insert (owner_id, pokemon_id, pokemon, trainer, date)
  on public.failed_shiny_encounters to authenticated;
grant delete on public.failed_shiny_encounters to authenticated;

drop policy if exists "Admins can read their own admin record" on public.admin_users;
create policy "Admins can read their own admin record"
  on public.admin_users for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Users can read their own team access request" on public.team_access_requests;
drop policy if exists "Super admins can read team access requests" on public.team_access_requests;
drop policy if exists "Users can request team access" on public.team_access_requests;
drop policy if exists "Super admins can review team access requests" on public.team_access_requests;

create policy "Users can read their own team access request"
  on public.team_access_requests for select to authenticated
  using (user_id = auth.uid());

create policy "Super admins can read team access requests"
  on public.team_access_requests for select to authenticated
  using (exists (
    select 1 from public.admin_users
    where admin_users.user_id = auth.uid()
      and admin_users.role = 'super_admin'
  ));

create policy "Users can request team access"
  on public.team_access_requests for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and verification_note is not null
    and char_length(btrim(verification_note)) between 5 and 500
    and reviewed_at is null
    and reviewed_by is null
  );

create policy "Super admins can review team access requests"
  on public.team_access_requests for update to authenticated
  using (
    status = 'pending'
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'super_admin'
    )
  )
  with check (
    status in ('approved', 'rejected')
    and reviewed_at is not null
    and reviewed_by = auth.uid()
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'super_admin'
    )
  );

drop policy if exists "Anyone can read approved shinies" on public.shiny_submissions;
drop policy if exists "Admins can read all submissions" on public.shiny_submissions;
drop policy if exists "Anyone can submit a pending shiny" on public.shiny_submissions;
drop policy if exists "Admins can review submissions" on public.shiny_submissions;
drop policy if exists "Admins can read their records and legacy requests" on public.shiny_submissions;
drop policy if exists "Admins can read owned records and super admins can read all" on public.shiny_submissions;
drop policy if exists "Admins can add their own shinies" on public.shiny_submissions;
drop policy if exists "Admins can edit their own shinies" on public.shiny_submissions;
drop policy if exists "Admins can resolve legacy requests" on public.shiny_submissions;
drop policy if exists "Super admins can resolve legacy requests" on public.shiny_submissions;
drop policy if exists "Admins can delete their own shinies" on public.shiny_submissions;
drop policy if exists "Super admins can manage all shinies" on public.shiny_submissions;

create policy "Anyone can read approved shinies"
  on public.shiny_submissions for select to anon, authenticated
  using (status = 'approved');

create policy "Admins can read owned records and super admins can read all"
  on public.shiny_submissions for select to authenticated
  using (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and (
          owner_id = auth.uid()
          or admin_users.role = 'super_admin'
        )
    )
  );

create policy "Admins can add their own shinies"
  on public.shiny_submissions for insert to authenticated
  with check (
    owner_id = auth.uid()
    and status = 'approved'
    and reviewed_at is not null
    and reviewed_by = auth.uid()
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'admin'
        and lower(btrim(admin_users.game_username)) = lower(btrim(public.shiny_submissions.trainer))
    )
  );

create policy "Admins can edit their own shinies"
  on public.shiny_submissions for update to authenticated
  using (
    owner_id = auth.uid()
    and status = 'approved'
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'admin'
        and lower(btrim(admin_users.game_username)) = lower(btrim(public.shiny_submissions.trainer))
    )
  )
  with check (
    owner_id = auth.uid()
    and status = 'approved'
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'admin'
        and lower(btrim(admin_users.game_username)) = lower(btrim(public.shiny_submissions.trainer))
    )
  );

create policy "Super admins can resolve legacy requests"
  on public.shiny_submissions for update to authenticated
  using (
    owner_id is null
    and status = 'pending'
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'super_admin'
    )
  )
  with check (
    owner_id = auth.uid()
    and status in ('approved', 'rejected')
    and reviewed_at is not null
    and reviewed_by = auth.uid()
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'super_admin'
    )
  );

create policy "Admins can delete their own shinies"
  on public.shiny_submissions for delete to authenticated
  using (
    owner_id = auth.uid()
    and exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'admin'
    )
  );

create policy "Super admins can manage all shinies"
  on public.shiny_submissions for all to authenticated
  using (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'super_admin'
    )
  )
  with check (
    exists (
      select 1 from public.admin_users
      where admin_users.user_id = auth.uid()
        and admin_users.role = 'super_admin'
    )
  );

drop policy if exists "Anyone can read failed shiny encounters" on public.failed_shiny_encounters;
drop policy if exists "Admins can add their own failed encounters" on public.failed_shiny_encounters;
drop policy if exists "Admins can delete their own failed encounters" on public.failed_shiny_encounters;
drop policy if exists "Super admins can manage all failed encounters" on public.failed_shiny_encounters;

create policy "Anyone can read failed shiny encounters"
  on public.failed_shiny_encounters for select to anon, authenticated
  using (true);

create policy "Admins can add their own failed encounters"
  on public.failed_shiny_encounters for insert to authenticated
  with check (
    owner_id = auth.uid()
    and exists (
        select 1 from public.admin_users
        where admin_users.user_id = auth.uid()
          and admin_users.role = 'admin'
          and lower(btrim(admin_users.game_username)) = lower(btrim(public.failed_shiny_encounters.trainer))
    )
  );

create policy "Admins can delete their own failed encounters"
  on public.failed_shiny_encounters for delete to authenticated
  using (
    owner_id = auth.uid()
    and exists (
        select 1 from public.admin_users
        where admin_users.user_id = auth.uid()
    )
  );

create policy "Super admins can manage all failed encounters"
  on public.failed_shiny_encounters for all to authenticated
  using (
    exists (
        select 1 from public.admin_users
        where admin_users.user_id = auth.uid()
          and admin_users.role = 'super_admin'
    )
  )
  with check (
    exists (
        select 1 from public.admin_users
        where admin_users.user_id = auth.uid()
          and admin_users.role = 'super_admin'
    )
  );

create or replace function public.get_team_member_usernames()
returns table (game_username text)
language sql
stable
security definer
set search_path = ''
as $$
  select team_member.game_username
  from public.admin_users as team_member
  where team_member.game_username is not null
    and btrim(team_member.game_username) <> ''
    and exists (
          select 1
          from public.admin_users as requester
          where requester.user_id = auth.uid()
    )
  order by lower(team_member.game_username);
$$;

revoke all on function public.get_team_member_usernames() from public, anon, authenticated;
grant execute on function public.get_team_member_usernames() to authenticated;

create or replace function public.get_public_team_member_usernames()
returns table (game_username text)
language sql
stable
security definer
set search_path = ''
as $$
  select team_member.game_username
  from public.admin_users as team_member
  where team_member.role = 'admin'
    and team_member.game_username is not null
    and btrim(team_member.game_username) <> ''
  order by lower(team_member.game_username);
$$;

revoke all on function public.get_public_team_member_usernames() from public, anon, authenticated;
grant execute on function public.get_public_team_member_usernames() to anon, authenticated;

create or replace function public.review_team_access_request(
  p_request_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  access_request public.team_access_requests%rowtype;
begin
  if not exists (
    select 1 from public.admin_users
    where user_id = auth.uid()
      and role = 'super_admin'
  ) then
    raise exception 'Only a super admin can review team access requests';
  end if;

  select * into access_request
  from public.team_access_requests
  where id = p_request_id and status = 'pending'
  for update;

  if not found then
    raise exception 'This team access request is no longer pending';
  end if;

  if p_approve then
    insert into public.admin_users (user_id, role, game_username)
    values (access_request.user_id, 'admin', access_request.game_username)
    on conflict (user_id) do update
      set game_username = excluded.game_username;
  end if;

  update public.team_access_requests
  set status = case when p_approve then 'approved' else 'rejected' end,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_request_id;
end;
$$;

revoke all on function public.review_team_access_request(uuid, boolean) from public, anon;
grant execute on function public.review_team_access_request(uuid, boolean) to authenticated;

create or replace function public.get_member_shiny_preferences()
returns table (
  trainer text,
  favorite_shiny_id uuid,
  dream_pokemon_id integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select member.game_username, preference.favorite_shiny_id, preference.dream_pokemon_id
  from public.admin_users as member
  left join public.member_shiny_preferences as preference
    on preference.user_id = member.user_id
  where member.game_username is not null
    and btrim(member.game_username) <> ''
    and (
      member.role = 'admin'
      or member.user_id = auth.uid()
    )
  order by lower(member.game_username);
$$;

revoke all on function public.get_member_shiny_preferences() from public, anon, authenticated;
grant execute on function public.get_member_shiny_preferences() to anon, authenticated;

create or replace function public.set_member_shiny_preferences(
  p_favorite_shiny_id uuid,
  p_dream_pokemon_id integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  member_username text;
begin
  select game_username
  into member_username
  from public.admin_users
  where user_id = auth.uid();

  if member_username is null or btrim(member_username) = '' then
    raise exception 'Only a team member can set profile preferences';
  end if;

  if p_dream_pokemon_id is not null
    and p_dream_pokemon_id not between 1 and 649 then
    raise exception 'Dream Pokémon ID must be between 1 and 649';
  end if;

  if p_favorite_shiny_id is not null and not exists (
    select 1
    from public.shiny_submissions as shiny
    where shiny.id = p_favorite_shiny_id
      and shiny.status = 'approved'
      and lower(btrim(shiny.trainer)) = lower(btrim(member_username))
  ) then
    raise exception 'Favorite shiny must be an approved shiny belonging to the team member';
  end if;

  insert into public.member_shiny_preferences (
    user_id,
    favorite_shiny_id,
    dream_pokemon_id,
    updated_at
  )
  values (auth.uid(), p_favorite_shiny_id, p_dream_pokemon_id, now())
  on conflict (user_id) do update
    set favorite_shiny_id = excluded.favorite_shiny_id,
        dream_pokemon_id = excluded.dream_pokemon_id,
        updated_at = now();
end;
$$;

revoke all on function public.set_member_shiny_preferences(uuid, integer) from public, anon;
grant execute on function public.set_member_shiny_preferences(uuid, integer) to authenticated;
