begin;
select no_plan();

insert into auth.users (id, email)
values
  ('11111111-1111-1111-1111-111111111111', 'sage-owner-a@example.invalid'),
  ('22222222-2222-2222-2222-222222222222', 'sage-owner-b@example.invalid');

insert into public.sources (id, owner_id, name, format, size_bytes, storage_path)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'Owner A.pdf', 'pdf', 100,
   '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1/original.pdf'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '22222222-2222-2222-2222-222222222222', 'Owner B.pdf', 'pdf', 100,
   '22222222-2222-2222-2222-222222222222/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1/original.pdf'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2', '11111111-1111-1111-1111-111111111111', 'Owner A upload slot', 'pdf', 0,
   '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2/upload.pdf');

insert into public.conversations (id, owner_id, title)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3', '11111111-1111-1111-1111-111111111111', 'Owner A chat'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb3', '22222222-2222-2222-2222-222222222222', 'Owner B chat');

insert into public.messages (id, conversation_id, owner_id, role, content)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa4', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3', '11111111-1111-1111-1111-111111111111', 'assistant', 'A answer'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb4', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb3', '22222222-2222-2222-2222-222222222222', 'assistant', 'B answer');

insert into public.passages (id, source_id, owner_id, content, location)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa5', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'A passage', 'Page 1'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb5', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '22222222-2222-2222-2222-222222222222', 'B passage', 'Page 1');

insert into public.processing_jobs (id, source_id, owner_id)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa6', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb6', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '22222222-2222-2222-2222-222222222222');

insert into public.summaries (id, source_id, owner_id, kind, version)
values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa7', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'Short', 'test'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb7', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1', '22222222-2222-2222-2222-222222222222', 'Short', 'test');

insert into storage.objects (bucket_id, name, owner, owner_id)
values
  ('sage-originals', '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1/original.pdf',
   '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111'),
  ('sage-originals', '22222222-2222-2222-2222-222222222222/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1/original.pdf',
   '22222222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222');

select ok(
  not has_table_privilege('anon', 'public.sources', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.passages', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.conversations', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.messages', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.processing_jobs', 'select,insert,update,delete')
  and not has_table_privilege('anon', 'public.summaries', 'select,insert,update,delete'),
  'anon has no data-table privileges'
);

set local role anon;
select throws_ok($$select * from public.sources$$, '42501', null, 'anon cannot read sources');
select is_empty($$select name from storage.objects where bucket_id = 'sage-originals'$$, 'anon cannot list originals');
set local role authenticated;

set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select results_eq(
  $$select name from public.sources order by name$$,
  array['Owner A upload slot', 'Owner A.pdf']::text[],
  'user A reads only their sources'
);
select is_empty(
  $$select id from public.sources where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1'$$,
  'user A cannot read user B source'
);
select results_eq(
  $$insert into public.sources (id, owner_id, name, format, size_bytes, storage_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa8', '11111111-1111-1111-1111-111111111111',
      'New source', 'txt', 10, '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa8/new.txt')
    returning id$$,
  array['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa8'::uuid],
  'user A creates a source in their namespace'
);
select throws_ok(
  $$insert into public.sources (id, owner_id, name, format, size_bytes, storage_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9', '22222222-2222-2222-2222-222222222222',
      'Foreign source', 'txt', 10, '22222222-2222-2222-2222-222222222222/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9/foreign.txt')$$,
  '42501', null, 'user A cannot create a source for user B'
);
select throws_ok(
  $$insert into public.sources (id, owner_id, name, format, size_bytes, storage_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9', '11111111-1111-1111-1111-111111111111',
      'Foreign path', 'txt', 10, '22222222-2222-2222-2222-222222222222/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9/foreign.txt')$$,
  '42501', null, 'user A cannot register a source in user B storage namespace'
);
select throws_ok(
  $$insert into public.sources (id, owner_id, name, format, size_bytes, storage_path)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9', '11111111-1111-1111-1111-111111111111',
      'Mismatched path', 'txt', 10, '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa8/wrong.txt')$$,
  '42501', null, 'user A cannot register a path under another source id'
);
select results_eq(
  $$update public.sources set name = 'Owner A renamed'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1' returning name$$,
  array['Owner A renamed']::text[],
  'user A can rename their source'
);
select throws_ok(
  $$update public.sources set owner_id = '22222222-2222-2222-2222-222222222222'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1'$$,
  '42501', null, 'user A cannot change source ownership'
);
select is_empty(
  $$delete from public.sources where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1' returning id$$,
  'user A cannot delete user B source'
);

