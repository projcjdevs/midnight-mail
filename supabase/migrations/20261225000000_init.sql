-- Midnight Mail. The midnight lock lives here, not in the app.
-- Nothing in the browser talks to these tables. The server (secret key) calls the functions below.
-- Even the server cannot select letters.body: only read_letter() returns it, and only after opens_at.

create table public.mailboxes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{3,39}$'),
  name text not null check (char_length(btrim(name)) between 1 and 12),
  color text not null default '#C8321F' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  show_count boolean not null default true,
  accepting boolean not null default true,
  year smallint not null default 2027 check (year between 2027 and 2100),
  timezone text not null,
  opens_at timestamptz not null,
  show_state text not null default 'waiting' check (show_state in ('waiting', 'playing', 'seen')),
  later boolean not null default false,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index one_mailbox_per_year on public.mailboxes (owner_id, year) where not is_test;

create table public.letters (
  id uuid primary key default gen_random_uuid(),
  mailbox_id uuid not null references public.mailboxes (id) on delete cascade,
  seq bigint generated always as identity,           -- oldest first, no ties
  client_key uuid not null,                          -- made on the writer's phone, so a retry never sends twice
  cover jsonb not null check (jsonb_typeof(cover) = 'object' and octet_length(cover::text) <= 2000),
  body jsonb not null check (jsonb_typeof(body) = 'object' and octet_length(body::text) <= 40000),
  is_self boolean not null default false,
  received_at timestamptz not null default now(),
  opened_at timestamptz,
  hidden_at timestamptz,
  unique (mailbox_id, client_key),
  constraint from_fits check (char_length(btrim(coalesce(cover ->> 'from', ''))) between 1 and 36),
  constraint message_fits check (char_length(coalesce(body ->> 'message', '')) <= 700),
  constraint four_pages check (jsonb_typeof(coalesce(body -> 'slides', '[]')) = 'array' and jsonb_array_length(coalesce(body -> 'slides', '[]')) <= 4)
);
create index letters_in_order on public.letters (mailbox_id, seq);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  mailbox_id uuid not null references public.mailboxes (id) on delete cascade,
  letter_id uuid references public.letters (id) on delete cascade,  -- null until the letter is sent
  kind text not null check (kind in ('photo', 'voice')),
  store text not null default 'supabase' check (store in ('supabase', 'r2')),
  path text not null unique,
  mime text not null,
  bytes integer not null check (bytes between 1 and 1500000),
  created_at timestamptz not null default now()
);
create index media_by_letter on public.media (letter_id);
create index media_waiting on public.media (created_at) where letter_id is null;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters (id) on delete cascade,
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

create table public.rate_hits (
  bucket text not null, window_start timestamptz not null, hits integer not null default 1,
  primary key (bucket, window_start)
);

-- opens_at is always worked out here from the mailbox's timezone, and can never be moved.
create function public.set_opens_at() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if (new.timezone, new.year, new.opens_at, new.is_test, new.owner_id) is distinct from (old.timezone, old.year, old.opens_at, old.is_test, old.owner_id) then
      raise exception 'midnight cannot be moved';
    end if;
    return new;
  end if;
  if not new.is_test then
    new.opens_at := pg_catalog.make_timestamptz(new.year, 1, 1, 0, 0, 0, new.timezone);
  end if;
  return new;
end $$;
create trigger mailbox_midnight before insert or update on public.mailboxes for each row execute function public.set_opens_at();

-- What anyone with the link may see: never who wrote, never what they wrote.
create function public.public_mailbox(p_slug text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'slug', m.slug, 'name', m.name, 'color', m.color, 'accepting', m.accepting, 'opensAt', m.opens_at, 'now', now(),
    'count', case when m.show_count then (select count(*) from public.letters l where l.mailbox_id = m.id and l.hidden_at is null) end,
    'pile', coalesce((select jsonb_agg(p.style) from (select l.cover -> 'style' as style from public.letters l where l.mailbox_id = m.id and l.hidden_at is null order by l.seq limit case when m.show_count then 12 else 3 end) p), '[]'::jsonb))
  from public.mailboxes m where m.slug = p_slug
$$;

-- What the owner may see: the outside of every envelope, at any time.
create function public.owner_mailbox(p_owner uuid, p_mailbox uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', m.id, 'slug', m.slug, 'name', m.name, 'color', m.color, 'showCount', m.show_count, 'accepting', m.accepting, 'opensAt', m.opens_at, 'now', now(),
    'show', m.show_state, 'later', m.later, 'isTest', m.is_test,
    'letters', coalesce((select jsonb_agg(l.cover || jsonb_build_object('id', l.id, 'self', l.is_self, 'receivedAt', l.received_at, 'openedAt', l.opened_at) order by l.seq)
                         from public.letters l where l.mailbox_id = m.id and l.hidden_at is null), '[]'::jsonb))
  from public.mailboxes m where m.id = p_mailbox and m.owner_id = p_owner
