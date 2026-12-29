create table if not exists mcp_runtime (
  id integer primary key,
  started_at timestamptz not null default now()
);

insert into mcp_runtime (id)
values (1)
on conflict (id) do nothing;

create table if not exists mcp_events (
  id text primary key,
  at timestamptz not null default now(),
  transport text not null,
  kind text not null,
  name text not null,
  ok boolean not null,
  duration_ms integer not null,
  request jsonb not null,
  response jsonb not null
);

create index if not exists mcp_events_at_idx on mcp_events (at desc);
