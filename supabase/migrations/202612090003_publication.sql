begin;

-- Return the visitor-facing files as one consistent snapshot.
create or replace function public.website_publication()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(path, content), '{}'::jsonb)
  from public.editor_files
  where case
    when path = 'content/site.json' then true
    when path ~ '^content/albums/[a-z0-9]+(-[a-z0-9]+)*\.json$' then
      content::jsonb -> 'draft' = 'false'::jsonb
    when path ~ '^content/blogs/[a-z0-9]+(-[a-z0-9]+)*\.md$' then
      -- Only inspect front matter. Ambiguous or missing flags stay private.
      (select count(*) = 1 and bool_and(btrim(split_part(line, ':', 2)) = 'false' and line !~ ':.*:')
       from regexp_split_to_table(
         substring(replace(content, chr(13), '') from '^---\n(.*?)\n---(\n|$)'), E'\n'
       ) as header(line)
       where btrim(split_part(line, ':', 1)) = 'draft')
    else false
  end;
$$;

revoke all on function public.website_publication() from public;
grant execute on function public.website_publication() to anon, authenticated;

commit;
