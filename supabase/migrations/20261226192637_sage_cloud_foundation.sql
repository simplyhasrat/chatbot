create schema if not exists extensions;
create extension if not exists vector with schema extensions;

insert into storage.buckets (id, name, public, file_size_limit)
values ('sage-originals', 'sage-originals', false, 20971520)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit;

create table public.sources (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  format text not null,
  size_bytes bigint not null check (size_bytes >= 0),
  storage_path text not null unique,
  processing_status text not null default 'queued'
    check (processing_status in ('queued', 'uploading', 'extracting', 'transcribing', 'indexing', 'ready', 'failed', 'cancelled')),
  unreadable_locations text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.passages (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null,
  owner_id uuid not null,
  content text not null,
  location text not null,
  page_number integer check (page_number is null or page_number > 0),
  start_seconds double precision check (start_seconds is null or start_seconds >= 0),
  end_seconds double precision check (end_seconds is null or end_seconds >= 0),
  speaker text,
  section text,
  embedding extensions.vector(1536),
  created_at timestamptz not null default now(),
  foreign key (source_id, owner_id)
    references public.sources (id, owner_id) on delete cascade,
  check (start_seconds is null or end_seconds is null or end_seconds >= start_seconds)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New conversation',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null,
  owner_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  citations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  foreign key (conversation_id, owner_id)
    references public.conversations (id, owner_id) on delete cascade
);

create table public.processing_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null unique,
  owner_id uuid not null,
  status text not null default 'queued'
    check (status in ('queued', 'uploading', 'extracting', 'transcribing', 'indexing', 'ready', 'failed', 'cancelled')),
  completed integer not null default 0 check (completed >= 0),
  total integer not null default 1 check (total > 0 and completed <= total),
  attempts integer not null default 0 check (attempts >= 0),
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  foreign key (source_id, owner_id)
    references public.sources (id, owner_id) on delete cascade
);

create table public.summaries (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null,
  owner_id uuid not null,
  kind text not null check (kind in ('Short', 'Detailed', 'Key points', 'Chapters')),
  sections jsonb not null default '[]'::jsonb,
  overview text not null default '',
  unreadable_locations text[] not null default '{}',
  version text not null,
  cached_at timestamptz not null default now(),
  foreign key (source_id, owner_id)
    references public.sources (id, owner_id) on delete cascade,
  unique (source_id, kind)
);

create index sources_owner_created_at_idx
  on public.sources (owner_id, created_at desc);
create index passages_source_id_idx
  on public.passages (source_id);
create index passages_content_search_idx
  on public.passages using gin (to_tsvector('simple', content));
create index passages_embedding_hnsw_idx
  on public.passages using hnsw (embedding extensions.vector_cosine_ops)
  where embedding is not null;
create index conversations_owner_updated_at_idx
  on public.conversations (owner_id, updated_at desc);
create index messages_conversation_created_at_idx
  on public.messages (conversation_id, created_at);
create index processing_jobs_owner_status_idx
  on public.processing_jobs (owner_id, status, created_at);

alter table public.sources enable row level security;
alter table public.passages enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.processing_jobs enable row level security;
alter table public.summaries enable row level security;