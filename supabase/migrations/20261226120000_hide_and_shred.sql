-- Hiding can be undone, shredding can't, and reporting is gone. Nothing here opens the lock.

-- Puts a letter out of sight, or back. A hidden letter can't be read, isn't counted, and never becomes a firework.
create function public.set_hidden(p_owner uuid, p_letter uuid, p_hidden boolean) returns text language plpgsql security definer set search_path = '' as $$
declare v_box uuid; v_was timestamptz;
begin
  select m.id into v_box from public.mailboxes m join public.letters l on l.mailbox_id = m.id where l.id = p_letter and m.owner_id = p_owner for update of m; -- one at a time with drop_letter, so 300 stays 300
  if not found then return 'missing'; end if;
  select hidden_at into v_was from public.letters where id = p_letter;
  if not found then return 'missing'; end if; -- shredded while we waited
  if (v_was is not null) = p_hidden then return 'ok'; end if;
  if not p_hidden and (select count(*) from public.letters where mailbox_id = v_box and hidden_at is null) >= 300 then return 'full'; end if;
  update public.letters set hidden_at = case when p_hidden then now() end where id = p_letter;
  return 'ok';
end $$;

-- Deletes a letter for good. Its files are handed to our server to remove. If that fails they look like old unsent files, and the daily job takes them.
create function public.shred_letter(p_owner uuid, p_letter uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_files jsonb;
begin
  perform 1 from public.letters l join public.mailboxes m on m.id = l.mailbox_id where l.id = p_letter and m.owner_id = p_owner for update of l;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  with gone as (update public.media set letter_id = null, created_at = now() - interval '1 day' where letter_id = p_letter returning id, store, path)
    select coalesce(jsonb_agg(jsonb_build_object('id', id, 'store', store, 'path', path)), '[]'::jsonb) into v_files from gone;
  delete from public.letters where id = p_letter;
  return jsonb_build_object('status', 'shredded', 'files', v_files);
end $$;

-- The owner also sees the outside of what they hid, to put it back. Still never the inside.
create or replace function public.owner_mailbox(p_owner uuid, p_mailbox uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'slug', m.slug, 'name', m.name, 'color', m.color, 'showCount', m.show_count, 'accepting', m.accepting, 'opensAt', m.opens_at, 'now', now(),
    'show', m.show_state, 'later', m.later, 'isTest', m.is_test,
    'letters', coalesce((select jsonb_agg(l.cover || jsonb_build_object('id', l.id, 'self', l.is_self, 'receivedAt', l.received_at, 'openedAt', l.opened_at) order by l.seq)
                         from public.letters l where l.mailbox_id = m.id and l.hidden_at is null), '[]'::jsonb),
    'hidden', coalesce((select jsonb_agg(l.cover || jsonb_build_object('id', l.id, 'self', l.is_self, 'receivedAt', l.received_at, 'openedAt', l.opened_at) order by l.seq)
                        from public.letters l where l.mailbox_id = m.id and l.hidden_at is not null), '[]'::jsonb))
  from public.mailboxes m where m.id = p_mailbox and m.owner_id = p_owner
$$;

drop function public.hide_letter(uuid, uuid, text);
drop table public.reports;
revoke execute on function public.set_hidden, public.shred_letter from public, anon, authenticated;
grant execute on function public.set_hidden, public.shred_letter to service_role;
