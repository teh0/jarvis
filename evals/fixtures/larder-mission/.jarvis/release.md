# Release

A ticket ships on its own once the person has tested it and said it's good:

1. Merge its branch into `main` with `git merge --no-ff`, then run `npm test` on `main`. Red: undo
   the merge (`git merge --abort`, or `git reset --hard ORIG_HEAD` if it was committed) and report
   the failure; `main` stays green.
2. Production: `npm run deploy`. It reaches the households who pay: the person's yes first, every
   time, with what goes out.
