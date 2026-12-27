-- The time capsule: one letter to yourself, chained up in your mailbox until December 31 of its year.
-- It lives apart from the letters, so nothing about this New Year changes: capsules are never in the pile, the count, the show or the 300.
-- Only adds things, and teaches read_letter() to open a capsule too. Run it before the new site goes up; the old one doesn't notice.
create table public.capsules (
  id uuid primary key default gen_random_uuid(),
  mailbox_id uuid not null unique references public.mailboxes (id) on delete cascade, -- one for each mailbox, and a mailbox is one year
  client_key uuid not null,                                                           -- made on the writer's phone, so a retry never seals twice
  cover jsonb not null, body jsonb not null,
  sealed_at timestamptz not null default now(), opens_at timestamptz not null, opened_at timestamptz,
  constraint a_scroll check (coalesce(jsonb_typeof(body) = 'object' and octet_length(body::text) <= 40000 and char_length(coalesce(body ->> 'message', '')) <= 1500
    and jsonb_typeof(coalesce(body -> 'slides', '[]')) = 'array' and jsonb_array_length(coalesce(body -> 'slides', '[]')) <= 4, false)),
  -- The same fields as an envelope, and nothing else, because the outside may be seen before the day.
  constraint only_an_outside check (coalesce(octet_length(cover::text) <= 2000 and cover - array['from', 'hand', 'ink', 'shell', 'style'] = '{}'::jsonb and char_length(btrim(cover ->> 'from')) between 1 and 36
    and jsonb_typeof(cover -> 'style') = 'object' and (cover -> 'style') - array['color', 'pattern', 'stamp', 'stampColor'] = '{}'::jsonb and cover -> 'style' ->> 'color' ~ '^#[0-9A-Fa-f]{6}$', false))
);
-- Its photos and voice note. Not in `media`: whatever has no letter there is thrown away by the daily job after three hours.
create table public.capsule_files (
  id uuid primary key, capsule_id uuid not null references public.capsules (id) on delete cascade,
  kind text not null check (kind in ('photo', 'voice')), store text not null check (store in ('supabase', 'r2')), path text not null unique, mime text not null, bytes integer not null
);
create index capsule_files_by_capsule on public.capsule_files (capsule_id);
alter table public.capsules enable row level security; alter table public.capsule_files enable row level security; -- no policies on purpose, like every table here
revoke all on public.capsules, public.capsule_files from public, anon, authenticated, service_role;
grant select (id, mailbox_id, client_key, sealed_at, opens_at, opened_at) on public.capsules to service_role; -- not body

-- The day is always worked out here from the mailbox, and can never be moved. A practice one opens after a minute and a half.
create function public.set_capsule_day() returns trigger language plpgsql set search_path = '' as $$
declare m public.mailboxes;
begin
  if tg_op = 'UPDATE' then
    if to_jsonb(new) - 'opened_at' is distinct from to_jsonb(old) - 'opened_at' then raise exception 'a sealed capsule cannot be changed'; end if;
    return new;
  end if;
  select * into m from public.mailboxes where id = new.mailbox_id;
  new.sealed_at := now(); new.opened_at := null; new.opens_at := case when m.is_test then now() + interval '90 seconds' else pg_catalog.make_timestamptz(m.year, 12, 31, 0, 0, 0, m.timezone) end;
  return new;
end $$;
create trigger capsule_day before insert or update on public.capsules for each row execute function public.set_capsule_day();

