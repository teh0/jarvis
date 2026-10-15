create table households (id uuid primary key, status text not null);
create table meals (id uuid primary key, household_id uuid references households);
