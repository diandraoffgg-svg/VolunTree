-- Run once in the Supabase SQL Editor as the project database owner.
begin;

create table if not exists public.voluntree_submission_contacts (
    user_id uuid not null references auth.users(id) on delete cascade,
    request_id uuid not null,
    opportunity_id uuid not null references public.volunteer_opportunities(id) on delete cascade,
    email text not null,
    full_name text not null,
    occupation text not null,
    primary key (user_id, request_id)
);

create table if not exists public.voluntree_contact_messages (
    request_id uuid primary key,
    created_at timestamptz not null default now(),
    sender_name text not null,
    email text not null,
    phone text,
    message text not null
);

alter table public.voluntree_submission_contacts enable row level security;
alter table public.voluntree_contact_messages enable row level security;
revoke all on public.voluntree_contact_messages, public.voluntree_submission_contacts
    from public, anon, authenticated;

-- The volunteer insert runs under the existing opportunity policies.
grant select, insert on public.voluntree_submission_contacts to authenticated;
drop policy if exists owner_reads_contact on public.voluntree_submission_contacts;
create policy owner_reads_contact on public.voluntree_submission_contacts for select to authenticated
    using (user_id = (select auth.uid()));
drop policy if exists owner_adds_contact on public.voluntree_submission_contacts;
create policy owner_adds_contact on public.voluntree_submission_contacts for insert to authenticated
    with check (user_id = (select auth.uid()) and exists (
        select 1 from public.volunteer_opportunities o
        where o.id = opportunity_id and o.submitted_by = (select auth.uid())
    ));

create or replace function public.submit_voluntree_form(
    p_request uuid, p_person jsonb, p_event jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
    actor uuid := auth.uid();
    result uuid;
    event public.volunteer_opportunities;
    person_email text := trim(p_person->>'email');
    person_name text := trim(p_person->>'full_name');
    job text := trim(p_person->>'occupation');
begin
    if actor is null or p_request is null then
        raise exception 'Sign in to submit an opportunity.';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || p_request::text, 0));
    select opportunity_id into result from public.voluntree_submission_contacts
        where user_id = actor and request_id = p_request;
    if found then return result; end if;

    if coalesce(person_email, '') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
       or length(person_email) > 254 or coalesce(length(person_name),0) not between 1 and 120
       or coalesce(length(job),0) not between 1 and 120 then
        raise exception 'Check your email, name and occupation.';
    end if;

    -- Convert values to the project's native column types. Only the fields listed
    -- in INSERT below are writable through this function.
    event := jsonb_populate_record(null::public.volunteer_opportunities, p_event);
    if coalesce(length(trim(event.title)),0) not between 1 and 180
       or coalesce(length(trim(event.description)),0) not between 1 and 5000
       or coalesce(length(trim(event.organization_name)),0) not between 1 and 180
       or coalesce(length(trim(event.location)),0) not between 1 and 180
       or event.category_id is null or coalesce(event.registration_url,'') !~* '^https?://[^[:space:]/]+'
       or coalesce(event.scope::text,'') not in ('lokal','global')
       or coalesce(event.funding_type::text,'') not in ('free','fully_funded','partially_funded')
       or coalesce(event.participation_mode::text,'') not in ('offline','online','hybrid')
       or coalesce(event.minimum_age,-1) not in (13,16,17,18) then
        raise exception 'Check the required opportunity and registration details.';
    end if;
    if event.participation_mode <> 'online' and coalesce(event.country_code,'') !~ '^[A-Z]{2}$' then
        raise exception 'Enter a two-letter country code.';
    end if;
    if event.funding_type = 'partially_funded' and
       (coalesce(event.cost_amount,0) <= 0 or coalesce(event.currency_code,'') !~ '^[A-Z]{3}$') then
        raise exception 'Enter the participation cost and currency.';
    end if;

    insert into public.volunteer_opportunities
        (title, organization_name, description, location, scope, funding_type, minimum_age,
         category_id, participation_mode, country_code, registration_url, start_date,
         cost_amount, currency_code, submitted_by, source_type, status)
    values
        (trim(event.title), trim(event.organization_name), trim(event.description), trim(event.location),
         event.scope, event.funding_type, event.minimum_age, event.category_id, event.participation_mode,
         event.country_code, event.registration_url, event.start_date,
         case when event.funding_type = 'partially_funded' then event.cost_amount else 0 end,
         event.currency_code, actor, 'user_submission', 'pending')
    returning id into result;

    insert into public.voluntree_submission_contacts
        (user_id, request_id, opportunity_id, email, full_name, occupation)
    values (actor, p_request, result, person_email, person_name, job);
    return result;
end;
$$;

-- A narrow write-only RPC accepts messages without exposing the inbox.
create or replace function public.send_voluntree_message(
    p_request uuid, p_name text, p_email text, p_phone text, p_message text
) returns void language plpgsql security definer set search_path = ''
as $$
begin
    if p_request is null or coalesce(length(trim(p_name)),0) not between 1 and 120
       or coalesce(trim(p_email),'') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
       or length(trim(p_email)) > 254 or length(trim(p_phone)) > 40
       or coalesce(length(trim(p_message)),0) not between 1 and 5000 then
        raise exception 'Check your name, email and message.';
    end if;
    insert into public.voluntree_contact_messages (request_id, sender_name, email, phone, message)
    values (p_request, trim(p_name), trim(p_email), nullif(trim(p_phone),''), trim(p_message))
    on conflict (request_id) do nothing;
end;
$$;

revoke all on function public.submit_voluntree_form(uuid,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.submit_voluntree_form(uuid,jsonb,jsonb) to authenticated;
revoke all on function public.send_voluntree_message(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.send_voluntree_message(uuid,text,text,text,text) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
