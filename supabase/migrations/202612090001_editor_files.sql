begin;

create table if not exists public.editor_files (
  path text primary key,
  content text not null
);

alter table public.editor_files enable row level security;
revoke all on public.editor_files from public, anon, authenticated;
grant select, insert, update, delete on public.editor_files to authenticated;

drop policy if exists site_owner_edits on public.editor_files;
create policy site_owner_edits on public.editor_files
  for all to authenticated
  using ((select auth.uid()) = 'c3cc1846-e301-43ed-9716-c28d09226cb8'::uuid)
  with check ((select auth.uid()) = 'c3cc1846-e301-43ed-9716-c28d09226cb8'::uuid);

commit;
