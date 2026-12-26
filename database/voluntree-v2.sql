-- Run once in Supabase SQL Editor as the project database owner before deployment.
-- Existing VolunTree get_my_team(), is_admin(), profiles and avatars are prerequisites.
begin;
do $$ begin
 if to_regprocedure('public.get_my_team()') is null or to_regprocedure('public.is_admin()') is null then
    raise exception 'Install the existing team and Habitat functions first';
 end if;
end $$;
-- Fail before writing if the existing opportunity schema belongs to a different release.
do $$ declare missing text;
begin
 select string_agg(field,', ') into missing from unnest(array['title','organization_name','description',
 'location','scope','funding_type','minimum_age','category_id','participation_mode','country_code',
 'registration_url','start_date','cost_amount','currency_code','submitted_by','source_type','status','archived_at']) field
 where not exists(select from information_schema.columns where table_schema='public' and table_name='volunteer_opportunities' and column_name=field);
 if missing is not null then raise exception 'Missing volunteer_opportunities columns: %',missing; end if;
end $$;
create schema if not exists vt_connect;
revoke all on schema vt_connect from public, anon, authenticated;
create table if not exists vt_connect.setup (
 member uuid primary key references auth.users(id) on delete cascade,
 birthday date not null, completed timestamptz not null default now()
);
create table if not exists vt_connect.messages (
 seq bigint generated always as identity primary key,
 team text not null, author uuid not null references auth.users(id) on delete cascade,
 phrase smallint not null check (phrase between 1 and 20),
 sent timestamptz not null default clock_timestamp()
);
create index if not exists vt_chat_team on vt_connect.messages(team,seq desc);
create index if not exists vt_chat_author on vt_connect.messages(author,sent desc);
alter table vt_connect.setup enable row level security;
alter table vt_connect.messages enable row level security;
revoke all on all tables in schema vt_connect from public, anon, authenticated;
create or replace function public.vt_setup(p_date date default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); dob date;
begin
 if uid is null then raise exception 'Sign in first'; end if;
 if p_date is not null then
   if not isfinite(p_date) or p_date > current_date or p_date < date '1900-01-01' then
     raise exception 'Invalid birth date';
   end if;
   if not exists(select from public.profiles where id=uid and length(trim(display_name)) between 2 and 80)
     then raise exception 'Save a display name first'; end if;
   insert into vt_connect.setup(member,birthday) values(uid,p_date)
   on conflict(member) do update set birthday=excluded.birthday;
 end if;
 select birthday into dob from vt_connect.setup where member=uid;
 return jsonb_build_object('birthday',dob,'minor',dob is null or dob + interval '18 years' > current_date);
end $$;

create or replace function public.vt_connect_health()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.is_admin() is not true then raise exception 'Admin only'; end if;
 return jsonb_build_object('profiles',(select count(*) from vt_connect.setup),
    'messages',(select count(*) from vt_connect.messages));
end $$;
revoke all on function public.vt_setup(date), public.vt_connect_health() from public,anon;
grant execute on function public.vt_setup(date), public.vt_connect_health() to authenticated;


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

create or replace function public.submit_voluntree_form(
    p_request uuid, p_person jsonb, p_event jsonb
) returns uuid
language plpgsql security definer set search_path = ''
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
    if not exists(select from public.profiles where id=actor) then raise exception 'Profile required'; end if;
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
    if not found and not exists(select from public.voluntree_contact_messages where request_id=p_request and sender_name=trim(p_name) and email=trim(p_email) and message=trim(p_message)) then
        raise exception 'Please reload before sending another message.';
    end if;
end;
$$;

