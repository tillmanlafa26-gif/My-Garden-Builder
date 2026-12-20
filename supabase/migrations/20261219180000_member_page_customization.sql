begin;

create table if not exists public.member_page_settings (
    profile_id uuid primary key references public.profiles(id) on delete cascade,
    settings jsonb not null
);
create table if not exists public.member_page_banners (
    profile_id uuid primary key references public.profiles(id) on delete cascade,
    banner_id uuid not null default gen_random_uuid(),
    jpeg bytea not null check (octet_length(jpeg) between 32 and 307200),
    status text not null default 'pending' check (status in ('pending', 'approved', 'hidden')),
    updated_at timestamptz not null default now()
);
create table if not exists public.member_banner_reports (
    reporter_id uuid not null references public.profiles(id) on delete cascade,
    profile_id uuid not null references public.profiles(id) on delete cascade,
    banner_id uuid not null,
    reason text not null check (char_length(reason) between 3 and 300),
    created_at timestamptz not null default now(),
    primary key (reporter_id, banner_id)
);
create table if not exists public.member_page_quota (
    profile_id uuid not null references public.profiles(id) on delete cascade,
    action text not null,
    day date not null,
    hits int not null,
    primary key(profile_id, action, day)
);
alter table public.member_page_settings enable row level security;
alter table public.member_page_banners enable row level security;
alter table public.member_banner_reports enable row level security;
alter table public.member_page_quota enable row level security;
revoke all on public.member_page_settings, public.member_page_banners, public.member_banner_reports, public.member_page_quota from public, anon, authenticated;
grant select on public.member_page_banners, public.member_banner_reports to service_role;
grant update (status) on public.member_page_banners to service_role;

create or replace function public.member_page_take_quota(p_uid uuid,p_action text,p_cap int)
returns void language plpgsql set search_path = '' as $$
declare n int;
begin
    insert into public.member_page_quota as q values(p_uid,p_action,current_date,1)
    on conflict(profile_id,action,day) do update set hits=q.hits+1 returning hits into n;
    if n > p_cap then raise exception 'Daily member page limit reached.' using errcode='P0001'; end if;
    delete from public.member_page_quota where profile_id=p_uid and day < current_date - 2;
end;
$$;

create or replace function public.save_member_page(p_settings jsonb)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); feature uuid; music jsonb;
begin
    if uid is null or not public.current_user_is_adult() then
        raise exception 'Adult account required.' using errcode='42501';
    end if;
    if p_settings is null or octet_length(p_settings::text) > 1500 or jsonb_typeof(p_settings) <> 'object' then
        raise exception 'Invalid member page settings.' using errcode='22023';
    end if;
    if (p_settings - array['theme','starter','layout','sections','spotify','featuredId']) <> '{}'::jsonb
        or coalesce(p_settings->>'theme','') not in ('garden','woodland','sunrise','coastal')
        or coalesce(p_settings->>'starter','') not in ('leaves','sun','soil','none')
        or coalesce(p_settings->>'layout','') not in ('stacked','split')
        or coalesce(jsonb_typeof(p_settings->'sections'),'') <> 'array' then
        raise exception 'Invalid member page settings.' using errcode='22023';
    end if;
    if jsonb_array_length(p_settings->'sections') > 4
       or exists (select 1 from jsonb_array_elements(p_settings->'sections') x where x not in ('"about"','"featured"','"posts"','"music"'))
       or (select count(distinct x) from jsonb_array_elements(p_settings->'sections') x) <> jsonb_array_length(p_settings->'sections') then
        raise exception 'Invalid member page sections.' using errcode='22023';
    end if;
    music := p_settings->'spotify';
    if music is not null and music <> 'null'::jsonb then
        if jsonb_typeof(music) <> 'object' or (music - array['type','id']) <> '{}'::jsonb
           or coalesce(music->>'type','') not in ('track','playlist')
           or coalesce(jsonb_typeof(music->'id'),'') <> 'string'
           or coalesce(music->>'id','') !~ '^[A-Za-z0-9]{22}$' then
            raise exception 'Invalid Spotify track or playlist.' using errcode='22023';
        end if;
    end if;
    if p_settings->>'featuredId' is not null then
        feature := (p_settings->>'featuredId')::uuid;
        if not exists(select 1 from public.posts where id=feature and author_id=uid) then
            raise exception 'Choose one of your existing feed posts.' using errcode='22023';
        end if;
    end if;
    perform public.member_page_take_quota(uid,'settings',60);
    insert into public.member_page_settings values(uid,p_settings)
    on conflict(profile_id) do update set settings=excluded.settings;
    return true;
end;
$$;

-- Require a baseline color/grayscale JPEG, strip APP and COM metadata, and
-- permit only escaped FF / restart markers in its single entropy scan.
create or replace function public.clean_member_banner(p_raw bytea)
returns bytea language plpgsql immutable set search_path = '' as $$
declare
    out bytea := decode('ffd8','hex');
    n int := octet_length(p_raw); i int := 2; j int; mark int; seg int;
    w int; h int; comps int; saw_frame boolean := false;
