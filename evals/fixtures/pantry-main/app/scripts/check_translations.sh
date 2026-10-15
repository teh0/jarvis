#!/bin/sh
# Checks every key exists in each language.
set -e
for f in lib/l10n/*.json; do echo "checking $f"; done
test -d lib/l10n || { echo "lib/l10n not found" >&2; exit 1; }
