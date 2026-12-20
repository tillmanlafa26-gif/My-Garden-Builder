begin;

-- The member confirms the image rules; moderators only intervene after publication.
alter table public.member_page_banners alter column status set default 'approved';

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
    insert into public.member_page_banners(profile_id,jpeg,status) values(uid,jpg,'approved')
    on conflict(profile_id) do update set jpeg=excluded.jpeg, banner_id=excluded.banner_id, status='approved',updated_at=now()
    where not (member_page_banners.status='hidden' and member_page_banners.jpeg=excluded.jpeg);
    if not found then
        raise exception 'This image was hidden by a moderator. Choose a different banner.' using errcode='22023';
    end if;
    return true;
end;
$$;

-- A banned image record is not made visible by removal; owners can replace it
-- with a different image or leave the starter banner in use.
create or replace function public.remove_member_banner()
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid:=auth.uid();
begin
    if uid is null or not public.current_user_is_adult() then raise exception 'Adult account required.' using errcode='42501'; end if;
    delete from public.member_page_banners where profile_id=uid and status <> 'hidden';
    return true;
end;
$$;

revoke all on function public.submit_member_banner(text), public.remove_member_banner() from public, anon, authenticated;
grant execute on function public.submit_member_banner(text), public.remove_member_banner() to authenticated;
commit;