begin
    if n is null or n not between 32 and 307200 or substring(p_raw from 1 for 2) <> decode('ffd8','hex') then
        raise exception 'Choose a valid JPEG no larger than 300 KB.' using errcode='22023';
    end if;
    while i+3<n loop
        if get_byte(p_raw,i) <> 255 then exit; end if;
        mark := get_byte(p_raw,i+1);
        seg := get_byte(p_raw,i+2)*256+get_byte(p_raw,i+3);
        if seg<2 or i+2+seg>n then exit; end if;
        if mark=192 then
            if saw_frame or seg<11 or get_byte(p_raw,i+4)<>8 then exit; end if;
            h := get_byte(p_raw,i+5)*256+get_byte(p_raw,i+6);
            w := get_byte(p_raw,i+7)*256+get_byte(p_raw,i+8);
            comps := get_byte(p_raw,i+9);
            if w not between 1 and 1600 or h not between 1 and 900 or comps not in (1,3) or seg<>8+3*comps then exit; end if;
            saw_frame := true;
        end if;
        if mark in (192,196,219,221,218) then
            out := out || substring(p_raw from i+1 for seg+2);
        elsif not (mark between 224 and 239 or mark=254) then
            exit;
        end if;
        i := i+2+seg;
        if mark=218 then
            if not saw_frame or seg<>6+2*comps then exit; end if;
            j := i;
            while j+1<n loop
                if get_byte(p_raw,j) <> 255 then j:=j+1; continue; end if;
                mark := get_byte(p_raw,j+1);
                if mark=217 and j=n-2 and j>i then
                    return out || substring(p_raw from i+1);
                end if;
                if mark=0 or mark between 208 and 215 then j:=j+2; continue; end if;
                exit;
            end loop;
            exit;
        end if;
    end loop;
    raise exception 'The JPEG banner could not be validated.' using errcode='22023';
end;
$$;

create or replace function public.submit_member_banner(p_jpeg text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); jpg bytea;
begin
    if uid is null or not public.current_user_is_adult() then raise exception 'Adult account required.' using errcode='42501'; end if;
    if p_jpeg is null or octet_length(p_jpeg) not between 44 and 409600
        or p_jpeg !~ '^[A-Za-z0-9+/]+={0,2}$' then
        raise exception 'Choose a valid JPEG no larger than 300 KB.' using errcode='22023';
    end if;
    perform public.member_page_take_quota(uid,'banner',5);
    jpg:=public.clean_member_banner(decode(p_jpeg,'base64'));
    insert into public.member_page_banners(profile_id,jpeg) values(uid,jpg)
    on conflict(profile_id) do update set jpeg=excluded.jpeg, banner_id=excluded.banner_id, status='pending',updated_at=now();
    return true;
end;
$$;

create or replace function public.remove_member_banner()
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid();
begin
    if uid is null or not public.current_user_is_adult() then raise exception 'Adult account required.' using errcode='42501'; end if;
    delete from public.member_page_banners where profile_id=uid;
    return true;
end;
$$;

create or replace function public.get_member_page(p_profile_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); prefs jsonb; img public.member_page_banners%rowtype;
begin
    if uid is null or not public.current_user_is_adult() or public.profiles_are_blocked(uid,p_profile_id)
        or not exists(select 1 from public.profiles where id=p_profile_id) then return null; end if;
    select settings into prefs from public.member_page_settings where profile_id=p_profile_id;
    if prefs->>'featuredId' is not null and not exists(
        select 1 from public.posts where id=(prefs->>'featuredId')::uuid and author_id=p_profile_id
    ) then prefs:=jsonb_set(prefs,'{featuredId}','null'); end if;
    select * into img from public.member_page_banners where profile_id=p_profile_id and (uid=p_profile_id or status='approved');
    return jsonb_build_object('settings',prefs,'banner',replace(encode(img.jpeg,'base64'),chr(10),''),
        'bannerId',img.banner_id,'status',coalesce(img.status,'none'));
end;
$$;

create or replace function public.report_member_banner(p_profile_id uuid,p_banner_id uuid,p_reason text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid(); body text:=btrim(p_reason);
begin
    if uid is null or not public.current_user_is_adult() or uid=p_profile_id
       or public.profiles_are_blocked(uid,p_profile_id) then raise exception 'Banner unavailable.' using errcode='42501'; end if;
    if body is null or char_length(body) not between 3 and 300 then
        raise exception 'Write a reason between 3 and 300 characters.' using errcode='22023';
    end if;
    if not exists(select 1 from public.member_page_banners where profile_id=p_profile_id and banner_id=p_banner_id and status='approved' for share) then
        raise exception 'Banner no longer available.' using errcode='22023';
    end if;
    if exists(select 1 from public.member_banner_reports where reporter_id=uid and banner_id=p_banner_id) then return true; end if;
    perform public.member_page_take_quota(uid,'report',12);
    insert into public.member_banner_reports(reporter_id,profile_id,banner_id,reason) values(uid,p_profile_id,p_banner_id,body)
        on conflict(reporter_id,banner_id) do nothing;
    return true;
end;
$$;

revoke all on function public.member_page_take_quota(uuid,text,int), public.clean_member_banner(bytea) from public, anon, authenticated;
revoke all on function public.save_member_page(jsonb), public.submit_member_banner(text), public.remove_member_banner(),
    public.get_member_page(uuid), public.report_member_banner(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.save_member_page(jsonb), public.submit_member_banner(text), public.remove_member_banner(),
    public.get_member_page(uuid), public.report_member_banner(uuid,uuid,text) to authenticated;
commit;