$$;

-- The lock. Before midnight this says how long is left and nothing else.
create function public.read_letter(p_owner uuid, p_letter uuid, p_open boolean default true) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v record;
begin
  select l.id, l.cover, l.body, m.opens_at into v from public.letters l join public.mailboxes m on m.id = l.mailbox_id
   where l.id = p_letter and m.owner_id = p_owner and l.hidden_at is null;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  if now() < v.opens_at then return jsonb_build_object('status', 'locked', 'opensAt', v.opens_at, 'now', now()); end if;
  if p_open then update public.letters set opened_at = coalesce(opened_at, now()) where id = v.id; end if;
  return jsonb_build_object('status', 'open', 'letter', v.cover || v.body || jsonb_build_object('id', v.id),
    'media', coalesce((select jsonb_object_agg(x.id, jsonb_build_object('store', x.store, 'path', x.path, 'mime', x.mime)) from public.media x where x.letter_id = v.id), '{}'::jsonb));
end $$;

-- Sending. Safe to call twice with the same p_key.
create function public.drop_letter(p_slug text, p_key uuid, p_cover jsonb, p_body jsonb, p_media uuid[] default '{}', p_from_user uuid default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.mailboxes; v_id uuid; n integer;
begin
  select * into m from public.mailboxes where slug = p_slug for update;
  if not found then return jsonb_build_object('status', 'missing'); end if;
  select id into v_id from public.letters where mailbox_id = m.id and client_key = p_key;
  if found then return jsonb_build_object('status', 'sent', 'id', v_id); end if;
  if not m.accepting then return jsonb_build_object('status', 'closed'); end if;
  select count(*) into n from public.letters where mailbox_id = m.id;
  if n >= 300 then return jsonb_build_object('status', 'full'); end if;
  if cardinality(p_media) > 6 or (select count(*) from public.media where id = any (p_media) and mailbox_id = m.id and letter_id is null) <> cardinality(p_media) then
    return jsonb_build_object('status', 'bad_media');
  end if;
  insert into public.letters (mailbox_id, client_key, cover, body, is_self) values (m.id, p_key, p_cover, p_body, p_from_user is not distinct from m.owner_id) returning id into v_id;
  update public.media set letter_id = v_id where id = any (p_media);
  return jsonb_build_object('status', 'sent', 'id', v_id);
end $$;

create function public.hide_letter(p_owner uuid, p_letter uuid, p_report text default null) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.letters l set hidden_at = now() from public.mailboxes m where l.id = p_letter and m.id = l.mailbox_id and m.owner_id = p_owner;
  if not found then return false; end if;
  if p_report is not null then insert into public.reports (letter_id, reason) values (p_letter, left(p_report, 500)); end if;
  return true;
end $$;

-- True while under the limit. Buckets hold a salted hash, never a raw address.
create function public.allow(p_bucket text, p_seconds integer, p_max integer) returns boolean language sql security definer set search_path = '' as $$
  insert into public.rate_hits as r (bucket, window_start) values (p_bucket, to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds))
  on conflict (bucket, window_start) do update set hits = r.hits + 1 returning hits <= p_max
$$;

-- For the daily job: rows to clean, and how much of the free 1 GB is used.
create function public.media_bytes() returns bigint language sql stable security definer set search_path = '' as $$ select coalesce(sum(bytes), 0)::bigint from public.media where store = 'supabase' $$;

alter table public.mailboxes enable row level security;  alter table public.letters enable row level security;
alter table public.media enable row level security;      alter table public.reports enable row level security;
alter table public.rate_hits enable row level security;  -- no policies on purpose: browsers get nothing

revoke all on public.mailboxes, public.letters, public.media, public.reports, public.rate_hits from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.mailboxes, public.media, public.reports, public.rate_hits to service_role;
grant select (id, mailbox_id, seq, cover, is_self, received_at, opened_at, hidden_at), delete on public.letters to service_role;  -- not body
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.public_mailbox, public.owner_mailbox, public.read_letter, public.drop_letter, public.hide_letter, public.allow, public.media_bytes to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('letters', 'letters', false, 1500000, array['image/jpeg', 'image/webp', 'audio/webm', 'audio/mp4']) on conflict (id) do nothing;
