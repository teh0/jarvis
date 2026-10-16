# 0001 · One schema for the dashboard and the admin

Status: accepted

`packages/db` holds the only schema. The dashboard and the admin read it through `@orbit/db`; neither
keeps its own tables.
