create or replace function public.create_shiny_backup()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  backup_document jsonb;
begin
  if not exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
      and role = 'super_admin'
  ) then
    raise exception using errcode = '42501', message = 'Only a super admin can create a shiny backup';
  end if;

  select pg_catalog.jsonb_build_object(
    'format', 'team-sweetscent-shiny-backup',
    'version', 1,
    'created_at', pg_catalog.now(),
    'data', pg_catalog.jsonb_build_object(
      'shiny_submissions', coalesce(
        (
          select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(shiny) order by shiny.created_at, shiny.id)
          from public.shiny_submissions as shiny
        ),
        '[]'::jsonb
      ),
      'failed_shiny_encounters', coalesce(
        (
          select pg_catalog.jsonb_agg(pg_catalog.to_jsonb(failed) order by failed.created_at, failed.id)
          from public.failed_shiny_encounters as failed
        ),
        '[]'::jsonb
      ),
      'member_shiny_preferences', coalesce(
        (
          select pg_catalog.jsonb_agg(
            pg_catalog.jsonb_build_object(
              'user_id', member.user_id,
              'favorite_shiny_id', preference.favorite_shiny_id,
              'dream_pokemon_id', preference.dream_pokemon_id,
              'updated_at', preference.updated_at
            )
            order by pg_catalog.lower(member.game_username), member.user_id
          )
          from public.admin_users as member
          left join public.member_shiny_preferences as preference
            on preference.user_id = member.user_id
          where member.game_username is not null
            and pg_catalog.btrim(member.game_username) <> ''
        ),
        '[]'::jsonb
      )
    )
  )
  into backup_document;

  return backup_document;
end;
$function$;

create or replace function public.restore_shiny_backup(p_backup jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  shiny_rows jsonb;
  failed_rows jsonb;
  preference_rows jsonb;
begin
  if not exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
      and role = 'super_admin'
  ) then
    raise exception using errcode = '42501', message = 'Only a super admin can restore a shiny backup';
  end if;

  if p_backup ->> 'format' is distinct from 'team-sweetscent-shiny-backup'
    or p_backup ->> 'version' is distinct from '1' then
    raise exception using errcode = '22023', message = 'Unsupported shiny backup format or version';
  end if;

  shiny_rows := p_backup #> '{data,shiny_submissions}';
  failed_rows := p_backup #> '{data,failed_shiny_encounters}';
  preference_rows := p_backup #> '{data,member_shiny_preferences}';

  if pg_catalog.jsonb_typeof(shiny_rows) is distinct from 'array'
    or pg_catalog.jsonb_typeof(failed_rows) is distinct from 'array'
    or pg_catalog.jsonb_typeof(preference_rows) is distinct from 'array' then
    raise exception using errcode = '22023', message = 'Shiny backup data is incomplete or invalid';
  end if;

  lock table
    public.failed_shiny_encounters,
    public.shiny_submissions,
    public.member_shiny_preferences
  in share row exclusive mode;

  delete from public.failed_shiny_encounters as current_row
  where not exists (
    select 1
    from pg_catalog.jsonb_to_recordset(failed_rows) as backup(id uuid)
    where backup.id = current_row.id
  );

  insert into public.failed_shiny_encounters (
    id, owner_id, pokemon_id, pokemon, trainer, date, created_at
  )
  select
    backup.id,
    case
      when backup.owner_id is null or exists (
        select 1 from auth.users as auth_user where auth_user.id = backup.owner_id
      ) then backup.owner_id
      else null
    end,
    backup.pokemon_id,
    backup.pokemon,
    backup.trainer,
    backup.date,
    backup.created_at
  from pg_catalog.jsonb_to_recordset(failed_rows) as backup(
    id uuid,
    owner_id uuid,
    pokemon_id integer,
    pokemon text,
    trainer text,
    date date,
    created_at timestamptz
  )
  on conflict (id) do update set
    owner_id = excluded.owner_id,
    pokemon_id = excluded.pokemon_id,
    pokemon = excluded.pokemon,
    trainer = excluded.trainer,
    date = excluded.date,
    created_at = excluded.created_at;

  delete from public.shiny_submissions as current_row
  where not exists (
    select 1
    from pg_catalog.jsonb_to_recordset(shiny_rows) as backup(id uuid)
    where backup.id = current_row.id
  );

  insert into public.shiny_submissions (
    id, owner_id, pokemon_id, pokemon, trainer, encounters, location, method,
    date, nature, ivs, status, created_at, reviewed_at, reviewed_by
  )
  select
    backup.id,
    case
      when backup.owner_id is null or exists (
        select 1 from auth.users as auth_user where auth_user.id = backup.owner_id
      ) then backup.owner_id
      else null
    end,
    backup.pokemon_id,
    backup.pokemon,
    backup.trainer,
    backup.encounters,
    backup.location,
    backup.method,
    backup.date,
    backup.nature,
    backup.ivs,
    backup.status,
    backup.created_at,
    backup.reviewed_at,
    backup.reviewed_by
  from pg_catalog.jsonb_to_recordset(shiny_rows) as backup(
    id uuid,
    owner_id uuid,
    pokemon_id integer,
    pokemon text,
    trainer text,
    encounters integer,
    location text,
    method text,
    date date,
    nature text,
    ivs jsonb,
    status text,
    created_at timestamptz,
    reviewed_at timestamptz,
    reviewed_by uuid
  )
  on conflict (id) do update set
    owner_id = excluded.owner_id,
    pokemon_id = excluded.pokemon_id,
    pokemon = excluded.pokemon,
    trainer = excluded.trainer,
    encounters = excluded.encounters,
    location = excluded.location,
    method = excluded.method,
    date = excluded.date,
    nature = excluded.nature,
    ivs = excluded.ivs,
    status = excluded.status,
    created_at = excluded.created_at,
    reviewed_at = excluded.reviewed_at,
    reviewed_by = excluded.reviewed_by;

  delete from public.member_shiny_preferences
  where user_id is not null;

  insert into public.member_shiny_preferences (
    user_id, favorite_shiny_id, dream_pokemon_id, updated_at
  )
  select
    backup.user_id,
    backup.favorite_shiny_id,
    backup.dream_pokemon_id,
    coalesce(backup.updated_at, pg_catalog.now())
  from pg_catalog.jsonb_to_recordset(preference_rows) as backup(
    user_id uuid,
    favorite_shiny_id uuid,
    dream_pokemon_id integer,
    updated_at timestamptz
  )
  where exists (
    select 1
    from public.admin_users as member
    where member.user_id = backup.user_id
  )
  on conflict (user_id) do update set
    favorite_shiny_id = excluded.favorite_shiny_id,
    dream_pokemon_id = excluded.dream_pokemon_id,
    updated_at = excluded.updated_at;
end;
$function$;

revoke all on function public.create_shiny_backup() from public, anon, authenticated;
revoke all on function public.restore_shiny_backup(jsonb) from public, anon, authenticated;
grant execute on function public.create_shiny_backup() to authenticated;
grant execute on function public.restore_shiny_backup(jsonb) to authenticated;