select results_eq(
  $$select title from public.conversations$$,
  array['Owner A chat']::text[],
  'user A reads only their conversations'
);
select results_eq(
  $$insert into public.conversations (id, owner_id, title)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa8', '11111111-1111-1111-1111-111111111111', 'New chat')
    returning title$$,
  array['New chat']::text[],
  'user A can create a conversation'
);
select throws_ok(
  $$insert into public.conversations (id, owner_id, title)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9', '22222222-2222-2222-2222-222222222222', 'Foreign chat')$$,
  '42501', null, 'user A cannot create a conversation for user B'
);
select results_eq(
  $$update public.conversations set title = 'Renamed chat'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3' returning title$$,
  array['Renamed chat']::text[],
  'user A can rename their conversation'
);
select throws_ok(
  $$update public.conversations set owner_id = '22222222-2222-2222-2222-222222222222'
    where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3'$$,
  '42501', null, 'user A cannot change conversation ownership'
);

select results_eq(
  $$select content from public.messages$$,
  array['A answer']::text[],
  'user A reads only messages in their conversation'
);
select results_eq(
  $$insert into public.messages (id, conversation_id, owner_id, role, content)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa8', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3',
      '11111111-1111-1111-1111-111111111111', 'user', 'Question') returning content$$,
  array['Question']::text[],
  'user A can add a user message to their conversation'
);
select throws_ok(
  $$insert into public.messages (id, conversation_id, owner_id, role, content)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa3',
      '11111111-1111-1111-1111-111111111111', 'assistant', 'Forged answer')$$,
  '42501', null, 'user A cannot insert an assistant message'
);
select throws_ok(
  $$insert into public.messages (id, conversation_id, owner_id, role, content)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa9', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb3',
      '11111111-1111-1111-1111-111111111111', 'user', 'Foreign chat')$$,
  '42501', null, 'user A cannot insert a message into user B conversation'
);

select is((select count(*)::integer from public.passages), 1, 'user A reads only their passages');
select is((select count(*)::integer from public.processing_jobs), 1, 'user A reads only their processing jobs');
select is((select count(*)::integer from public.summaries), 1, 'user A reads only their summaries');
select throws_ok(
  $$insert into public.passages (source_id, owner_id, content, location)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'Forged', 'Page 1')$$,
  '42501', null, 'user A cannot insert worker-managed passages'
);
select throws_ok(
  $$update public.processing_jobs set status = 'ready'$$,
  '42501', null, 'user A cannot modify processing job state'
);
select throws_ok(
  $$insert into public.summaries (source_id, owner_id, kind, version)
    values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa1', '11111111-1111-1111-1111-111111111111', 'Detailed', 'forged')$$,
  '42501', null, 'user A cannot insert worker-managed summaries'
);

select is(
  (select count(*)::integer from storage.objects where bucket_id = 'sage-originals'),
  1,
  'user A lists only their source original'
);
select results_eq(
  $$insert into storage.objects (bucket_id, name, owner, owner_id)
    values ('sage-originals',
      '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2/upload.pdf',
      '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111')
    returning name$$,
  array['11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaa2/upload.pdf']::text[],
  'user A uploads to their registered source path'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner, owner_id)
    values ('sage-originals',
      '22222222-2222-2222-2222-222222222222/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1/foreign.pdf',
      '11111111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111')$$,
  '42501', null, 'user A cannot upload into user B namespace'
);
select is_empty(
  $$delete from storage.objects where bucket_id = 'sage-originals'
    and name = '22222222-2222-2222-2222-222222222222/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbb1/original.pdf'
    returning name$$,
  'user A cannot delete user B original'
);

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select results_eq(
  $$select name from public.sources order by name$$,
  array['Owner B.pdf']::text[],
  'user B reads only their sources'
);
select is((select count(*)::integer from public.messages), 1, 'user B reads only messages in their conversation');
select is((select count(*)::integer from storage.objects where bucket_id = 'sage-originals'), 1, 'user B lists only their source original');

select * from finish();
rollback;
