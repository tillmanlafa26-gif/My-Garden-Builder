-- Member suggestions go to the project owner, never the community feed.
create table public.garden_suggestions (
    id bigint generated always as identity primary key,
    submitted_by uuid references auth.users(id) on delete set null,
    request_id uuid not null,
    category text not null check (category in ('idea', 'problem', 'other')),
    message text not null check (char_length(message) between 10 and 2000),
    created_at timestamptz not null default now(),
    unique (submitted_by, request_id)
);

comment on table public.garden_suggestions is
    'Private suggestions for project administrators. Clients may submit only via submit_garden_suggestion; no client reads.';

create index garden_suggestions_actor_recent
    on public.garden_suggestions (submitted_by, created_at desc);

alter table public.garden_suggestions enable row level security;
revoke all on table public.garden_suggestions from public, anon, authenticated;
revoke all on sequence public.garden_suggestions_id_seq from public, anon, authenticated;
grant select, delete on table public.garden_suggestions to service_role;

create function public.submit_garden_suggestion(
    p_category text,
    p_message text,
    p_request_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    body text;
    existing_category text;
    existing_message text;
begin
    if actor is null or not public.current_user_is_adult() then
        raise exception 'An eligible signed-in account is required.' using errcode = '42501';
    end if;

    -- Bound input before running the whitespace normalization.
    if p_category is null or p_category not in ('idea', 'problem', 'other')
        or p_message is null or pg_catalog.octet_length(p_message) > 12000
        or p_request_id is null then
        raise exception 'Invalid suggestion.' using errcode = '22023';
    end if;

    body := pg_catalog.regexp_replace(p_message, '^[[:space:]]+|[[:space:]]+$', '', 'g');
    if pg_catalog.char_length(body) not between 10 and 2000 then
        raise exception 'Suggestions must be 10 to 2,000 characters.' using errcode = '22023';
    end if;

    -- Serialize submissions for each account so concurrent requests cannot
    -- bypass quotas or create duplicate rows when a client retries.
    perform pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtextextended('garden-suggestion:' || actor::text, 0)
    );
    select s.category, s.message
        into existing_category, existing_message
        from public.garden_suggestions s
        where s.submitted_by = actor and s.request_id = p_request_id;
    if found then
        if existing_category = p_category and existing_message = body then
            return true;
        end if;
        raise exception 'Use a new request ID for changed content.' using errcode = '22023';
    end if;

    if (select count(*) from public.garden_suggestions s
        where s.submitted_by = actor and s.created_at >= now() - interval '24 hours') >= 3 then
        raise exception 'Daily suggestion limit reached.' using errcode = 'P0001';
    end if;

    insert into public.garden_suggestions (submitted_by, request_id, category, message)
        values (actor, p_request_id, p_category, body);

    return true;
end;
$$;

revoke all on function public.submit_garden_suggestion(text, text, uuid) from public, anon, authenticated;
grant execute on function public.submit_garden_suggestion(text, text, uuid) to authenticated;
