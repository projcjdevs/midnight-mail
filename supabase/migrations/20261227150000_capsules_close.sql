-- Time capsules are written this year, for next year: writing closes at 11 PM on December 31, before the mailbox opens at midnight.
-- It goes by the clock of the mailbox, like midnight does. Sealed ones, and the day they open, stay exactly as they were. Changes no rows.
create function public.capsules_close(p_year integer, p_timezone text) returns timestamptz language sql stable set search_path = '' as $$ select pg_catalog.make_timestamptz(p_year - 1, 12, 31, 23, 0, 0, p_timezone) $$;
revoke execute on function public.capsules_close from public, anon, authenticated;

-- The same as before, except for when it's too late. A practice mailbox is never too late.
create or replace function public.seal_capsule(p_owner uuid, p_mailbox uuid, p_key uuid, p_cover jsonb, p_body jsonb, p_media uuid[] default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.mailboxes; c public.capsules; v_new boolean := false;
begin
  select * into m from public.mailboxes where id = p_mailbox and owner_id = p_owner for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  select * into c from public.capsules where mailbox_id = m.id;
  if found and c.client_key is distinct from p_key then return jsonb_build_object('status', 'have_one'); end if;
  if not found then
    if not m.is_test and now() >= public.capsules_close(m.year, m.timezone) then return jsonb_build_object('status', 'too_late'); end if;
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

-- The same as before, and it says when writing closes.
create or replace function public.my_capsule(p_owner uuid, p_test boolean default false) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', now(), 'closesAt', (select public.capsules_close(b.year, b.timezone) from public.mailboxes b where b.owner_id = p_owner and not b.is_test and not p_test order by b.year desc limit 1), 'capsule', (select jsonb_build_object('id', c.id, 'sealedAt', c.sealed_at, 'opensAt', c.opens_at, 'openedAt', c.opened_at, 'ribbon', c.cover -> 'style' ->> 'color')
    from public.capsules c join public.mailboxes m on m.id = c.mailbox_id where m.owner_id = p_owner and m.is_test = p_test order by c.sealed_at desc limit 1))
$$;
