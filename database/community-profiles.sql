begin;

create table if not exists public.community_profiles (
    user_id uuid primary key references auth.users(id) on delete cascade,
    display_name text not null check (char_length(trim(display_name)) between 1 and 80),
    bio text not null default '' check (char_length(bio) <= 320),
    avatar text check (char_length(avatar) <= 65000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$')
);

alter table public.community_profiles enable row level security;
revoke all on public.community_profiles from public, anon, authenticated;
grant select on public.community_profiles to anon, authenticated;
grant insert, update on public.community_profiles to authenticated;

drop policy if exists public_profile_read on public.community_profiles;
create policy public_profile_read on public.community_profiles for select using (true);
drop policy if exists own_profile_create on public.community_profiles;
create policy own_profile_create on public.community_profiles for insert to authenticated
    with check (user_id = (select auth.uid()));
drop policy if exists own_profile_edit on public.community_profiles;
create policy own_profile_edit on public.community_profiles for update to authenticated
    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- PostgREST embeds one live author profile in each story response.
create or replace function public.story_author(public.experience_posts)
returns setof public.community_profiles rows 1
language sql stable security invoker set search_path = ''
as $$
    select p.* from public.community_profiles p where p.user_id = $1.author_id
$$;
grant execute on function public.story_author(public.experience_posts) to anon, authenticated;
notify pgrst, 'reload schema';
commit;
