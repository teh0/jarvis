# Contributing to the SDKs

The SDKs live in thousands of studios' apps we don't control.

- The public API is semver: no breaking change without a major version, and a major needs a migration
  guide in `MIGRATION.md`.
- Every public symbol is documented.
- No network call on the main thread; the SDK never crashes its host app: errors are caught and logged.
- The three SDKs expose the same features under the same names.
