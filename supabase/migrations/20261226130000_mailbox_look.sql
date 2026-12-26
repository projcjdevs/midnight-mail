-- Where a mailbox stands, what is painted on its door and what lies around it. Visitors see it too, so it can hold nothing but short plain words.
alter table public.mailboxes add column look jsonb not null default '{}'::jsonb;
alter table public.mailboxes add constraint only_a_look check (coalesce(
  jsonb_typeof(look) = 'object' and look - array['place', 'door', 'extras'] = '{}'::jsonb
  and (not look ? 'place' or (jsonb_typeof(look -> 'place') = 'string' and look ->> 'place' ~ '^[a-z]{1,12}$'))
  and (not look ? 'door' or (jsonb_typeof(look -> 'door') = 'string' and look ->> 'door' ~ '^[a-z]{1,12}$'))
  and (not look ? 'extras' or (jsonb_typeof(look -> 'extras') = 'array' and jsonb_array_length(look -> 'extras') <= 12
       and not jsonb_path_exists(look, 'strict $.extras[*] ? (@.type() != "string" || !(@ like_regex "^[a-z]{1,12}$"))'))), false));

-- The same two functions as before, with the look added. Nothing else changed.
create or replace function public.public_mailbox(p_slug text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'slug', m.slug, 'name', m.name, 'color', m.color, 'look', m.look, 'accepting', m.accepting, 'opensAt', m.opens_at, 'now', now(),
    'count', case when m.show_count then (select count(*) from public.letters l where l.mailbox_id = m.id and l.hidden_at is null) end,
    'pile', coalesce((select jsonb_agg(p.style) from (select l.cover -> 'style' as style from public.letters l where l.mailbox_id = m.id and l.hidden_at is null order by l.seq limit case when m.show_count then 12 else 3 end) p), '[]'::jsonb))
  from public.mailboxes m where m.slug = p_slug
$$;
create or replace function public.owner_mailbox(p_owner uuid, p_mailbox uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'slug', m.slug, 'name', m.name, 'color', m.color, 'look', m.look, 'showCount', m.show_count, 'accepting', m.accepting, 'opensAt', m.opens_at, 'now', now(),
    'show', m.show_state, 'later', m.later, 'isTest', m.is_test,
    'letters', coalesce((select jsonb_agg(l.cover || jsonb_build_object('id', l.id, 'self', l.is_self, 'receivedAt', l.received_at, 'openedAt', l.opened_at) order by l.seq)
                         from public.letters l where l.mailbox_id = m.id and l.hidden_at is null), '[]'::jsonb),
    'hidden', coalesce((select jsonb_agg(l.cover || jsonb_build_object('id', l.id, 'self', l.is_self, 'receivedAt', l.received_at, 'openedAt', l.opened_at) order by l.seq)
                        from public.letters l where l.mailbox_id = m.id and l.hidden_at is not null), '[]'::jsonb))
  from public.mailboxes m where m.id = p_mailbox and m.owner_id = p_owner
$$;