revoke all on function public.submit_voluntree_form(uuid,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.submit_voluntree_form(uuid,jsonb,jsonb) to authenticated;
revoke all on function public.send_voluntree_message(uuid,text,text,text,text) from public, anon, authenticated;
grant execute on function public.send_voluntree_message(uuid,text,text,text,text) to anon, authenticated;
-- Habitat review queues. Public responses never contain private contact details.
create table if not exists vt_connect.needs (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid references auth.users on delete cascade not null,
 ticket uuid not null, unique(owner_id,ticket),
 title text not null check(length(title) between 3 and 120),
 details text not null check(length(details) between 10 and 1500),
 state text not null default 'pending' check(state in ('pending','approved','rejected')),
 created_at timestamptz not null default now()
);
alter table public.voluntree_contact_messages add column if not exists handled_at timestamptz;
alter table vt_connect.setup add column if not exists accepted_chat_at timestamptz;
alter table vt_connect.messages alter column phrase drop not null;
alter table vt_connect.messages add column if not exists body text;
alter table vt_connect.messages add column if not exists hidden boolean not null default false;
create table if not exists vt_connect.flags (
 id uuid primary key default gen_random_uuid(), msg bigint not null,
 reporter uuid references auth.users on delete set null, unique(msg,reporter),
 evidence text not null, author uuid references auth.users on delete set null,
 created_at timestamptz not null default now(), handled_at timestamptz
);
create table if not exists vt_connect.blocks (
 member uuid references auth.users on delete cascade,
 blocked uuid references auth.users on delete cascade,
 primary key(member,blocked)
);
alter table vt_connect.needs enable row level security;
alter table vt_connect.flags enable row level security;
alter table vt_connect.blocks enable row level security;
revoke all on all tables in schema vt_connect from public,anon,authenticated;
create index if not exists vt_needs_feed on vt_connect.needs(state,created_at desc);
create or replace function public.vt_need(ticket_id uuid, heading text, description text)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); result uuid;
begin
 if actor is null or ticket_id is null then raise exception 'Sign in first'; end if;
 perform pg_advisory_xact_lock(hashtextextended(actor::text,12));
 select id into result from vt_connect.needs where owner_id=actor and ticket=ticket_id;
 if found then return result; end if;
 if exists(select from vt_connect.needs where owner_id=actor and created_at>now()-interval '15 seconds')
 then raise exception 'Please wait before posting again.'; end if;
 insert into vt_connect.needs(owner_id,ticket,title,details)
 values(actor,ticket_id,trim(heading),trim(description)) returning id into result;
 return result;
end $$;
create or replace function public.vt_needs(q text default '', skip_rows integer default 0)
returns table(title text,details text,created_at timestamptz)
language sql stable security definer set search_path='' as $$
 select n.title,n.details,n.created_at from vt_connect.needs n
 where n.state='approved' and strpos(lower(n.title||' '||n.details),lower(left(coalesce(q,''),150)))>0
 order by n.created_at desc,n.id limit 6 offset greatest(skip_rows,0)
$$;

-- Old clients keep their phrase-only RPC. Never return typed messages via the old endpoint.
create or replace function public.vt_team_chat(p_team text, action text default 'read',
 message_text text default null, phrase_id integer default null, message_id bigint default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); tdata jsonb; active text; accepted timestamptz;
 target vt_connect.messages; clean text:=nullif(trim(message_text),''); rows_json jsonb;
begin
 if actor is null or action is null or action not in ('check','accept','read','send','report','block','unblock') then
  raise exception 'Unauthorized action'; end if;
 select to_jsonb(t) into tdata from public.get_my_team() t limit 1;
 active:=coalesce(tdata->>'id',tdata->>'team_id');
 if nullif(active,'') is null or active is distinct from p_team then raise exception 'Team membership required'; end if;
 select accepted_chat_at into accepted from vt_connect.setup where member=actor;
 if not found then raise exception 'Complete your Passport first'; end if;
 if action='check' then return jsonb_build_object('accepted',accepted is not null); end if;
 if action='accept' then
  update vt_connect.setup set accepted_chat_at=coalesce(accepted_chat_at,now()) where member=actor;
 elsif accepted is null then raise exception 'Read the team guidelines first'; end if;
 if action='send' then
  if (clean is null)=(phrase_id is null) or length(clean)>500 or phrase_id not between 1 and 20
   or (clean is not null and clean !~ '[^[:space:]]') then raise exception 'Invalid message'; end if;
  if clean ~* '(https?://|www[.]|[[:alnum:]_.+-]+@[[:alnum:].-]+[.][a-z]+|([0-9][ .()-]*){8})'
    then raise exception 'Keep contact details and links out of chat'; end if;
  perform 1 from vt_connect.setup where member=actor for update;
  if exists(select from vt_connect.messages where author=actor and sent>clock_timestamp()-interval '3 seconds')
   then raise exception 'Wait a moment'; end if;
  insert into vt_connect.messages(team,author,phrase,body) values(active,actor,phrase_id,clean);
  delete from vt_connect.messages where team=active and seq <= (
    select seq from vt_connect.messages where team=active order by seq desc offset 100 limit 1);
 elsif action in ('report','block') then
  select * into target from vt_connect.messages where team=active and seq=message_id and not hidden and author<>actor;
  if not found then raise exception 'Message unavailable'; end if;
  if action='report' then
   insert into vt_connect.flags(msg,reporter,evidence,author)
   values(target.seq,actor,coalesce(target.body,'Quick phrase #'||target.phrase::text),target.author) on conflict do nothing;
  else
   insert into vt_connect.blocks values(actor,target.author) on conflict do nothing;
  end if;
 elsif action='unblock' then
  delete from vt_connect.blocks where member=actor and blocked in
   (select author from vt_connect.messages where team=active and seq=message_id);
 end if;
 select coalesce(jsonb_agg(row_data order by row_data.seq),'[]'::jsonb) into rows_json from (
  select m.seq,m.sent,m.author=actor as mine,p.display_name as sender,
   b.blocked is not null as blocked,
   case when b.blocked is null then m.body end as body,
   case when b.blocked is null then m.phrase end as phrase
  from vt_connect.messages m left join public.profiles p on p.id=m.author
  left join vt_connect.blocks b on b.member=actor and b.blocked=m.author
  where m.team=active and not m.hidden
  and not exists(select from vt_connect.blocks x where x.member=m.author and x.blocked=actor)
  order by m.seq desc limit 40
 ) row_data;
 return jsonb_build_object('accepted',true,'messages',rows_json);
