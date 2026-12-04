-- Run against a local/throwaway Supabase database after the migrations.
-- All fixture writes are rolled back. Run as the migration owner.
begin;

insert into auth.users (id, email, raw_user_meta_data)
values ('e49008a2-bcdb-4ed4-9559-12d1a1e5a4ce',
        'rename-limit-fixture@example.invalid',
        '{"display_name":"Initial","date_of_birth":"1985-01-01"}');

set local request.jwt.claim.sub = 'e49008a2-bcdb-4ed4-9559-12d1a1e5a4ce';
set local role authenticated;

do $$
declare quota record;
begin
    select * into quota from public.get_display_name_change_status();
    assert quota.remaining = 2 and quota.next_eligible_at is null, 'Signup uses no change';

    update public.profiles set display_name = E'\tInitial\n'
        where id = auth.uid();
    assert (select display_name from public.profiles where id = auth.uid()) = 'Initial', 'Outer whitespace is trimmed';
    assert (select remaining from public.get_display_name_change_status()) = 2, 'Trim-equivalent name uses no change';

    update public.profiles set display_name = 'First' where id = auth.uid();
    assert (select remaining from public.get_display_name_change_status()) = 1, 'First rename uses one change';

    update public.profiles set display_name = 'Second' where id = auth.uid();
    select * into quota from public.get_display_name_change_status();
    assert quota.remaining = 0 and quota.next_eligible_at > statement_timestamp(), 'Second rename exhausts quota and shows next eligibility';

    begin
        update public.profiles set display_name = 'Third' where id = auth.uid();
        raise exception 'Third rename was allowed';
    exception when sqlstate 'PT429' then
        null;
    end;

    update public.profiles set bio = 'Bio still editable' where id = auth.uid();
    assert (select bio from public.profiles where id = auth.uid()) = 'Bio still editable', 'Quota does not affect unrelated fields';

    begin
        perform id from public.profile_display_name_changes;
        raise exception 'Authenticated role can read private rename history';
    exception when insufficient_privilege then
        null;
    end;

    begin
        delete from public.profiles where id = auth.uid();
        raise exception 'Authenticated role can bypass quota by deleting profile';
    exception when insufficient_privilege then
        null;
    end;
end;
$$;

reset role;
update public.profile_display_name_changes
   set changed_at = statement_timestamp() - interval '12 months'
 where id = (
     select min(id) from public.profile_display_name_changes where user_id = auth.uid()
 );

set local role authenticated;
do $$
begin
    assert (select remaining from public.get_display_name_change_status()) = 1, 'Oldest rename rolls off at 12 months';
    update public.profiles set display_name = 'Renewed' where id = auth.uid();
    assert (select remaining from public.get_display_name_change_status()) = 0, 'A newly available change can be used';
end;
$$;

rollback;
