-- Display names can change twice in a rolling 12 months. The initial
-- profile insert is free; authorization never depends on the application UI.

create table if not exists public.profile_display_name_changes (
    id bigint generated always as identity primary key,
    user_id uuid not null references auth.users(id) on delete cascade,
    changed_at timestamptz not null
);

create index if not exists profile_display_name_changes_user_time_idx
    on public.profile_display_name_changes (user_id, changed_at);

alter table public.profile_display_name_changes enable row level security;
revoke all on table public.profile_display_name_changes from public, anon, authenticated;
revoke all on sequence public.profile_display_name_changes_id_seq from public, anon, authenticated;

-- Prevent an account from deleting/reinserting its profile to reset its name.
-- Deleting an auth account still cascades normally.
drop policy if exists "profiles_delete_own" on public.profiles;
revoke delete, truncate, trigger on public.profiles from public, anon, authenticated;

-- Match JavaScript String.trim(), including tabs and nonbreaking spaces.
create or replace function public.normalize_profile_display_name(value text)
returns text
language sql
immutable
strict
set search_path = ''
as $$
    select nullif(btrim(value, U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF'), '');
$$;

create or replace function public.normalize_profile_display_name_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.display_name := public.normalize_profile_display_name(new.display_name);
    return new;
end;
$$;

create or replace function public.enforce_profile_display_name_change_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
set timezone = 'UTC'
as $$
declare
    -- The profile UPDATE already holds the row lock, serializing changes
    -- for this user. The volatile trigger's query sees committed history.
    change_time timestamptz := clock_timestamp();
    recent_changes bigint;
    next_eligible timestamptz;
begin
    if public.normalize_profile_display_name(old.display_name) is not distinct from
       public.normalize_profile_display_name(new.display_name) then
        return new;
    end if;

    select count(*), min(changed_at + interval '12 months')
      into recent_changes, next_eligible
      from public.profile_display_name_changes
     where user_id = new.id
       and changed_at + interval '12 months' > change_time;

    if recent_changes >= 2 then
        raise exception 'Display names can be changed twice every 12 months.'
            using errcode = 'PT429',
                  detail = 'Next eligible at ' || next_eligible::text;
    end if;

    insert into public.profile_display_name_changes (user_id, changed_at)
    values (new.id, change_time);

    return new;
end;
$$;

drop trigger if exists profiles_normalize_display_name on public.profiles;
create trigger profiles_normalize_display_name
before insert or update of display_name on public.profiles
for each row execute function public.normalize_profile_display_name_write();

drop trigger if exists profiles_enforce_display_name_change_limit on public.profiles;
create trigger profiles_enforce_display_name_change_limit
after update on public.profiles
for each row
when (old.display_name is distinct from new.display_name)
execute function public.enforce_profile_display_name_change_limit();

create or replace function public.get_display_name_change_status()
returns table (remaining integer, next_eligible_at timestamptz)
language sql
stable
security definer
set search_path = ''
set timezone = 'UTC'
as $$
    select greatest(0, 2 - count(history.changed_at))::integer,
           case when count(history.changed_at) >= 2
                then min(history.changed_at + interval '12 months')
                else null end
      from (select auth.uid() as id) caller
      left join public.profile_display_name_changes history
        on history.user_id = caller.id
       and history.changed_at + interval '12 months' > statement_timestamp()
     where caller.id is not null
     group by caller.id;
$$;

revoke all on function public.normalize_profile_display_name_write() from public, anon, authenticated;
revoke all on function public.enforce_profile_display_name_change_limit() from public, anon, authenticated;
revoke all on function public.get_display_name_change_status() from public, anon, authenticated;
grant execute on function public.get_display_name_change_status() to authenticated;
