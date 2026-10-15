# 0001 · Riverpod for state

Status: accepted

All app state goes through Riverpod providers; no setState outside leaf widgets, no other state library.
Repositories are reached only through providers, so tests can override them.
