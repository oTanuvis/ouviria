drop policy if exists "Admins read catalog files" on storage.objects;
drop policy if exists "Users read own avatar files" on storage.objects;
create policy "Anyone reads covers samples avatars" on storage.objects for select to anon, authenticated
  using (bucket_id in ('covers', 'samples', 'avatars'));
