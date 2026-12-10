-- Expose the public profile independently of posts and albums.
create or replace function public.website_profile()
returns jsonb
language sql stable security definer
set search_path = ''
as $$
    select content::jsonb from public.editor_files where path = 'content/site.json';
$$;

revoke all on function public.website_profile() from public;
grant execute on function public.website_profile() to anon, authenticated;
