-- Run in the same Supabase project as experience_posts.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('experience-photos', 'experience-photos', false, 5242880,
        array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists experience_photo_upload on storage.objects;
create policy experience_photo_upload on storage.objects for insert to authenticated
with check (bucket_id = 'experience-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists experience_photo_read on storage.objects;
create policy experience_photo_read on storage.objects for select to anon, authenticated
using (bucket_id = 'experience-photos' and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
        select 1 from public.experience_posts p
        where p.status = 'approved'
          and split_part(p.image_url, '/storage/v1/object/public/experience-photos/', 2) = storage.objects.name
    )
));

-- Moderators can inspect the private image before approving the post.
drop policy if exists experience_photo_review on storage.objects;
create policy experience_photo_review on storage.objects for select to authenticated
using (bucket_id = 'experience-photos' and (select public.is_admin()));
commit;
