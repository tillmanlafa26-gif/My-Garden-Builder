-- Run as the migration owner against a local/throwaway Supabase database.
-- All fixture writes are rolled back.
begin;

insert into auth.users (id, email, raw_user_meta_data) values
    ('61a81acf-fa3d-407a-bd32-b52ae9ec4201', 'suggestion-a@example.invalid',
     '{"display_name":"Fixture A","date_of_birth":"1985-01-01"}'),
    ('61a81acf-fa3d-407a-bd32-b52ae9ec4202', 'suggestion-b@example.invalid',
     '{"display_name":"Fixture B","date_of_birth":"1985-01-01"}');

set local role anon;
do $$
begin
    begin
        perform public.submit_garden_suggestion('idea', 'An anonymous message.',
            'b415361b-5011-4fc3-83da-0219b80b1630');
        raise exception 'Anonymous role can submit';
    exception when insufficient_privilege then null;
    end;
end;
$$;

reset role;
set local request.jwt.claim.sub = '61a81acf-fa3d-407a-bd32-b52ae9ec4201';
set local role authenticated;
do $$
declare request_one uuid := 'b415361b-5011-4fc3-83da-0219b80b1631';
begin
    begin
        perform id from public.garden_suggestions;
        raise exception 'Authenticated role can read private suggestions';
    exception when insufficient_privilege then null;
    end;

    assert public.submit_garden_suggestion('idea', 'First private idea.', request_one);
    assert public.submit_garden_suggestion('problem', 'Second private idea.',
        'b415361b-5011-4fc3-83da-0219b80b1632');
    assert public.submit_garden_suggestion('other', 'Third private idea.',
        'b415361b-5011-4fc3-83da-0219b80b1633');
    assert public.submit_garden_suggestion('idea', 'First private idea.', request_one),
        'The same request must remain retryable at the daily limit';
    begin
        perform public.submit_garden_suggestion('idea', 'Fourth private idea.',
            'b415361b-5011-4fc3-83da-0219b80b1634');
        raise exception 'The daily quota was not enforced';
    exception when raise_exception then
        if sqlerrm <> 'Daily suggestion limit reached.' then raise; end if;
    end;
end;
$$;

reset role;
set local request.jwt.claim.sub = '61a81acf-fa3d-407a-bd32-b52ae9ec4202';
set local role authenticated;
do $$
begin
    assert public.submit_garden_suggestion('idea', 'Independent account idea.',
        'b415361b-5011-4fc3-83da-0219b80b1635');
end;
$$;
reset role;
do $$
begin
    assert (select count(*) from public.garden_suggestions
            where submitted_by in ('61a81acf-fa3d-407a-bd32-b52ae9ec4201', '61a81acf-fa3d-407a-bd32-b52ae9ec4202')) = 4,
        'Owner can read one row per distinct successful suggestion';
end;
$$;

rollback;
