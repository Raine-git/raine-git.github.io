begin;

-- The Pages build only receives the profile and published albums.
create or replace function public.website_pages_snapshot()
returns jsonb language sql stable security definer set search_path = ''
as $$
    select coalesce(jsonb_object_agg(path, content), '{}'::jsonb)
    from public.editor_files
    where case
        when path = 'content/site.json' then true
        when path ~ '^content/albums/[a-z0-9]+(-[a-z0-9]+)*\.json$'
            then content::jsonb -> 'draft' = 'false'::jsonb
        else false
    end;
$$;

-- Existing publication clients also receive only static-page content.
create or replace function public.website_publication()
returns jsonb language sql stable security invoker set search_path = ''
as $$ select public.website_pages_snapshot(); $$;

-- Only the front matter written by the editor can mark a post public.
create or replace function public.website_articles()
returns jsonb language sql stable security definer set search_path = ''
as $$
    with posts as (
        select path, content, replace(content, E'\r\n', E'\n') as normalized
        from public.editor_files
        where path ~ '^content/blogs/[a-z0-9]+(-[a-z0-9]+)*\.md$'
    )
    select coalesce(jsonb_object_agg(path, content), '{}'::jsonb)
    from posts
    where left(normalized, 4) = E'---\n'
      and strpos(substr(normalized, 5) || E'\n', E'\n---\n') > 0
      and (select count(*) = 1 and bool_and(btrim(line) ~ '^draft:[[:blank:]]*false$')
           from regexp_split_to_table(split_part(substr(normalized, 5) || E'\n', E'\n---\n', 1), E'\n') as header(line)
           where line ~ '^[[:space:]]*draft[[:space:]]*:');
$$;

revoke all on function public.website_pages_snapshot(), public.website_articles() from public;
grant execute on function public.website_pages_snapshot(), public.website_articles() to anon, authenticated;
commit;
