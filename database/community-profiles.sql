begin;

-- Keep the original profile ID, role, foreign keys and own-profile RLS.
alter table public.profiles add column if not exists bio text;
do $migration$
begin
    if not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'profiles' and column_name = 'community_portrait'
    ) then
        alter table public.profiles add column community_portrait text
            check (length(community_portrait) <= 65000 and
                   community_portrait ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$');
        -- Import edits from the earlier optional profile package exactly once.
        if to_regclass('public.community_profiles') is not null then
            update public.profiles p
            set display_name = c.display_name, bio = c.bio, community_portrait = c.avatar
            from public.community_profiles c where p.id = c.user_id;
        end if;
    end if;
end
$migration$;

-- This function edits only the current member's three user-facing fields.
create or replace function public.save_voluntree_profile(
    member_name text, member_bio text, new_portrait text default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
    if auth.uid() is null then raise exception 'Sign in to save your profile.'; end if;
    if member_name is null or length(trim(member_name)) not between 1 and 80
        or length(coalesce(member_bio,'')) > 320 then raise exception 'Invalid profile details.'; end if;
    update public.profiles set display_name = trim(member_name),
        bio = trim(coalesce(member_bio,'')),
        community_portrait = coalesce(new_portrait, community_portrait)
    where id = auth.uid();
    if not found then raise exception 'Account profile is missing.'; end if;
end;
$$;
revoke all on function public.save_voluntree_profile(text,text,text) from public, anon;
grant execute on function public.save_voluntree_profile(text,text,text) to authenticated;

-- Only public byline fields for approved story IDs can leave this query.
create or replace function public.voluntree_story_authors(story_ids uuid[])
returns table(story_id uuid, display_name text, avatar text)
language sql stable security definer set search_path = '' as $$
    select e.id, p.display_name::text, coalesce(p.community_portrait,p.avatar_url::text)
    from public.experience_posts e join public.profiles p on p.id = e.author_id
    where e.status = 'approved' and e.id = any(story_ids[1:200])
$$;
revoke all on function public.voluntree_story_authors(uuid[]) from public;
grant execute on function public.voluntree_story_authors(uuid[]) to authenticated, anon;
notify pgrst,'reload schema';
commit;
