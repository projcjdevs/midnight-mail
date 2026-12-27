-- Proves the midnight lock. Runs inside a transaction and leaves nothing behind.
-- In Supabase: paste into the SQL editor and run. "All lock tests passed" means it works.
begin;
insert into auth.users (id) values ('00000000-0000-4000-8000-00000000000a'), ('00000000-0000-4000-8000-00000000000b');
do $$
declare a uuid := '00000000-0000-4000-8000-00000000000a'; b uuid := '00000000-0000-4000-8000-00000000000b'; k uuid := gen_random_uuid(); mb uuid; tb uuid; pic uuid; l1 uuid; l2 uuid; r jsonb; ok boolean; fb uuid; lf uuid; q text; det text; n bigint; size bigint; cap uuid; tc uuid; cb uuid; peek boolean;
  cover jsonb := '{"from":"your SHS friend","hand":"kalam","ink":"#2438A6","shell":"peony","style":{"color":"#2F9C8C","pattern":"banig","stamp":"2026","stampColor":"#C8321F"}}'; body jsonb := '{"message":"secret words","slides":[]}';
begin
  insert into public.mailboxes (owner_id, slug, name, timezone, opens_at) values (a, 'test-lock-a', 'Ana', 'Asia/Manila', '2000-01-01') returning id into mb;
  assert (select opens_at from public.mailboxes where id = mb) = '2026-12-31 16:00:00+00', 'Manila midnight is wrong';
  insert into public.mailboxes (owner_id, slug, name, timezone, opens_at, is_test) values (a, 'test-lock-t', 'Ana', 'Asia/Manila', now() - interval '1 second', true) returning id into tb;
  insert into public.media (mailbox_id, kind, path, mime, bytes) values (tb, 'photo', 'test/lock.jpg', 'image/jpeg', 10) returning id into pic;
  set local role service_role;
  r := public.drop_letter('test-lock-a', k, cover, body); l1 := (r ->> 'id')::uuid; assert r ->> 'status' = 'sent', 'could not send';
  assert (public.drop_letter('test-lock-a', k, cover, body) ->> 'id')::uuid = l1, 'a retry sent twice';
  assert public.drop_letter('test-lock-a', gen_random_uuid(), cover, body, array[pic]) ->> 'status' = 'bad_media', 'took a photo from another mailbox';
  r := public.drop_letter('test-lock-t', k, cover, body, array[pic]); l2 := (r ->> 'id')::uuid; assert r ->> 'status' = 'sent', 'could not send with a photo';
  if now() < '2026-12-31 16:00:00+00' then
    r := public.read_letter(a, l1); assert r ->> 'status' = 'locked' and r::text not like '%secret%', 'LEAK before midnight';
  end if;
  assert public.read_letter(b, l2) ->> 'status' = 'missing', 'someone else could read it';
  r := public.read_letter(a, l2); assert r ->> 'status' = 'open' and r -> 'letter' ->> 'message' = 'secret words' and r -> 'media' ? pic::text, 'owner cannot read after midnight';
  assert public.public_mailbox('test-lock-a')::text not like '%SHS%' and public.public_mailbox('test-lock-a')::text not like '%secret%', 'visitors see too much';
  assert public.owner_mailbox(a, mb)::text not like '%secret%' and public.owner_mailbox(b, mb) is null, 'the pile leaks';
  ok := false; begin perform l.body from public.letters l; exception when insufficient_privilege then ok := true; end; assert ok, 'the server can read bodies directly';
  ok := false; begin update public.mailboxes set timezone = 'Pacific/Kiritimati' where id = mb; exception when raise_exception then ok := true; end; assert ok, 'midnight can be moved';
  ok := false; begin perform public.drop_letter('test-lock-a', gen_random_uuid(), cover, jsonb_build_object('message', repeat('x', 701))); exception when check_violation then ok := true; end; assert ok, '701 characters got in';
  assert public.allow('test', 3600, 2) and public.allow('test', 3600, 2) and not public.allow('test', 3600, 2), 'rate limit is off';
  -- A mailbox for 2099, so the lock is still tested after this New Year.
  reset role;
  insert into public.mailboxes (owner_id, slug, name, timezone, year) values (b, 'test-lock-far', 'Bea', 'Asia/Manila', 2099) returning id into fb;
  set local role service_role;
  r := public.drop_letter('test-lock-far', k, cover, body, '{}', b); lf := (r ->> 'id')::uuid;
  r := public.read_letter(b, lf); assert r ->> 'status' = 'locked' and r::text not like '%secret%', 'LEAK before midnight';
  r := public.read_letter(b, lf, false); assert r ->> 'status' = 'locked' and r::text not like '%secret%', 'LEAK through a peek';
  foreach q in array array[
    'update public.mailboxes set opens_at = ''2000-01-01'' where slug = ''test-lock-far''', 'update public.mailboxes set year = 2027 where slug = ''test-lock-far''',
    'update public.mailboxes set is_test = true where slug = ''test-lock-far''', 'update public.mailboxes set owner_id = ''00000000-0000-4000-8000-00000000000a'' where slug = ''test-lock-far''',
    'insert into public.mailboxes (id, owner_id, slug, name, timezone, year) values (gen_random_uuid(), ''00000000-0000-4000-8000-00000000000b'', ''test-lock-far'', ''Bea'', ''Asia/Manila'', 2099) on conflict (slug) do update set id = excluded.id',
    'insert into public.mailboxes (owner_id, slug, name, timezone, year) values (''00000000-0000-4000-8000-00000000000b'', ''lock-posix'', ''Bea'', ''X-167:59:59'', 2098)',
    'insert into public.mailboxes (owner_id, slug, name, timezone, opens_at, is_test) values (''00000000-0000-4000-8000-00000000000b'', ''lock-decoy'', ''Bea'', ''UTC'', ''2000-01-01'', true)',
    'update public.letters set mailbox_id = mailbox_id', 'insert into public.letters (mailbox_id, client_key, cover, body) values (gen_random_uuid(), gen_random_uuid(), ''{}'', ''{}'')',
    'update public.media set letter_id = null', 'truncate public.mailboxes cascade'] loop
    ok := false; begin execute q; exception when raise_exception or insufficient_privilege or check_violation then ok := true; end; assert ok, 'allowed: ' || q;
  end loop;
  ok := false; begin perform public.drop_letter('test-lock-far', gen_random_uuid(), cover || '{"message":"x"}', body); exception when check_violation then ok := true; end; assert ok, 'letter text can ride on the envelope';
  ok := false; begin perform public.drop_letter('test-lock-far', gen_random_uuid(), jsonb_set(cover, '{style,from}', '"SHS"'), body); exception when check_violation then ok := true; end; assert ok, 'a name can ride in the design visitors see';
  begin perform public.drop_letter('test-lock-far', gen_random_uuid(), cover, jsonb_build_object('message', 'secret' || repeat('x', 701))); exception when check_violation then get stacked diagnostics det = pg_exception_detail; end; assert det not like '%secret%', 'an error quotes the letter';
  det := 'secret'; begin perform public.drop_letter('test-lock-far', null, cover, body); exception when check_violation or not_null_violation then get stacked diagnostics det = pg_exception_detail; end; assert det not like '%secret%', 'an error quotes the letter (no key)';
  r := public.read_letter(a, (public.drop_letter('test-lock-t', gen_random_uuid(), cover, body || '{"from":"someone else"}') ->> 'id')::uuid); assert r -> 'letter' ->> 'from' = 'your SHS friend', 'the letter can change who the envelope is from';
  assert public.owner_mailbox(b, fb) -> 'letters' -> 0 ->> 'self' = 'true' and public.owner_mailbox(a, mb) -> 'letters' -> 0 ->> 'self' = 'false', 'self is wrong';
  update public.mailboxes set show_count = false where id = tb; for i in 1..4 loop perform public.drop_letter('test-lock-t', gen_random_uuid(), cover, body); end loop;
  r := public.public_mailbox('test-lock-t'); assert r -> 'count' = 'null' and jsonb_array_length(r -> 'pile') = 3, 'a hidden count shows';
  assert public.set_hidden(a, lf, true) = 'missing' and jsonb_array_length(public.owner_mailbox(b, fb) -> 'letters') = 1, 'someone else can hide it'; assert public.set_hidden(b, lf, true) = 'ok' and public.set_hidden(b, lf, true) = 'ok', 'could not hide';
  assert public.read_letter(b, lf) ->> 'status' = 'missing' and (public.public_mailbox('test-lock-far') ->> 'count')::int = 0 and jsonb_array_length(public.public_mailbox('test-lock-far') -> 'pile') = 0 and jsonb_array_length(public.owner_mailbox(b, fb) -> 'letters') = 0, 'a hidden letter shows';
  r := public.owner_mailbox(b, fb); assert jsonb_array_length(r -> 'hidden') = 1 and r -> 'hidden' -> 0 ->> 'id' = lf::text and r::text not like '%secret%', 'the hidden list is wrong or leaks';
  assert public.public_mailbox('test-lock-far')::text not like '%hidden%', 'visitors can tell something is hidden';
  assert public.set_hidden(a, lf, false) = 'missing', 'someone else can put it back'; assert public.set_hidden(b, lf, false) = 'ok', 'could not put it back'; r := public.owner_mailbox(b, fb); assert jsonb_array_length(r -> 'letters') = 1 and jsonb_array_length(r -> 'hidden') = 0, 'a letter put back is not back';
  r := public.read_letter(b, lf); assert r ->> 'status' = 'locked' and r::text not like '%secret%', 'LEAK after hiding and putting back';
  -- Shredding: only its owner, for good, and it tells nobody what it said.
  assert public.set_hidden(a, l2, true) = 'ok' and public.read_letter(a, l2) ->> 'status' = 'missing', 'a hidden letter opens after midnight'; assert public.set_hidden(a, l2, false) = 'ok' and public.read_letter(a, l2) ->> 'status' = 'open', 'a letter put back does not open';
  assert public.shred_letter(b, l2) ->> 'status' = 'missing' and public.read_letter(a, l2) ->> 'status' = 'open', 'someone else can shred it';
  r := public.shred_letter(a, l2); assert r ->> 'status' = 'shredded' and r -> 'files' -> 0 ->> 'path' = 'test/lock.jpg' and jsonb_array_length(r -> 'files') = 1 and r::text not like '%secret%', 'shredding went wrong';
  assert public.read_letter(a, l2) ->> 'status' = 'missing' and public.shred_letter(a, l2) ->> 'status' = 'missing' and not exists (select from public.letters where id = l2), 'a shredded letter is still there';
  assert (select letter_id is null and created_at < now() - interval '4 hours' from public.media where id = pic), 'the daily job would miss its files';
  assert public.set_hidden(b, lf, true) = 'ok', 'could not hide it before shredding'; r := public.shred_letter(b, lf); assert r ->> 'status' = 'shredded' and r::text not like '%secret%', 'LEAK while shredding before midnight';
  update public.mailboxes set accepting = false where id = fb; assert public.drop_letter('test-lock-far', gen_random_uuid(), cover, body) ->> 'status' = 'closed', 'closed mailbox took a letter';
  -- Spam can't fill a mailbox for good: 300 letters fit, and hiding one makes room.
  update public.mailboxes set accepting = true where id = fb; for i in 1..300 loop r := public.drop_letter('test-lock-far', gen_random_uuid(), cover, body); end loop; assert r ->> 'status' = 'sent', 'fewer than 300 letters fit';
  assert public.drop_letter('test-lock-far', gen_random_uuid(), cover, body) ->> 'status' = 'full', 'a mailbox never fills up';
  assert public.set_hidden(b, (r ->> 'id')::uuid, true) = 'ok' and public.drop_letter('test-lock-far', gen_random_uuid(), cover, body) ->> 'status' = 'sent', 'hidden junk still fills the mailbox';
  assert public.set_hidden(b, (r ->> 'id')::uuid, false) = 'full', 'putting one back goes past 300'; assert public.shred_letter(b, (public.owner_mailbox(b, fb) -> 'letters' -> 0 ->> 'id')::uuid) ->> 'status' = 'shredded' and public.set_hidden(b, (r ->> 'id')::uuid, false) = 'ok', 'shredding makes no room';
  -- The look is seen by visitors: a few plain words fit in it, a message doesn't.
  update public.mailboxes set look = '{"place":"street","door":"sun","extras":["cat","lights"]}' where id = fb;
  assert public.public_mailbox('test-lock-far') -> 'look' ->> 'place' = 'street' and public.owner_mailbox(b, fb) -> 'look' -> 'extras' ->> 1 = 'lights', 'the look does not come back';
  foreach q in array array['{"place":"<b>hi</b>"}', '{"door":"two words"}', '{"door":7}', '{"place":null}', '{"note":"hi"}', '{"extras":"cat"}', '{"extras":["cat",{"a":"secret"}]}', '{"extras":[7]}', '{"extras":[["meet","me","at","five"]]}', '{"extras":["Meet me at 5"]}', '{"extras":["a","a","a","a","a","a","a","a","a","a","a","a","a"]}', '[]', '"roof"', 'null'] loop
    ok := false; begin update public.mailboxes set look = q::jsonb where id = fb; exception when check_violation then ok := true; end; assert ok, 'this got into the look: ' || q;
  end loop;
  -- The totals: a letter counts once however often we ask, a practice one never does, and only plain words from our own lists fit.
  l1 := (public.drop_letter('test-lock-a', gen_random_uuid(), cover, body) ->> 'id')::uuid; n := coalesce((select sum(t.n) from public.tallies t where what = 'letter'), 0);
  assert public.tally_letter(l1, 'sent', array['letter', 'pattern:banig', 'letter']) and not public.tally_letter(l1, 'sent', array['letter']), 'the same letter counts twice';
  assert (select sum(t.n) from public.tallies t where what = 'letter') = n + 1, 'a letter does not count as one';
  assert not public.tally_letter((public.drop_letter('test-lock-t', gen_random_uuid(), cover, body) ->> 'id')::uuid, 'sent', array['letter']), 'a practice letter counts';
  assert not public.tally_letter(l1, 'opened', array['opened']) and not public.tally_letter(l1, 'secret', array['letter']) and not public.tally_letter(gen_random_uuid(), 'sent', array['letter']), 'something that did not happen counts';
  assert public.tally(array['hello:home']), 'a visit does not count'; assert exists (select from public.tallies where what = 'hello:home' and day = (now() at time zone 'Asia/Manila')::date), 'a visit does not count for today in Manila';
  foreach q in array array['{}', '{NULL}', '{secret words}', '{Letter}', '{pattern:}', '{"pattern:<b>"}', '{letter,"your SHS friend"}', '{"letter\nsecret"}', '{abcdefghijklmnop}', '{a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q}'] loop
    ok := false; begin perform public.tally(q::text[]); exception when check_violation then ok := sqlerrm = 'not something we count'; end; assert ok, 'this got into the totals: ' || q;
  end loop;
  ok := false; begin perform public.tally(null); exception when check_violation then ok := true; end; assert ok, 'nothing at all counts';
  foreach q in array array['insert into public.tallies (what, n) values (''letter'', 1000)', 'update public.tallies set n = 0', 'delete from public.tallies'] loop
    ok := false; begin execute q; exception when insufficient_privilege then ok := true; end; assert ok, 'allowed: ' || q;
  end loop;
  assert public.numbers()::text !~ 'secret|SHS|Ana|Bea|test-lock' and (public.numbers() -> 'counted' ->> 'letter')::bigint = n + 1, 'the summary is wrong, or says more than totals';
  -- The time capsule: shut until December 31 of its year, for its owner too, and it never mixes with the letters.
  reset role; insert into public.mailboxes (owner_id, slug, name, timezone, year) values (a, 'test-lock-cap', 'Ana', 'Asia/Manila', 2099) returning id into cb; set local role service_role; -- far away, so this test works next year too
  insert into public.media (mailbox_id, kind, store, path, mime, bytes) select cb, 'photo', 'supabase', 'test/capsule.jpg', 'image/jpeg', 10; select x.id into pic from public.media x where x.path = 'test/capsule.jpg';
  n := jsonb_array_length(public.owner_mailbox(a, cb) -> 'letters'); size := public.media_bytes();
  assert public.my_capsule(a) -> 'capsule' = 'null', 'a capsule out of nowhere'; assert public.seal_capsule(b, cb, k, cover, body) ->> 'status' = 'missing', 'sealed in someone else’s mailbox';
  assert public.seal_capsule(b, fb, k, cover, body, array[pic]) ->> 'status' = 'bad_media', 'a capsule took a photo from another mailbox';
  r := public.seal_capsule(a, cb, k, cover, body, array[pic]); cap := (r ->> 'id')::uuid; assert r ->> 'status' = 'sealed' and (r ->> 'new')::boolean and r::text not like '%secret%', 'could not seal it, or it talks';
  assert (select opens_at from public.capsules where id = cap) = '2099-12-30 16:00:00+00', 'it opens on the wrong day';
  r := public.seal_capsule(a, cb, k, cover, body, array[pic]); assert (r ->> 'id')::uuid = cap and not (r ->> 'new')::boolean, 'a retry sealed twice'; assert public.seal_capsule(a, cb, gen_random_uuid(), cover, body) ->> 'status' = 'have_one', 'a second capsule in one mailbox';
  if now() < '2099-12-30 16:00:00+00' then
    foreach peek in array array[true, false] loop r := public.read_letter(a, cap, peek); assert r ->> 'status' = 'locked' and r::text not like '%secret%' and r::text not like '%capsule.jpg%', 'LEAK out of the capsule'; end loop;
    assert (select opened_at is null from public.capsules where id = cap), 'a locked capsule counts as opened';
  end if;
  r := public.seal_capsule(b, fb, k, cover, body); assert public.read_letter(b, (r ->> 'id')::uuid) ->> 'status' = 'locked', 'LEAK out of a capsule for 2099'; assert public.read_letter(b, cap) ->> 'status' = 'missing', 'someone else can find the capsule';
  r := public.my_capsule(a); assert (r -> 'capsule' ->> 'id')::uuid = cap and r -> 'capsule' ->> 'ribbon' = '#2F9C8C' and r::text not like '%secret%' and r::text not like '%SHS%', 'the capsule talks before its day';
  assert jsonb_array_length(public.owner_mailbox(a, cb) -> 'letters') = n and public.owner_mailbox(a, cb)::text not like '%' || cap || '%' and public.public_mailbox('test-lock-cap')::text not like '%' || cap || '%', 'the capsule is in the pile';
  assert public.media_bytes() = size and not exists (select from public.media where id = pic), 'the daily job would throw its photo away, or it is not measured';
  foreach q in array array['select body from public.capsules', 'select cover from public.capsules', 'select path from public.capsule_files', 'update public.capsules set opens_at = now()', 'update public.capsules set opened_at = now()', 'delete from public.capsules',
    'insert into public.capsules (mailbox_id, client_key, cover, body, opens_at) values (gen_random_uuid(), gen_random_uuid(), ''{}'', ''{}'', now())', 'delete from public.capsule_files'] loop
    ok := false; begin execute q; exception when insufficient_privilege then ok := true; end; assert ok, 'allowed: ' || q;
  end loop;
  det := 'secret'; begin perform public.seal_capsule(a, tb, k, cover, jsonb_build_object('message', 'secret' || repeat('x', 1501))); exception when check_violation then get stacked diagnostics det = pg_exception_detail; end; assert det not like '%secret%', 'a capsule too long got in, or the error quotes it';
  ok := false; begin perform public.seal_capsule(a, tb, k, cover || '{"message":"x"}', body); exception when check_violation then ok := true; end; assert ok, 'words can ride on the outside of the capsule';
  r := public.seal_capsule(a, tb, k, cover, body); assert not (r ->> 'new')::boolean and public.read_letter(a, (r ->> 'id')::uuid) ->> 'status' = 'locked', 'a practice capsule opens at once, or counts'; tc := (r ->> 'id')::uuid;
  assert (public.my_capsule(a, true) -> 'capsule' ->> 'id')::uuid = tc and (public.my_capsule(a) -> 'capsule' ->> 'id')::uuid = cap, 'practice and real capsules mix';
  reset role;
  foreach q in array array['update public.capsules set opens_at = ''2000-01-01''', 'update public.capsules set body = ''{}''', 'update public.capsules set sealed_at = ''2000-01-01'''] loop
    ok := false; begin execute q; exception when raise_exception then ok := true; end; assert ok, 'even the database may not: ' || q;
  end loop;
  alter table public.capsules disable trigger capsule_day; update public.capsules set opens_at = now() - interval '1 second' where id = cap; alter table public.capsules enable trigger capsule_day; -- a year goes by
  set local role service_role;
  assert public.read_letter(b, cap) ->> 'status' = 'missing', 'someone else can read the capsule'; r := public.read_letter(a, cap); assert r ->> 'status' = 'open' and r -> 'letter' ->> 'message' = 'secret words' and r -> 'media' -> pic::text ->> 'path' = 'test/capsule.jpg', 'its owner cannot read it on the day';
  assert public.my_capsule(a) -> 'capsule' ->> 'openedAt' is not null, 'nobody remembers it was opened';
  assert public.drop_capsule(b, cap) ->> 'status' = 'missing', 'someone else can throw it away'; r := public.drop_capsule(a, cap); assert r ->> 'status' = 'shredded' and r -> 'files' -> 0 ->> 'path' = 'test/capsule.jpg' and r::text not like '%secret%', 'throwing it away went wrong';
  reset role; assert public.capsules_close(2027, 'Asia/Manila') = '2026-12-31 15:00:00+00' and public.capsules_close(2027, 'America/New_York') = '2027-01-01 04:00:00+00', 'writing closes at the wrong time'; set local role service_role;
  r := public.seal_capsule(a, mb, gen_random_uuid(), cover, body); assert r ->> 'status' = case when now() < '2026-12-31 15:00:00+00' then 'sealed' else 'too_late' end, 'written after 11 PM on December 31'; if r ? 'id' then perform public.drop_capsule(a, (r ->> 'id')::uuid); end if;
  assert public.read_letter(a, cap) ->> 'status' = 'missing' and (select letter_id is null and created_at < now() - interval '4 hours' from public.media where id = pic), 'it is still there, or its photo would stay behind';
  reset role;
  assert not exists (select from unnest(array['anon', 'authenticated']) u, pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm') and has_table_privilege(u, c.oid, 'select, insert, update, delete, truncate')), 'a browser role can touch a table';
  assert not exists (select from unnest(array['anon', 'authenticated']) u, pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'S' and has_sequence_privilege(u, c.oid, 'usage, select, update')), 'a browser role can touch a sequence';
  assert not exists (select from unnest(array['anon', 'authenticated']) u, pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege(u, p.oid, 'execute')), 'a browser role can call a function';
  assert not exists (select from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity), 'a table has row security off';
  assert (select not public from storage.buckets where id = 'letters'), 'the file bucket is open';
  if to_regprocedure('public.mailbox_bytes(uuid)') is not null then -- only once supabase/later/real_sizes.sql has been run
    insert into storage.objects (bucket_id, name, metadata) values ('letters', mb::text || '/size-test-1', '{"size": 700}'), ('letters', fb::text || '/size-test-2', '{"size": 50}');
    assert public.mailbox_bytes(mb) = 700 and public.mailbox_bytes(fb) = 50 and public.media_bytes() >= 750, 'the files are not measured';
    assert (select file_size_limit = 1000000 from storage.buckets where id = 'letters'), 'files can be too big';
  end if;
  set local role anon;
  ok := false; begin perform public.read_letter(a, l2); exception when insufficient_privilege then ok := true; end; assert ok, 'a browser can call read_letter';
  ok := false; begin perform public.shred_letter(b, lf); exception when insufficient_privilege then ok := true; end; assert ok, 'a browser can shred';
  ok := false; begin perform m.id from public.mailboxes m; exception when insufficient_privilege then ok := true; end; assert ok, 'a browser can list mailboxes';
  foreach q in array array['anon', 'authenticated'] loop
    execute format('set local role %I', q);
    ok := false; begin perform t.what from public.tallies t; exception when insufficient_privilege then ok := true; end; assert ok, q || ' can read the totals';
    ok := false; begin perform public.tally(array['letter']); exception when insufficient_privilege then ok := true; end; assert ok, q || ' can add to the totals';
    ok := false; begin perform public.tally_letter(l1, 'sent', array['letter']); exception when insufficient_privilege then ok := true; end; assert ok, q || ' can count a letter';
    ok := false; begin perform public.numbers(); exception when insufficient_privilege then ok := true; end; assert ok, q || ' can read the summary';
  end loop;
  reset role;
end $$;
select 'All lock tests passed' as result;
rollback;
