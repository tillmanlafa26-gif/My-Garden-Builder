-- Store-release safety: terms acceptance, account deletion, and owner actions on reports.

begin;

alter table public.profiles
    add column if not exists terms_accepted_at timestamptz,
    add column if not exists terms_version text;

comment on column public.profiles.terms_accepted_at is
'When the member last agreed to the Terms of Use and community rules.';

comment on column public.profiles.terms_version is
'Terms version the member agreed to, such as 2026-12-31.';

alter table public.profiles
    drop constraint if exists profiles_terms_version_length;

alter table public.profiles
    add constraint profiles_terms_version_length
    check (
        terms_version is null
        or char_length(terms_version) <= 32
    );

alter table public.content_reports
    add column if not exists resolved_at timestamptz,
    add column if not exists resolution text;

alter table public.content_reports
    drop constraint if exists content_reports_resolution_length;

alter table public.content_reports
    add constraint content_reports_resolution_length
    check (
        resolution is null
        or char_length(resolution) <= 280
    );

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    dob_text text;
    dob date;
    adult_cutoff date := (current_date - interval '18 years')::date;
    accepted_terms boolean := lower(coalesce(new.raw_user_meta_data ->> 'terms_accepted', '')) in ('true', 't', '1');
    accepted_version text := nullif(btrim(new.raw_user_meta_data ->> 'terms_version'), '');
begin
    dob_text := nullif(btrim(new.raw_user_meta_data ->> 'date_of_birth'), '');

    if dob_text is null or dob_text !~ '^\d{4}-\d{2}-\d{2}$' then
        raise exception 'Enter a valid date of birth. You must be 18 or older to join.'
            using errcode = '23514';
    end if;

    begin
        dob := dob_text::date;
    exception
        when others then
            raise exception 'Enter a valid date of birth. You must be 18 or older to join.'
                using errcode = '23514';
    end;

    if dob > adult_cutoff then
        raise exception 'You must be 18 or older to create an account.'
            using errcode = '23514';
    end if;

    insert into public.profiles (
        id,
        display_name,
        date_of_birth,
        terms_accepted_at,
        terms_version
    )
    values (
        new.id,
        left(
            nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
            60
        ),
        dob,
        case when accepted_terms then now() else null end,
        case when accepted_terms then left(accepted_version, 32) else null end
    )
    on conflict (id) do nothing;

    insert into public.user_preferences (
        user_id
    )
    values (
        new.id
    )
    on conflict (user_id) do nothing;

    return new;
end;
$$;

revoke all on function public.handle_new_user()
    from public, anon, authenticated;

create or replace function public.accept_current_terms(p_terms_version text)
returns timestamptz
language plpgsql
security invoker
set search_path = ''
as $$
declare
    actor uuid := (select auth.uid());
    version text := left(nullif(btrim(p_terms_version), ''), 32);
    accepted timestamptz;
begin
    if actor is null then
        raise exception 'Sign in to agree to the terms.'
            using errcode = '42501';
    end if;

    if version is null then
        raise exception 'A terms version is required.'
            using errcode = '22023';
    end if;

    update public.profiles
    set
        terms_accepted_at = now(),
        terms_version = version,
        updated_at = now()
    where id = actor
    returning terms_accepted_at into accepted;

    if accepted is null then
        raise exception 'Confirm your date of birth before agreeing to the terms.'
            using errcode = '42501';
    end if;

    return accepted;
end;
$$;

revoke all on function public.accept_current_terms(text) from public, anon;
grant execute on function public.accept_current_terms(text) to authenticated;

create or replace function public.delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    actor uuid := (select auth.uid());
begin
    if actor is null then
        raise exception 'Sign in to delete your account.'
            using errcode = '42501';
    end if;

    delete from storage.objects
    where bucket_id in ('garden-photos', 'post-photos')
      and (storage.foldername(name))[1] = actor::text;

    delete from auth.users
    where id = actor;
end;
$$;

revoke all on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

create or replace function public.owner_remove_reported_content(p_report_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    report public.content_reports%rowtype;
begin
    if not public.is_garden_owner() then
        raise exception 'Owner access required.' using errcode = '42501';
    end if;

    select *
    into report
    from public.content_reports
    where id = p_report_id;

    if not found then
        return false;
    end if;

    update public.content_reports
    set
        resolved_at = now(),
        resolution = 'Removed after review'
    where id = p_report_id
       or (report.post_id is not null and post_id = report.post_id)
       or (report.comment_id is not null and comment_id = report.comment_id);

    if report.post_id is not null then
        delete from public.posts
        where id = report.post_id;
    elsif report.comment_id is not null then
        delete from public.post_comments
        where id = report.comment_id;
    end if;

    return true;
end;
$$;

create or replace function public.owner_resolve_content_report(p_report_id uuid, p_resolution text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    note text := left(nullif(btrim(p_resolution), ''), 280);
begin
    if not public.is_garden_owner() then
        raise exception 'Owner access required.' using errcode = '42501';
    end if;

    if note is null then
        raise exception 'Add a short resolution note.' using errcode = '22023';
    end if;

    update public.content_reports
    set
        resolved_at = now(),
        resolution = note
    where id = p_report_id;

    return found;
end;
$$;

create or replace function public.owner_moderation_list(p_kind text, p_offset integer)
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
                p.display_name, r.reason, coalesce(item.body, reply.body), r.resolution, r.created_at
            from public.content_reports r
            left join public.posts item on item.id = r.post_id
            left join public.post_comments reply on reply.id = r.comment_id
            left join public.profiles p on p.id = r.reported_user_id
            where r.resolved_at is null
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

revoke all on function public.owner_remove_reported_content(uuid) from public, anon;
revoke all on function public.owner_resolve_content_report(uuid, text) from public, anon;
grant execute on function public.owner_remove_reported_content(uuid) to authenticated;
grant execute on function public.owner_resolve_content_report(uuid, text) to authenticated;

commit;
