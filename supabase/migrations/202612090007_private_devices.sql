begin;

create table if not exists public.visitor_devices (
    device_id text primary key check (device_id ~ '^[A-Z0-9]{12}$'),
    device_type text not null check (device_type in ('Phone', 'Tablet', 'Computer', 'Unknown')),
    operating_system text not null check (length(operating_system) between 1 and 48),
    browser text not null check (length(browser) between 1 and 48),
    first_seen timestamptz not null default now(),
    last_seen timestamptz not null default now()
);

alter table public.visitor_devices enable row level security;
revoke all on table public.visitor_devices from public, anon, authenticated;
grant select on table public.visitor_devices to authenticated;

drop policy if exists owner_reads_devices on public.visitor_devices;
create policy owner_reads_devices on public.visitor_devices
    for select to authenticated
    using ((select auth.uid()) = 'c3cc1846-e301-43ed-9716-c28d09226cb8'::uuid);

create or replace function public.record_device_visit(
    p_device_id text, p_device_type text, p_operating_system text, p_browser text
) returns void language sql security definer set search_path = ''
as $$
    insert into public.visitor_devices as d (device_id, device_type, operating_system, browser)
    values (p_device_id, p_device_type, p_operating_system, p_browser)
    on conflict (device_id) do update set
        device_type = excluded.device_type,
        operating_system = excluded.operating_system,
        browser = excluded.browser,
        last_seen = greatest(d.last_seen, excluded.last_seen);
$$;

revoke all on function public.record_device_visit(text,text,text,text) from public;
grant execute on function public.record_device_visit(text,text,text,text) to anon, authenticated;
commit;
