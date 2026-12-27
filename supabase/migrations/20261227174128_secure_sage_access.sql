revoke all on table
  public.sources,
  public.passages,
  public.conversations,
  public.messages,
  public.processing_jobs,
  public.summaries
from anon, authenticated;

grant select, insert, delete on table public.sources to authenticated;
grant update (name) on table public.sources to authenticated;
grant select, insert, delete on table public.conversations to authenticated;
grant update (title, updated_at) on table public.conversations to authenticated;
grant select, insert, delete on table public.messages to authenticated;
grant select on table public.passages, public.processing_jobs, public.summaries to authenticated;

grant all on table
  public.sources,
  public.passages,
  public.conversations,
  public.messages,
  public.processing_jobs,
  public.summaries
to service_role;

create policy "Owners can read sources"
on public.sources for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy "Owners can create sources in their storage namespace"
on public.sources for insert
to authenticated
with check (
  (select auth.uid()) = owner_id
  and split_part(storage_path, '/', 1) = (select auth.uid())::text
  and split_part(storage_path, '/', 2) = id::text
  and cardinality(string_to_array(storage_path, '/')) >= 3
);

create policy "Owners can rename sources"
on public.sources for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "Owners can delete sources"
on public.sources for delete
to authenticated
using ((select auth.uid()) = owner_id);

create policy "Owners can read passages"
on public.passages for select
to authenticated
using (
  (select auth.uid()) = owner_id
  and exists (
    select 1
    from public.sources s
    where s.id = source_id and s.owner_id = (select auth.uid())
  )
);

create policy "Owners can read conversations"
on public.conversations for select
to authenticated
using ((select auth.uid()) = owner_id);

create policy "Owners can create conversations"
on public.conversations for insert
to authenticated
with check ((select auth.uid()) = owner_id);

create policy "Owners can update conversations"
on public.conversations for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

create policy "Owners can delete conversations"
on public.conversations for delete
to authenticated
using ((select auth.uid()) = owner_id);

create policy "Owners can read messages in their conversations"
on public.messages for select
to authenticated
using (
  (select auth.uid()) = owner_id
  and exists (
    select 1
    from public.conversations c
    where c.id = conversation_id and c.owner_id = (select auth.uid())
  )
);

create policy "Owners can add user messages to their conversations"
on public.messages for insert
to authenticated
with check (
  (select auth.uid()) = owner_id
  and role = 'user'
  and exists (
    select 1
    from public.conversations c
    where c.id = conversation_id and c.owner_id = (select auth.uid())
  )
);

create policy "Owners can delete messages in their conversations"
on public.messages for delete
to authenticated
using (
  (select auth.uid()) = owner_id
  and exists (
    select 1
    from public.conversations c
    where c.id = conversation_id and c.owner_id = (select auth.uid())
  )
);

create policy "Owners can read processing jobs"
on public.processing_jobs for select
to authenticated
using (
  (select auth.uid()) = owner_id
  and exists (
    select 1
    from public.sources s
    where s.id = source_id and s.owner_id = (select auth.uid())
  )
);

create policy "Owners can read summaries"
on public.summaries for select
to authenticated
using (
  (select auth.uid()) = owner_id
  and exists (
    select 1
    from public.sources s
    where s.id = source_id and s.owner_id = (select auth.uid())
  )
);

create policy "Users can read only their source originals"
on storage.objects for select
to authenticated
using (
  bucket_id = 'sage-originals'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.sources s
    where s.owner_id = (select auth.uid()) and s.storage_path = name
  )
);

create policy "Users can upload only their source originals"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'sage-originals'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.sources s
    where s.owner_id = (select auth.uid()) and s.storage_path = name
  )
);

create policy "Users can replace only their source originals"
on storage.objects for update
to authenticated
using (
  bucket_id = 'sage-originals'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.sources s
    where s.owner_id = (select auth.uid()) and s.storage_path = name
  )
)
with check (
  bucket_id = 'sage-originals'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and exists (
    select 1 from public.sources s
    where s.owner_id = (select auth.uid()) and s.storage_path = name
  )
);

create policy "Users can delete originals from their own namespace"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'sage-originals'
  and owner_id = (select auth.uid())::text
  and (storage.foldername(name))[1] = (select auth.uid())::text
);