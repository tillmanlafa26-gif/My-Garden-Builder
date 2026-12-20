begin;

-- Older clients can omit the new fields. Only fixed visual enums are stored.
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
    if (p_settings - array['theme','starter','layout','sections','spotify','featuredId','accent','cards','spacing','heading','bannerSize']) <> '{}'::jsonb
        or coalesce(p_settings->>'theme','') not in ('garden','woodland','sunrise','coastal')
        or coalesce(p_settings->>'starter','') not in ('leaves','sun','soil','none')
        or coalesce(p_settings->>'layout','') not in ('stacked','split')
        or coalesce(jsonb_typeof(p_settings->'sections'),'') <> 'array'
        or (p_settings ? 'accent' and coalesce(p_settings->>'accent','') not in ('theme','fern','clay','indigo','plum','slate'))
        or (p_settings ? 'cards' and coalesce(p_settings->>'cards','') not in ('rounded','outline','flat'))
        or (p_settings ? 'spacing' and coalesce(p_settings->>'spacing','') not in ('balanced','compact','airy'))
        or (p_settings ? 'heading' and coalesce(p_settings->>'heading','') not in ('clean','classic'))
        or (p_settings ? 'bannerSize' and coalesce(p_settings->>'bannerSize','') not in ('standard','slim','tall')) then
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

revoke all on function public.save_member_page(jsonb) from public, anon, authenticated;
grant execute on function public.save_member_page(jsonb) to authenticated;

commit;