end $$;

create or replace function public.vt_inbox(kind text, decision text default 'list', item_id uuid default null, skip_rows integer default 0)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; flagged bigint;
begin
 if auth.uid() is null or public.is_admin() is not true then raise exception 'Admin only'; end if;
 if decision<>'list' then
  if kind='needs' and decision in ('approved','rejected') then
    update vt_connect.needs set state=decision where id=item_id and state='pending';
  elsif kind='feedback' and decision='done' then
    update public.voluntree_contact_messages set handled_at=now() where request_id=item_id and handled_at is null;
  elsif kind='reports' and decision in ('done','hide') then
    update vt_connect.flags set handled_at=now() where id=item_id and handled_at is null returning msg into flagged;
    if decision='hide' and flagged is not null then
      update vt_connect.messages set hidden=true where seq=flagged;
      update vt_connect.flags set handled_at=now() where msg=flagged;
    end if;
  else raise exception 'Unknown decision'; end if;
 end if;
 select coalesce(jsonb_agg(r),'[]'::jsonb) into result from (
  select * from (
   select id,title,details,created_at from vt_connect.needs where kind='needs' and state='pending'
   union all select request_id,concat_ws(' / ',sender_name,email,phone),message,created_at
    from public.voluntree_contact_messages where kind='feedback' and handled_at is null
   union all select f.id,'Reported message / '||coalesce(p.display_name,'Former member'),f.evidence,f.created_at
    from vt_connect.flags f left join public.profiles p on p.id=f.author where kind='reports' and f.handled_at is null
  ) items order by created_at,id limit 20 offset greatest(skip_rows,0)
 ) r;
 return result;
end $$;
revoke all on function public.vt_need(uuid,text,text),public.vt_needs(text,integer),
 public.vt_team_chat(text,text,text,integer,bigint),public.vt_inbox(text,text,uuid,integer) from public, anon;
grant execute on function public.vt_need(uuid,text,text),public.vt_needs(text,integer),
 public.vt_team_chat(text,text,text,integer,bigint),public.vt_inbox(text,text,uuid,integer) to authenticated;
grant execute on function public.vt_needs(text,integer) to anon;

-- Legacy clients may access phrases only after the team guidelines have been acknowledged.
create or replace function public.vt_quickchat(p_team text,p_phrase integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare response jsonb;
begin
 response:=public.vt_team_chat(p_team,case when p_phrase is null then 'read' else 'send' end,null,p_phrase);
 return (select coalesce(jsonb_agg(item-'body'),'[]'::jsonb) from jsonb_array_elements(response->'messages') item where item->>'phrase' is not null);
end $$;
revoke all on function public.vt_quickchat(text,integer) from public,anon;
grant execute on function public.vt_quickchat(text,integer) to authenticated;
-- Same Supabase project. Keep any existing cover bucket and its files.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('voluntree-opportunity-covers','voluntree-opportunity-covers',false,5242880,array['image/webp'])
on conflict(id) do nothing;
drop policy if exists vt_v2_pending_cover on storage.objects;
create policy vt_v2_pending_cover on storage.objects for insert to authenticated
with check (bucket_id='voluntree-opportunity-covers' and exists (
 select from public.volunteer_opportunities o where storage.objects.name='covers/'||o.id::text||'.webp'
 and o.submitted_by=(select auth.uid()) and o.status='pending'));
drop policy if exists vt_v2_listed_cover on storage.objects;
create policy vt_v2_listed_cover on storage.objects for select to anon,authenticated
using (bucket_id='voluntree-opportunity-covers' and exists(
 select from public.volunteer_opportunities o where storage.objects.name='covers/'||o.id::text||'.webp'
 and o.status='approved' and o.archived_at is null));
drop policy if exists vt_v2_private_cover on storage.objects;
create policy vt_v2_private_cover on storage.objects for select to authenticated
using (bucket_id='voluntree-opportunity-covers' and ((select public.is_admin()) or exists(
 select from public.volunteer_opportunities o where storage.objects.name='covers/'||o.id::text||'.webp'
 and o.submitted_by=(select auth.uid()))));

notify pgrst,'reload schema';
commit;
