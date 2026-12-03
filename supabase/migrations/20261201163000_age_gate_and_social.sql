-- =========================================================
-- My Garden Builder
-- Age gate (18+) and a small social feed
--
-- Run this after the earlier garden migrations.
-- Private garden tables stay private.
-- Only signed-in adults can see posts, profiles, likes, and comments.
-- =========================================================


-- =========================================================
-- PROFILE FIELDS
-- date_of_birth is private. It is not on the public profile view.
-- bio and hardiness_zone are optional public details.
-- =========================================================

alter table public.profiles
    add column if not exists date_of_birth date,
    add column if not exists bio text,
    add column if not exists hardiness_zone text;

comment on column public.profiles.date_of_birth is
'Private birthday used only to confirm the member is 18 or older.';

comment on column public.profiles.bio is
'Optional public bio, up to 280 characters.';

comment on column public.profiles.hardiness_zone is
'Optional public growing zone, such as 7b.';

alter table public.profiles
    drop constraint if exists profiles_display_name_length;

alter table public.profiles
    add constraint profiles_display_name_length
    check (
        display_name is null
        or char_length(display_name) <= 60
    );

alter table public.profiles
    drop constraint if exists profiles_bio_length;

alter table public.profiles
    add constraint profiles_bio_length
    check (
        bio is null
        or char_length(bio) <= 280
    );

alter table public.profiles
    drop constraint if exists profiles_zone_length;

alter table public.profiles
    add constraint profiles_zone_length
    check (
        hardiness_zone is null
        or char_length(hardiness_zone) <= 16
    );

-- Null is allowed so gardens created before this migration still load.
-- A real under-18 date can never be stored.
alter table public.profiles
    drop constraint if exists profiles_date_of_birth_adult;

alter table public.profiles
    add constraint profiles_date_of_birth_adult
    check (
        date_of_birth is null
        or date_of_birth <= (current_date - interval '18 years')::date
    );


create or replace function public.enforce_adult_date_of_birth()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
    adult_cutoff date := (current_date - interval '18 years')::date;
begin
    if tg_op = 'INSERT' then
        if new.date_of_birth is null or new.date_of_birth > adult_cutoff then
            raise exception 'You must be 18 or older to use My Garden Builder.'
                using errcode = '23514';
        end if;
    elsif new.date_of_birth is distinct from old.date_of_birth then
        if new.date_of_birth is null or new.date_of_birth > adult_cutoff then
            raise exception 'You must be 18 or older to use My Garden Builder.'
                using errcode = '23514';
        end if;
    end if;

    return new;
end;
$$;

drop trigger if exists profiles_enforce_adult_date_of_birth
    on public.profiles;

create trigger profiles_enforce_adult_date_of_birth
before insert or update on public.profiles
for each row
execute function public.enforce_adult_date_of_birth();

revoke all on function public.enforce_adult_date_of_birth()
    from public, anon, authenticated;


