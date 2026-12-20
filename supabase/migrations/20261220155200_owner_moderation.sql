begin;

create schema if not exists garden_admin;
revoke all on schema garden_admin from public, anon, authenticated;

-- Provision an owner by UUID in the dashboard only, never by public profile or client metadata.
create table garden_admin.owners (
    user_id uuid primary key references auth.users(id) on delete cascade
);
create table garden_admin.banner_actions (
    id bigint generated always as identity primary key,
    actor uuid not null,
    profile_id uuid not null,
    banner_id uuid not null,
    new_status text not null check (new_status in ('approved', 'hidden')),
    created_at timestamptz not null default now()
);
alter table garden_admin.owners enable row level security;
alter table garden_admin.banner_actions enable row level security;
revoke all on all tables in schema garden_admin from public, anon, authenticated;

create function public.is_garden_owner()
returns boolean language sql stable security definer set search_path = ''
as $$
    select exists(select 1 from garden_admin.owners o where o.user_id = auth.uid());
$$;

create function public.owner_moderation_list(p_kind text, p_offset integer)
returns table (
    record_id text, target_type text, target_id uuid, banner_id uuid,
    subject text, detail text, context text, state text, created_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
    if not public.is_garden_owner() then
        raise exception 'Owner access required.' using errcode = '42501';
    end if;
    if p_offset is null or p_offset < 0 or p_offset > 100000 then
        raise exception 'Invalid page.' using errcode = '22023';
    end if;
    case p_kind
        when 'banner' then return query
            select (row_number() over (order by r.created_at desc, r.reporter_id, r.banner_id))::text, 'banner'::text, r.profile_id, r.banner_id,
                p.display_name, r.reason, null::text, coalesce(b.status, 'unavailable'), r.created_at
            from public.member_banner_reports r
            join public.profiles p on p.id = r.profile_id
            left join public.member_page_banners b on b.profile_id = r.profile_id and b.banner_id = r.banner_id
            order by r.created_at desc, r.reporter_id, r.banner_id limit 26 offset p_offset;
        when 'content' then return query
            select r.id::text,
                case when r.post_id is not null then 'post' when r.comment_id is not null then 'comment' else 'profile' end,
                coalesce(r.post_id,r.comment_id,r.reported_user_id), null::uuid,
                p.display_name, r.reason, coalesce(item.body, reply.body), null::text, r.created_at
            from public.content_reports r
            left join public.posts item on item.id = r.post_id
            left join public.post_comments reply on reply.id = r.comment_id
            left join public.profiles p on p.id = r.reported_user_id
            order by r.created_at desc, r.id limit 26 offset p_offset;
        when 'suggestion' then return query
            select s.id::text, 'suggestion'::text, null::uuid, null::uuid,
                s.category, s.message, null::text, null::text, s.created_at
            from public.garden_suggestions s
            order by s.created_at desc, s.id limit 26 offset p_offset;
        else raise exception 'Invalid report type.' using errcode = '22023';
    end case;
end;
$$;

create function public.owner_reported_banner(p_profile_id uuid, p_banner_id uuid)
returns text language plpgsql stable security definer set search_path = ''
as $$
begin
    if not public.is_garden_owner() then
        raise exception 'Owner access required.' using errcode = '42501';
    end if;
    return (select pg_catalog.replace(pg_catalog.encode(b.jpeg, 'base64'), chr(10), '')
        from public.member_page_banners b
        where b.profile_id = p_profile_id and b.banner_id = p_banner_id
            and exists (select 1 from public.member_banner_reports r
                where r.profile_id = b.profile_id and r.banner_id = b.banner_id));
end;
$$;

create function public.owner_set_reported_banner_hidden(p_profile_id uuid, p_banner_id uuid, p_hidden boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare next_status text := case when p_hidden then 'hidden' else 'approved' end;
begin
    if not public.is_garden_owner() then
        raise exception 'Owner access required.' using errcode = '42501';
    end if;
    if p_hidden is null then
        raise exception 'Invalid banner action.' using errcode = '22023';
    end if;
    update public.member_page_banners b set status = next_status
    where b.profile_id = p_profile_id and b.banner_id = p_banner_id
        and b.status = case when p_hidden then 'approved' else 'hidden' end
        and exists(select 1 from public.member_banner_reports r
            where r.profile_id = b.profile_id and r.banner_id = b.banner_id);
    if not found then return false; end if;
    insert into garden_admin.banner_actions (actor, profile_id, banner_id, new_status)
        values (auth.uid(), p_profile_id, p_banner_id, next_status);
    return true;
end;
$$;

revoke all on function public.is_garden_owner(), public.owner_moderation_list(text,integer),
    public.owner_reported_banner(uuid,uuid), public.owner_set_reported_banner_hidden(uuid,uuid,boolean)
    from public, anon, authenticated;
grant execute on function public.is_garden_owner(), public.owner_moderation_list(text,integer),
    public.owner_reported_banner(uuid,uuid), public.owner_set_reported_banner_hidden(uuid,uuid,boolean)
    to authenticated;

commit;
