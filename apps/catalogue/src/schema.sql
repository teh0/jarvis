-- The catalogue: an app, its analyses (one per pass on a phone), their screens and their grids.
-- Run at every start: every statement is idempotent.

create table if not exists apps (
  id serial primary key,
  store text not null default 'app-store',
  store_id text not null,
  bundle_id text,
  name text not null,
  seller text,
  category text,
  url text,
  icon_url text,
  rating numeric,
  ratings integer,
  lookup jsonb,
  updated_at timestamptz not null default now(),
  unique (store, store_id)
);

create table if not exists analyses (
  id serial primary key,
  app_id integer not null references apps (id) on delete cascade,
  version text,
  country text,
  device text,
  captured_at date,
  market text,
  by_login text not null,
  created_at timestamptz not null default now()
);

create table if not exists screens (
  id serial primary key,
  analysis_id integer not null references analyses (id) on delete cascade,
  flow text not null,
  position integer not null,
  file text not null,
  object_key text not null,
  unique (analysis_id, file)
);

create table if not exists grids (
  id serial primary key,
  analysis_id integer not null references analyses (id) on delete cascade,
  kind text not null check (kind in ('onboarding', 'paywall')),
  position integer not null default 0,
  fields jsonb not null,
  summary jsonb,
  tags text[] not null default '{}'
);

create index if not exists grids_tags on grids using gin (tags);
create index if not exists analyses_app on analyses (app_id, captured_at desc);