-- =========================================================
-- SIGN-UP
-- The auth trigger copies the birthday from sign-up metadata.
-- A missing or under-18 birthday cancels the new account.
-- =========================================================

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
        date_of_birth
    )
    values (
        new.id,
        left(
            nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
            60
        ),
        dob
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


-- True only when the signed-in member has an adult birthday on file.
create or replace function public.current_user_is_adult()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
    select exists (
        select 1
        from public.profiles
        where id = (select auth.uid())
            and date_of_birth is not null
            and date_of_birth <= (current_date - interval '18 years')::date
    );
$$;

revoke all on function public.current_user_is_adult() from public, anon;
grant execute on function public.current_user_is_adult() to authenticated;


-- =========================================================
-- SOCIAL TABLES
-- =========================================================

create table if not exists public.posts (
    id uuid primary key default gen_random_uuid(),
    author_id uuid not null references public.profiles (id) on delete cascade,
    body text not null,
    photo_path text,
    like_count integer not null default 0,
    comment_count integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    constraint posts_body_length check (
        char_length(btrim(body)) between 1 and 1000
    ),
    constraint posts_counts_nonnegative check (
        like_count >= 0
        and comment_count >= 0
    )
);

create index if not exists posts_feed_idx
    on public.posts (created_at desc, id desc);

create index if not exists posts_author_idx
    on public.posts (author_id, created_at desc);

create table if not exists public.follows (
    follower_id uuid not null references public.profiles (id) on delete cascade,
    following_id uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (follower_id, following_id),
    constraint follows_not_self check (follower_id <> following_id)
);

create index if not exists follows_following_idx
    on public.follows (following_id);

create table if not exists public.post_likes (
    post_id uuid not null references public.posts (id) on delete cascade,
    user_id uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);

create table if not exists public.post_comments (
    id uuid primary key default gen_random_uuid(),
    post_id uuid not null references public.posts (id) on delete cascade,
    author_id uuid not null references public.profiles (id) on delete cascade,
    body text not null,
    created_at timestamptz not null default now(),
    constraint post_comments_body_length check (
        char_length(btrim(body)) between 1 and 500
    )
);

create index if not exists post_comments_post_idx
    on public.post_comments (post_id, created_at);

create table if not exists public.user_blocks (
    blocker_id uuid not null references public.profiles (id) on delete cascade,
    blocked_id uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    constraint user_blocks_not_self check (blocker_id <> blocked_id)
);

create table if not exists public.content_reports (
    id uuid primary key default gen_random_uuid(),
    reporter_id uuid not null references public.profiles (id) on delete cascade,
    post_id uuid references public.posts (id) on delete cascade,
    comment_id uuid references public.post_comments (id) on delete cascade,
    reported_user_id uuid references public.profiles (id) on delete cascade,
    reason text not null,
    created_at timestamptz not null default now(),
    constraint content_reports_reason_length check (
        char_length(btrim(reason)) between 1 and 280
    ),
    constraint content_reports_one_target check (
        (post_id is not null)::integer
        + (comment_id is not null)::integer
        + (reported_user_id is not null)::integer = 1
    )
);

create unique index if not exists content_reports_post_once
    on public.content_reports (reporter_id, post_id)
    where post_id is not null;

create unique index if not exists content_reports_comment_once
    on public.content_reports (reporter_id, comment_id)
    where comment_id is not null;

create unique index if not exists content_reports_user_once
    on public.content_reports (reporter_id, reported_user_id)
    where reported_user_id is not null;

comment on table public.posts is
'Public-to-members garden posts. Private garden plans are not stored here.';

comment on table public.content_reports is
'A note that a signed-in member asked the project owner to review a post, comment, or profile.';


-- Replace the block helper now that user_blocks exists.
create or replace function public.profiles_are_blocked(
    left_id uuid,
    right_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1
        from public.user_blocks
        where (
            blocker_id = left_id
            and blocked_id = right_id
        ) or (
            blocker_id = right_id
            and blocked_id = left_id
        )
    );
$$;

revoke all on function public.profiles_are_blocked(uuid, uuid)
    from public, anon;
grant execute on function public.profiles_are_blocked(uuid, uuid)
    to authenticated;


-- Stop a minor profile, or a request that skips RLS, from writing social rows.
create or replace function public.reject_unless_adult_actor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    actor uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
    if not exists (
        select 1
        from public.profiles
        where id = actor
            and date_of_birth is not null
            and date_of_birth <= (current_date - interval '18 years')::date
    ) then
        raise exception 'You must be 18 or older to use the garden community.'
            using errcode = '42501';
    end if;

    return new;
end;
$$;

revoke all on function public.reject_unless_adult_actor()
    from public, anon, authenticated;

drop trigger if exists posts_require_adult on public.posts;
create trigger posts_require_adult
before insert on public.posts
for each row
execute function public.reject_unless_adult_actor('author_id');

drop trigger if exists comments_require_adult on public.post_comments;
create trigger comments_require_adult
before insert on public.post_comments
for each row
execute function public.reject_unless_adult_actor('author_id');

drop trigger if exists likes_require_adult on public.post_likes;
create trigger likes_require_adult
before insert on public.post_likes
for each row
execute function public.reject_unless_adult_actor('user_id');

drop trigger if exists follows_require_adult on public.follows;
create trigger follows_require_adult
before insert on public.follows
for each row
execute function public.reject_unless_adult_actor('follower_id');

drop trigger if exists blocks_require_adult on public.user_blocks;
create trigger blocks_require_adult
before insert on public.user_blocks
for each row
execute function public.reject_unless_adult_actor('blocker_id');

drop trigger if exists reports_require_adult on public.content_reports;
create trigger reports_require_adult
before insert on public.content_reports
for each row
execute function public.reject_unless_adult_actor('reporter_id');


create or replace function public.bump_post_like_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if tg_op = 'INSERT' then
        update public.posts
        set like_count = like_count + 1
        where id = new.post_id;

        return new;
    end if;

    update public.posts
    set like_count = greatest(like_count - 1, 0)
    where id = old.post_id;

    return old;
end;
$$;

create or replace function public.bump_post_comment_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if tg_op = 'INSERT' then
        update public.posts
        set comment_count = comment_count + 1
        where id = new.post_id;

        return new;
    end if;

    update public.posts
    set comment_count = greatest(comment_count - 1, 0)
    where id = old.post_id;

    return old;
end;
$$;

revoke all on function public.bump_post_like_count()
    from public, anon, authenticated;
revoke all on function public.bump_post_comment_count()
    from public, anon, authenticated;

drop trigger if exists post_likes_count on public.post_likes;
create trigger post_likes_count
after insert or delete on public.post_likes
for each row
execute function public.bump_post_like_count();

drop trigger if exists post_comments_count on public.post_comments;
create trigger post_comments_count
after insert or delete on public.post_comments
for each row
execute function public.bump_post_comment_count();

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
before update on public.posts
for each row
execute function public.set_updated_at();


-- =========================================================
-- PUBLIC PROFILE VIEW
-- Signed-in adults can read names, avatars, bios, and zones.
-- Birthdays stay on public.profiles, which is still private.
-- security_invoker is off so this view can hide columns that
-- the caller's own row policy would otherwise expose.
-- =========================================================

drop view if exists public.public_profiles;

create view public.public_profiles
with (security_barrier = true, security_invoker = false)
as
select
    profiles.id,
    profiles.display_name,
    profiles.avatar_path,
    profiles.bio,
    profiles.hardiness_zone,
    profiles.created_at
from public.profiles
where public.current_user_is_adult()
    and not public.profiles_are_blocked(
        (select auth.uid()),
        profiles.id
    );

comment on view public.public_profiles is
'Profile fields that other signed-in adults may see. Birthdays are excluded.';

grant select on public.public_profiles to authenticated;


-- =========================================================
-- ROW LEVEL SECURITY
-- =========================================================

alter table public.posts enable row level security;
alter table public.follows enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_comments enable row level security;
alter table public.user_blocks enable row level security;
alter table public.content_reports enable row level security;

drop policy if exists "posts_select_visible" on public.posts;
create policy "posts_select_visible"
on public.posts
for select
to authenticated
using (
    public.current_user_is_adult()
    and not public.profiles_are_blocked(
        (select auth.uid()),
        author_id
    )
);

drop policy if exists "posts_insert_own" on public.posts;
create policy "posts_insert_own"
on public.posts
for insert
to authenticated
with check (
    author_id = (select auth.uid())
    and public.current_user_is_adult()
    and (
        photo_path is null
        or photo_path like (select auth.uid())::text || '/%'
    )
);

drop policy if exists "posts_delete_own" on public.posts;
create policy "posts_delete_own"
on public.posts
for delete
to authenticated
using (
    author_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "follows_select_adult" on public.follows;
create policy "follows_select_adult"
on public.follows
for select
to authenticated
using (public.current_user_is_adult());

drop policy if exists "follows_insert_own" on public.follows;
create policy "follows_insert_own"
on public.follows
for insert
to authenticated
with check (
    follower_id = (select auth.uid())
    and follower_id <> following_id
    and public.current_user_is_adult()
    and not public.profiles_are_blocked(
        (select auth.uid()),
        following_id
    )
);

drop policy if exists "follows_delete_own" on public.follows;
create policy "follows_delete_own"
on public.follows
for delete
to authenticated
using (
    follower_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "post_likes_select_own" on public.post_likes;
create policy "post_likes_select_own"
on public.post_likes
for select
to authenticated
using (
    user_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "post_likes_insert_own" on public.post_likes;
create policy "post_likes_insert_own"
on public.post_likes
for insert
to authenticated
with check (
    user_id = (select auth.uid())
    and public.current_user_is_adult()
    and exists (
        select 1
        from public.posts
        where posts.id = post_id
    )
);

drop policy if exists "post_likes_delete_own" on public.post_likes;
create policy "post_likes_delete_own"
on public.post_likes
for delete
to authenticated
using (
    user_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "post_comments_select_visible" on public.post_comments;
create policy "post_comments_select_visible"
on public.post_comments
for select
to authenticated
using (
    public.current_user_is_adult()
    and exists (
        select 1
        from public.posts
        where posts.id = post_comments.post_id
    )
    and not public.profiles_are_blocked(
        (select auth.uid()),
        author_id
    )
);

drop policy if exists "post_comments_insert_own" on public.post_comments;
create policy "post_comments_insert_own"
on public.post_comments
for insert
to authenticated
with check (
    author_id = (select auth.uid())
    and public.current_user_is_adult()
    and exists (
        select 1
        from public.posts
        where posts.id = post_id
    )
);

drop policy if exists "post_comments_delete_own" on public.post_comments;
create policy "post_comments_delete_own"
on public.post_comments
for delete
to authenticated
using (
    author_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "user_blocks_select_own" on public.user_blocks;
create policy "user_blocks_select_own"
on public.user_blocks
for select
to authenticated
using (
    blocker_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "user_blocks_insert_own" on public.user_blocks;
create policy "user_blocks_insert_own"
on public.user_blocks
for insert
to authenticated
with check (
    blocker_id = (select auth.uid())
    and blocker_id <> blocked_id
    and public.current_user_is_adult()
);

drop policy if exists "user_blocks_delete_own" on public.user_blocks;
create policy "user_blocks_delete_own"
on public.user_blocks
for delete
to authenticated
using (
    blocker_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "content_reports_select_own" on public.content_reports;
create policy "content_reports_select_own"
on public.content_reports
for select
to authenticated
using (
    reporter_id = (select auth.uid())
    and public.current_user_is_adult()
);

drop policy if exists "content_reports_insert_own" on public.content_reports;
create policy "content_reports_insert_own"
on public.content_reports
for insert
to authenticated
with check (
    reporter_id = (select auth.uid())
    and public.current_user_is_adult()
);

grant select, insert, delete on public.posts to authenticated;
grant select, insert, delete on public.follows to authenticated;
grant select, insert, delete on public.post_likes to authenticated;
grant select, insert, delete on public.post_comments to authenticated;
grant select, insert, delete on public.user_blocks to authenticated;
grant select, insert on public.content_reports to authenticated;


-- =========================================================
-- POST PHOTOS
-- Garden-space photos stay in the private garden-photos bucket.
-- Feed photos and avatars live here so other members can view them.
-- Path format: <auth.uid()>/<file name>
-- =========================================================

insert into storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
values (
    'post-photos',
    'post-photos',
    false,
    5242880,
    array[
        'image/jpeg',
        'image/png',
        'image/webp'
    ]
)
on conflict (id) do update
set
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "post_photos_select_members" on storage.objects;
create policy "post_photos_select_members"
on storage.objects
for select
to authenticated
using (
    bucket_id = 'post-photos'
    and public.current_user_is_adult()
);

drop policy if exists "post_photos_insert_own" on storage.objects;
create policy "post_photos_insert_own"
on storage.objects
for insert
to authenticated
with check (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.current_user_is_adult()
);

drop policy if exists "post_photos_update_own" on storage.objects;
create policy "post_photos_update_own"
on storage.objects
for update
to authenticated
using (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.current_user_is_adult()
)
with check (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.current_user_is_adult()
);

drop policy if exists "post_photos_delete_own" on storage.objects;
create policy "post_photos_delete_own"
on storage.objects
for delete
to authenticated
using (
    bucket_id = 'post-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.current_user_is_adult()
);


-- =========================================================
-- API RATE LIMITS
-- The plant and AI routes call consume_api_quota with the
-- signed-in user's token. Members cannot edit the counts.
-- =========================================================

create table if not exists public.api_rate_limits (
    user_id uuid not null references auth.users (id) on delete cascade,
    route text not null,
    window_start timestamptz not null,
    hit_count integer not null default 0,
    primary key (user_id, route, window_start),
    constraint api_rate_limits_route check (
        route in ('plants', 'garden-assistant', 'garden-vision')
    ),
    constraint api_rate_limits_hits check (hit_count >= 0)
);

alter table public.api_rate_limits enable row level security;
revoke all on public.api_rate_limits from public, anon, authenticated;

create or replace function public.consume_api_quota(
    route_name text,
    max_hits integer,
    window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    bucket_start timestamptz;
    current_hits integer;
begin
    if uid is null or max_hits < 1 or window_seconds < 1 then
        return false;
    end if;

    if route_name not in ('plants', 'garden-assistant', 'garden-vision') then
        return false;
    end if;

    bucket_start := to_timestamp(
        floor(extract(epoch from now()) / window_seconds) * window_seconds
    );

    insert into public.api_rate_limits (
        user_id,
        route,
        window_start,
        hit_count
    )
    values (
        uid,
        route_name,
        bucket_start,
        1
    )
    on conflict (user_id, route, window_start)
    do update
    set hit_count = public.api_rate_limits.hit_count + 1
    returning hit_count into current_hits;

    delete from public.api_rate_limits
    where user_id = uid
        and window_start < now() - interval '2 days';

    return current_hits <= max_hits;
end;
$$;

revoke all on function public.consume_api_quota(text, integer, integer)
    from public, anon;
grant execute on function public.consume_api_quota(text, integer, integer)
    to authenticated;
