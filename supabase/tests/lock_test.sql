-- Proves the midnight lock. Runs inside a transaction and leaves nothing behind.
-- In Supabase: paste into the SQL editor and run. "All lock tests passed" means it works.
begin;
insert into auth.users (id) values ('00000000-0000-4000-8000-00000000000a'), ('00000000-0000-4000-8000-00000000000b');
do $$
declare a uuid := '00000000-0000-4000-8000-00000000000a'; b uuid := '00000000-0000-4000-8000-00000000000b'; k uuid := gen_random_uuid(); mb uuid; tb uuid; pic uuid; l1 uuid; l2 uuid; r jsonb; ok boolean;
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
  set local role anon;
  ok := false; begin perform public.read_letter(a, l2); exception when insufficient_privilege then ok := true; end; assert ok, 'a browser can call read_letter';
  ok := false; begin perform m.id from public.mailboxes m; exception when insufficient_privilege then ok := true; end; assert ok, 'a browser can list mailboxes';
  reset role;
end $$;
select 'All lock tests passed' as result;
rollback;
