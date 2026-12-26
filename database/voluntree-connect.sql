-- Run once in Supabase SQL Editor as the project database owner before deployment.
-- Existing VolunTree get_my_team(), is_admin(), profiles and avatars are prerequisites.
begin;
do $$ begin
 if to_regprocedure('public.get_my_team()') is null or to_regprocedure('public.is_admin()') is null then
    raise exception 'Install the existing team and Habitat functions first';
 end if;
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

-- The server derives membership on every read and write. A stale tab cannot post into another team.
create or replace function public.vt_quickchat(p_team text,p_phrase integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); membership jsonb; active_team text;
begin
 if uid is null or not exists(select from vt_connect.setup where member=uid) then
    raise exception 'Complete setup first'; end if;
 select to_jsonb(t) into membership from public.get_my_team() t limit 1;
 active_team := coalesce(membership->>'id',membership->>'team_id');
 if nullif(active_team,'') is null or active_team is distinct from p_team then
    raise exception 'Team membership required'; end if;
 if p_phrase is not null then
    perform 1 from vt_connect.setup where member=uid for update;
    if exists(select from vt_connect.messages where author=uid and sent>clock_timestamp()-interval '3 seconds')
      then raise exception 'Wait a moment'; end if;
    insert into vt_connect.messages(team,author,phrase) values(active_team,uid,p_phrase);
    delete from vt_connect.messages where team=active_team and seq <= (
       select seq from vt_connect.messages where team=active_team order by seq desc offset 100 limit 1
    );
 end if;
 return (select coalesce(jsonb_agg(item order by item.seq),'[]'::jsonb) from (
    select m.seq,m.sent,m.phrase,p.display_name as sender,m.author=uid as mine
    from vt_connect.messages m left join public.profiles p on p.id=m.author
    where m.team=active_team order by m.seq desc limit 40
 ) item);
end $$;

create or replace function public.vt_connect_health()
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or public.is_admin() is not true then raise exception 'Admin only'; end if;
 return jsonb_build_object('profiles',(select count(*) from vt_connect.setup),
    'messages',(select count(*) from vt_connect.messages));
end $$;
revoke all on function public.vt_setup(date), public.vt_quickchat(text,integer), public.vt_connect_health() from public,anon;
grant execute on function public.vt_setup(date), public.vt_quickchat(text,integer), public.vt_connect_health() to authenticated;
notify pgrst,'reload schema';
commit;
