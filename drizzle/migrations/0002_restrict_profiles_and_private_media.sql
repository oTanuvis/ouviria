drop policy "Profiles are readable" on public.profiles;
revoke select on public.profiles from anon;
create policy "Users read own profile or admins" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

drop policy "Anyone reads covers samples avatars" on storage.objects;
create policy "Owners or admins read catalog media" on storage.objects
for select to authenticated
using (
  bucket_id in ('covers', 'samples')
  and (owner_id = (select auth.uid())::text or (select public.has_role((select auth.uid()), 'admin')))
);
create policy "Owners read their avatar files" on storage.objects
for select to authenticated
using (
  bucket_id = 'avatars'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
);