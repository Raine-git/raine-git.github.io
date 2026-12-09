begin;

create or replace function public.website_profile()
returns jsonb language sql stable security definer set search_path = ''
as $$
    select content::jsonb from public.editor_files where path = 'content/site.json';
$$;

-- A null slug requests the catalog. Only a single-album request includes photos.
create or replace function public.website_albums(requested_slug text default null)
returns jsonb language sql stable security definer set search_path = ''
as $$
    with albums as materialized (
        select substring(path from '^content/albums/([a-z0-9-]+)\.json$') as slug,
               content::jsonb as album
        from public.editor_files
        where path ~ '^content/albums/[a-z0-9]+(-[a-z0-9]+)*\.json$'
          and (requested_slug is null or path = 'content/albums/' || requested_slug || '.json')
    )
    select coalesce(jsonb_agg(
        case when requested_slug is not null then album || jsonb_build_object('slug', slug)
        else jsonb_build_object('slug',slug,'title',album->>'title','description',album->>'description',
            'date',album->>'date','cover',coalesce(nullif(album->>'cover',''),album#>>'{photos,0,src}'),
            'count',jsonb_array_length(coalesce(album->'photos','[]'::jsonb)),
            'captions',(select string_agg(photo->>'caption',' ') from jsonb_array_elements(album->'photos') photo))
        end order by album->>'date' desc nulls last, slug), '[]'::jsonb)
    from albums where album->'draft' = 'false'::jsonb;
$$;

revoke all on function public.website_profile(), public.website_albums(text) from public;
grant execute on function public.website_profile(), public.website_albums(text) to anon, authenticated;
commit;
