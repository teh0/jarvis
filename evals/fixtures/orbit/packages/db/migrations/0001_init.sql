create table studio (id uuid primary key, name text not null);
create table app (id uuid primary key, studio_id uuid references studio(id), name text not null);
