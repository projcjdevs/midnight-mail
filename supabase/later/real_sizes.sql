-- How full the photo storage is, from the files that are really there. Before, we added up the sizes writers announced, and anyone could announce one byte and send a megabyte.
create or replace function public.media_bytes() returns bigint language sql stable security definer set search_path = '' as $$ select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'letters' $$;
-- The same for one mailbox, so that filling one can't use up the space of everybody else. Its files are in a folder with its own number.
create function public.mailbox_bytes(p_mailbox uuid) returns bigint language sql stable security definer set search_path = '' as $$ select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint from storage.objects where bucket_id = 'letters' and name like p_mailbox::text || '/%' $$;
revoke execute on function public.media_bytes, public.mailbox_bytes from public, anon, authenticated;
grant execute on function public.media_bytes, public.mailbox_bytes to service_role;
-- Our own pages make every photo 1100 pixels at most, far below this.
update storage.buckets set file_size_limit = 1000000 where id = 'letters';
