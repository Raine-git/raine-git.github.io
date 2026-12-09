begin;

create schema if not exists lan_private;
revoke all on schema lan_private from public, anon, authenticated;
create table if not exists lan_private.rooms (
    code text primary key,
    host_token uuid not null default gen_random_uuid(),
    guest_token uuid,
    offer text not null,
    answer text,
    expires timestamptz not null default now() + interval '5 minutes'
);
create table if not exists lan_private.join_limit (
    minute timestamptz primary key,
    attempts integer not null
);

alter table lan_private.rooms enable row level security;
alter table lan_private.join_limit enable row level security;

create or replace function public.lan_pair(action text, payload jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
    room lan_private.rooms;
    candidate text;
    minute_start timestamptz := date_trunc('minute', now());
    tries integer;
begin
    if action in ('create','answer') and
       (coalesce(jsonb_typeof(payload->'sdp'),'') <> 'string' or
        octet_length(payload->>'sdp') not between 1 and 65536) then
        return jsonb_build_object('error','Invalid pairing description.');
    end if;
    if action = 'create' then
        perform pg_advisory_xact_lock(76329150);
        delete from lan_private.rooms where expires <= now();
        if (select count(*) from lan_private.rooms) >= 100 then
            return jsonb_build_object('error','Pairing is busy. Use a manual offer.');
        end if;
        loop
            candidate := (100000 + (('x' || left(gen_random_uuid()::text, 7))::bit(28)::integer % 900000))::text;
            insert into lan_private.rooms(code,offer) values(candidate,payload->>'sdp')
              on conflict do nothing returning * into room;
            exit when found;
        end loop;
        return jsonb_build_object('code',room.code,'token',room.host_token);
    end if;

    if action = 'join' then
        delete from lan_private.join_limit where minute < minute_start;
        insert into lan_private.join_limit values(minute_start,1)
          on conflict(minute) do update set attempts = lan_private.join_limit.attempts+1
          returning attempts into tries;
        if tries > 30 then return jsonb_build_object('error','Pairing is busy. Try again in a minute or use a manual offer.'); end if;
        update lan_private.rooms set guest_token = gen_random_uuid()
          where code = payload->>'code' and expires > now() and guest_token is null returning * into room;
        if found then return jsonb_build_object('token',room.guest_token,'sdp',room.offer); end if;
    elsif action = 'answer' then
        update lan_private.rooms set answer = payload->>'sdp'
          where code = payload->>'code' and guest_token::text = payload->>'token' and expires > now() and answer is null;
        if found then return '{}'::jsonb; end if;
    elsif action = 'poll' then
        select * into room from lan_private.rooms
          where code = payload->>'code' and host_token::text = payload->>'token' and expires > now();
        if found then return jsonb_build_object('sdp',room.answer); end if;
    end if;
    return jsonb_build_object('error','Pairing expired or code already used.');
end;
$$;
revoke all on function public.lan_pair(text,jsonb) from public;
grant execute on function public.lan_pair(text,jsonb) to anon,authenticated;
commit;
