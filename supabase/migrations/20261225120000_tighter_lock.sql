-- Closes what the security review of December 25 found. Nothing here loosens the lock.

-- A mailbox keeps its id for life (letters hang on it), and only real places on Earth count as a timezone.
create or replace function public.set_opens_at() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if (new.id, new.timezone, new.year, new.opens_at, new.is_test, new.owner_id) is distinct from (old.id, old.timezone, old.year, old.opens_at, old.is_test, old.owner_id) then
      raise exception 'midnight cannot be moved';
    end if;
    return new;
  end if;
  if not new.is_test then
    new.opens_at := pg_catalog.make_timestamptz(new.year, 1, 1, 0, 0, 0, new.timezone);
    -- the first place on Earth to reach January 1 does so at 10:00 UTC on December 31, the last at 12:00 UTC on January 1
    if new.opens_at < pg_catalog.make_timestamptz(new.year - 1, 12, 31, 10, 0, 0, 'UTC') or new.opens_at > pg_catalog.make_timestamptz(new.year, 1, 1, 12, 0, 0, 'UTC') then
      raise exception 'not a real timezone';
    end if;
  end if;
  return new;
end $$;
-- Test mailboxes can open early, so they can only ever live at a test- address.
alter table public.mailboxes add constraint test_slug check (not is_test or slug ~ '^test-') not valid;

-- The envelope is seen before midnight, so nothing but an envelope fits in it: no message, no name hidden in the design.
alter table public.letters add constraint cover_is_only_a_cover check (coalesce(
  cover - array['from', 'hand', 'ink', 'shell', 'style'] = '{}'::jsonb and jsonb_typeof(cover -> 'from') = 'string'
  and cover ->> 'hand' ~ '^[a-z0-9]{1,20}$' and cover ->> 'shell' ~ '^[a-z0-9]{1,20}$' and cover ->> 'ink' ~ '^#[0-9A-Fa-f]{6}$'
  and jsonb_typeof(cover -> 'style') = 'object' and (cover -> 'style') - array['color', 'pattern', 'stamp', 'stampColor'] = '{}'::jsonb
  and cover -> 'style' ->> 'color' ~ '^#[0-9A-Fa-f]{6}$' and cover -> 'style' ->> 'stampColor' ~ '^#[0-9A-Fa-f]{6}$'
  and cover -> 'style' ->> 'pattern' ~ '^[a-z0-9]{1,20}$' and cover -> 'style' ->> 'stamp' ~ '^[a-z0-9]{1,20}$', false)) not valid;

-- The envelope wins over the letter, so a letter can’t change who it’s from after midnight.
create or replace function public.read_letter(p_owner uuid, p_letter uuid, p_open boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  select l.id, l.cover, l.body, m.opens_at into v from public.letters l join public.mailboxes m on m.id = l.mailbox_id
   where l.id = p_letter and m.owner_id = p_owner and l.hidden_at is null;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if now() < v.opens_at then return jsonb_build_object('status', 'locked', 'opensAt', v.opens_at, 'now', now()); end if;
  if p_open then update public.letters set opened_at = coalesce(opened_at, now()) where id = v.id; end if;
  return jsonb_build_object('status', 'open', 'letter', v.body || v.cover || jsonb_build_object('id', v.id),
    'media', coalesce((select jsonb_object_agg(x.id, jsonb_build_object('store', x.store, 'path', x.path, 'mime', x.mime)) from public.media x where x.letter_id = v.id), '{}'::jsonb));
end $$;

-- Junk the owner has hidden no longer fills the mailbox, and a refused letter is never quoted in an error or a log.
create or replace function public.drop_letter(p_slug text, p_key uuid, p_cover jsonb, p_body jsonb, p_media uuid[] default '{}', p_from_user uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.mailboxes; v_id uuid; n integer; shown integer;
begin
  select * into m from public.mailboxes where slug = p_slug for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  select id into v_id from public.letters where mailbox_id = m.id and client_key = p_key;
  if found then return jsonb_build_object('status', 'sent', 'id', v_id); end if;
  if not m.accepting then return jsonb_build_object('status', 'closed'); end if;
  select count(*), count(*) filter (where hidden_at is null) into n, shown from public.letters where mailbox_id = m.id;
  if shown >= 300 or n >= 1000 then return jsonb_build_object('status', 'full'); end if;
  if cardinality(p_media) > 6 or (select count(*) from public.media where id = any (p_media) and mailbox_id = m.id and letter_id is null) <> cardinality(p_media) then
    return jsonb_build_object('status', 'bad_media');
  end if;
  begin
    insert into public.letters (mailbox_id, client_key, cover, body, is_self) values (m.id, p_key, p_cover, p_body, p_from_user is not distinct from m.owner_id) returning id into v_id;
  exception when check_violation or not_null_violation then
    raise exception 'letter refused' using errcode = 'check_violation'; -- Postgres's own message quotes the letter, and it goes into the logs
  end;
  update public.media set letter_id = v_id where id = any (p_media);
  return jsonb_build_object('status', 'sent', 'id', v_id);
end $$;

-- One report per letter.
create unique index one_report_per_letter on public.reports (letter_id);
create or replace function public.hide_letter(p_owner uuid, p_letter uuid, p_report text default null) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.letters l set hidden_at = coalesce(l.hidden_at, now()) from public.mailboxes m where l.id = p_letter and m.id = l.mailbox_id and m.owner_id = p_owner;
  if not found then return false; end if;
  if p_report is not null then insert into public.reports (letter_id, reason) values (p_letter, left(p_report, 500)) on conflict (letter_id) do nothing; end if;
  return true;
end $$;

-- Nothing made here later is open to browsers, or to our server, unless a migration says so.
revoke insert, update on public.media from service_role;
grant insert (id, mailbox_id, kind, store, path, mime, bytes) on public.media to service_role;
revoke all on all sequences in schema public from public, anon, authenticated, service_role;
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke execute on functions from anon, authenticated, service_role;
alter default privileges revoke execute on functions from public;
update storage.buckets set public = false, file_size_limit = 1500000, allowed_mime_types = array['image/jpeg', 'image/webp', 'audio/webm', 'audio/mp4'] where id = 'letters';
