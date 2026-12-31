-- CampusLive durable records. Only the storage function may access these rows.
create table public.campus_records (
  key text primary key check (length(key) between 1 and 128 and key like 'campus:%'),
  etag uuid not null,
  data jsonb not null check (jsonb_typeof(data)='object'),
  written_at timestamptz not null default now()
);
alter table public.campus_records enable row level security;
revoke all on table public.campus_records from public,anon,authenticated,service_role;
grant select,insert,update on table public.campus_records to service_role;
