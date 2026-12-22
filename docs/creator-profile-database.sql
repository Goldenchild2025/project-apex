alter table public.profiles add column if not exists avatar_url text, add column if not exists banner_url text;
grant select (avatar_url,banner_url) on public.profiles to anon, authenticated;
grant insert (avatar_url,banner_url), update (avatar_url,banner_url) on public.profiles to authenticated;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types) values ('creator-images','creator-images',true,5242880,array['image/jpeg','image/png','image/webp']) on conflict (id) do nothing;
create policy "creator_images_owner_insert" on storage.objects for insert to authenticated with check (bucket_id='creator-images' and (storage.foldername(name))[1]=(select auth.uid())::text and (select auth.uid()) is not null and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