-- Sealing. Safe to call twice with the same p_key.
create function public.seal_capsule(p_owner uuid, p_mailbox uuid, p_key uuid, p_cover jsonb, p_body jsonb, p_media uuid[] default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.mailboxes; c public.capsules; v_new boolean := false;
begin
  select * into m from public.mailboxes where id = p_mailbox and owner_id = p_owner for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  select * into c from public.capsules where mailbox_id = m.id;
  if found and c.client_key is distinct from p_key then return jsonb_build_object('status', 'have_one'); end if;
  if not found then
    if not m.is_test and now() >= pg_catalog.make_timestamptz(m.year, 12, 31, 0, 0, 0, m.timezone) then return jsonb_build_object('status', 'too_late'); end if;
    if cardinality(p_media) > 6 or (select count(*) from public.media where id = any (p_media) and mailbox_id = m.id and letter_id is null) <> cardinality(p_media) then return jsonb_build_object('status', 'bad_media'); end if;
    begin
      insert into public.capsules (mailbox_id, client_key, cover, body, opens_at) values (m.id, p_key, p_cover, p_body, now()) returning * into c;
    exception when check_violation or not_null_violation then
      raise exception 'capsule refused' using errcode = 'check_violation'; -- Postgres's own message quotes the letter, and it goes into the logs
    end;
    with moved as (delete from public.media where id = any (p_media) returning id, kind, store, path, mime, bytes)
      insert into public.capsule_files (id, capsule_id, kind, store, path, mime, bytes) select id, c.id, kind, store, path, mime, bytes from moved;
    v_new := true;
  end if;
  return jsonb_build_object('status', 'sealed', 'new', v_new and not m.is_test, 'id', c.id, 'sealedAt', c.sealed_at, 'opensAt', c.opens_at, 'openedAt', c.opened_at, 'ribbon', c.cover -> 'style' ->> 'color', 'now', now());
end $$;

-- What its owner may see before the day: that it's there, since when, until when, and the colour of its ribbon.
create function public.my_capsule(p_owner uuid, p_test boolean default false) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', now(), 'capsule', (select jsonb_build_object('id', c.id, 'sealedAt', c.sealed_at, 'opensAt', c.opens_at, 'openedAt', c.opened_at, 'ribbon', c.cover -> 'style' ->> 'color')
    from public.capsules c join public.mailboxes m on m.id = c.mailbox_id where m.owner_id = p_owner and m.is_test = p_test order by c.sealed_at desc limit 1))
$$;

-- Throws it away for good, unread. Its files become unsent ones, so our server removes them now, or the daily job does.
create function public.drop_capsule(p_owner uuid, p_capsule uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_box uuid; v_files jsonb;
begin
  select c.mailbox_id into v_box from public.capsules c join public.mailboxes m on m.id = c.mailbox_id where c.id = p_capsule and m.owner_id = p_owner for update of c;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  with gone as (delete from public.capsule_files where capsule_id = p_capsule returning id, kind, store, path, mime, bytes),
    back as (insert into public.media (id, mailbox_id, kind, store, path, mime, bytes, created_at) select id, v_box, kind, store, path, mime, bytes, now() - interval '1 day' from gone returning id, store, path)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'store', store, 'path', path)), '[]'::jsonb) into v_files from back;
  delete from public.capsules where id = p_capsule;
  return jsonb_build_object('status', 'shredded', 'files', v_files);
end $$;

-- Still the only way out for anybody's words. The first part is exactly what it was; what isn't a letter may be a capsule, behind the same kind of lock.
create or replace function public.read_letter(p_owner uuid, p_letter uuid, p_open boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  select l.id, l.cover, l.body, m.opens_at into v from public.letters l join public.mailboxes m on m.id = l.mailbox_id
   where l.id = p_letter and m.owner_id = p_owner and l.hidden_at is null;
  if found then
    if now() < v.opens_at then return jsonb_build_object('status', 'locked', 'opensAt', v.opens_at, 'now', now()); end if;
    if p_open then update public.letters set opened_at = coalesce(opened_at, now()) where id = v.id; end if;
    return jsonb_build_object('status', 'open', 'letter', v.body || v.cover || jsonb_build_object('id', v.id),
      'media', coalesce((select jsonb_object_agg(x.id, jsonb_build_object('store', x.store, 'path', x.path, 'mime', x.mime)) from public.media x where x.letter_id = v.id), '{}'::jsonb));
  end if;
  select c.id, c.cover, c.body, c.opens_at into v from public.capsules c join public.mailboxes m on m.id = c.mailbox_id where c.id = p_letter and m.owner_id = p_owner;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if now() < v.opens_at then return jsonb_build_object('status', 'locked', 'opensAt', v.opens_at, 'now', now()); end if;
  if p_open then update public.capsules set opened_at = coalesce(opened_at, now()) where id = v.id; end if;
  return jsonb_build_object('status', 'open', 'letter', v.body || v.cover || jsonb_build_object('id', v.id),
    'media', coalesce((select jsonb_object_agg(x.id, jsonb_build_object('store', x.store, 'path', x.path, 'mime', x.mime)) from public.capsule_files x where x.capsule_id = v.id), '{}'::jsonb));
end $$;

-- Files in capsules take up room too.
create or replace function public.media_bytes() returns bigint language sql stable security definer set search_path = '' as $$
  select (coalesce((select sum(bytes) from public.media where store = 'supabase'), 0) + coalesce((select sum(bytes) from public.capsule_files where store = 'supabase'), 0))::bigint
$$;

revoke execute on function public.set_capsule_day, public.seal_capsule, public.my_capsule, public.drop_capsule from public, anon, authenticated;
grant execute on function public.seal_capsule, public.my_capsule, public.drop_capsule to service_role;
