-- Totals for the wrap-up after New Year. A day, a plain word and a number: nothing here points to a person, a mailbox or a letter.
-- Only adds things. The site works the same before and after it. Put the new site up first, then run this: it also counts the letters that are already there.
create table public.tallies (
  day date not null default (now() at time zone 'Asia/Manila')::date,
  what text not null check (what ~ '^[a-z]{1,12}(:[a-z0-9]{1,20})?$'),   -- letter, pattern:banig. Never something a person typed
  n bigint not null default 0,
  primary key (day, what)
);
alter table public.tallies enable row level security; -- no policies on purpose, like every table here
revoke all on public.tallies from public, anon, authenticated, service_role;
grant select on public.tallies to service_role;

-- Adds one to each. In alphabetical order, so two at once can't block each other for good, and one that would have to queue for long gives up: a missed count is better than a slow site at midnight.
create function public.tally(p_what text[]) returns boolean language plpgsql security definer set search_path = '' set lock_timeout = '1s' as $$
begin
  if p_what is null or cardinality(p_what) not between 1 and 16 or exists (select from unnest(p_what) w where w is null or w !~ '^[a-z]{1,12}(:[a-z0-9]{1,20})?$') then
    raise exception 'not something we count' using errcode = 'check_violation'; -- never says what it was
  end if;
  insert into public.tallies as t (what, n) select distinct w, 1 from unnest(p_what) w order by 1 on conflict (day, what) do update set n = t.n + 1;
  return true;
end $$;

-- The same for something that happened to a letter just now: 'sent' or 'opened'. Asking twice counts once, and practice mailboxes never count.
-- The mark that makes this work goes where the rate counts are, and the daily job clears it with them.
create function public.tally_letter(p_letter uuid, p_event text, p_what text[]) returns boolean language plpgsql security definer set search_path = '' set lock_timeout = '1s' as $$
declare v_at timestamptz;
begin
  select case p_event when 'sent' then l.received_at when 'opened' then l.opened_at end into v_at from public.letters l join public.mailboxes m on m.id = l.mailbox_id where l.id = p_letter and not m.is_test;
  if v_at is null or v_at < now() - interval '10 minutes' then return false; end if; -- no such letter, or it was counted long ago
  insert into public.rate_hits (bucket, window_start) values (p_event || ':' || p_letter, v_at) on conflict do nothing; if not found then return false; end if;
  return public.tally(p_what);
end $$;

-- Everything `npm run numbers` needs, already added up, so no list of mailboxes or letters ever leaves the database.
create function public.numbers() returns jsonb language sql stable security definer set search_path = '' as $$
  with box as (select id, color, look, timezone from public.mailboxes where not is_test),
    mail as (select l.mailbox_id, l.opened_at, l.hidden_at from public.letters l join box on box.id = l.mailbox_id),
    per as (select count(*) as n from mail where hidden_at is null group by mailbox_id)
  select jsonb_build_object('now', now(),
    'counted', coalesce((select jsonb_object_agg(what, n) from (select what, sum(n) as n from public.tallies group by what) t), '{}'::jsonb),
    'visitsSince', (select min(day) from public.tallies where what like 'hello:%'), 'pagesSince', (select min(day) from public.tallies where what like 'pages:%'), 'since', (select min(day) from public.tallies),
    'days', coalesce((select jsonb_object_agg(day, n) from public.tallies where what = 'letter'), '{}'::jsonb),
    'mailboxes', (select count(*) from box), 'timezones', (select count(distinct timezone) from box),
    'letters', (select count(*) from mail), 'opened', (select count(opened_at) from mail),
    'written', (select count(*) from per), 'average', (select round(avg(n), 1) from per), 'most', (select max(n) from per),
    'paint', coalesce((select jsonb_object_agg(k, n) from (select color as k, count(*) as n from box group by 1) x), '{}'::jsonb),
    'place', coalesce((select jsonb_object_agg(k, n) from (select coalesce(look ->> 'place', 'roof') as k, count(*) as n from box group by 1) x), '{}'::jsonb),
    'door', coalesce((select jsonb_object_agg(k, n) from (select coalesce(look ->> 'door', 'plain') as k, count(*) as n from box group by 1) x), '{}'::jsonb),
    'extras', coalesce((select jsonb_object_agg(k, n) from (select e as k, count(*) as n from box, jsonb_array_elements_text(coalesce(look -> 'extras', '[]'::jsonb)) e group by 1) x), '{}'::jsonb))
$$;

revoke execute on function public.tally, public.tally_letter, public.numbers from public, anon, authenticated;
grant execute on function public.tally, public.tally_letter, public.numbers to service_role;

-- What happened before today, from the outsides of the letters that are here. Their insides aren't looked at, so scrapbook pages and their kinds count from now on.
insert into public.tallies (day, what, n)
select day, what, count(*) from (
  select (created_at at time zone 'Asia/Manila')::date as day, 'mailbox' as what from public.mailboxes where not is_test
  union all
  select (l.received_at at time zone 'Asia/Manila')::date, w from public.letters l join public.mailboxes m on m.id = l.mailbox_id and not m.is_test,
    unnest(array['letter', 'pattern:' || (l.cover -> 'style' ->> 'pattern'), 'stamp:' || (l.cover -> 'style' ->> 'stamp'), 'shell:' || (l.cover ->> 'shell'), 'hand:' || (l.cover ->> 'hand'),
      case when l.is_self then 'self' end, case when exists (select from public.media x where x.letter_id = l.id and x.kind = 'photo') then 'photo' end, case when exists (select from public.media x where x.letter_id = l.id and x.kind = 'voice') then 'voice' end]) w
  union all
  select (l.opened_at at time zone 'Asia/Manila')::date, 'opened' from public.letters l join public.mailboxes m on m.id = l.mailbox_id and not m.is_test where l.opened_at is not null
) old where what ~ '^[a-z]{1,12}(:[a-z0-9]{1,20})?$' group by day, what;
