# The tasks

Read twice: by the person, at a glance, and by `implement`, which gives each task to a fresh session.
Ask of each task: *what will I see working?* No answer, it's a layer: cut again. A task ends at the
branch: a check that needs the code deployed is no task, it goes under « Once it ships ». A refactor that
makes the change easy comes first, alone, changing no behaviour. A wide mechanical change goes
new-beside-old, callers in batches, old removed. Each task fits one fresh session.

````markdown
### Task N: <what works when it's done, in a few words — the product's, readable by the person: no file, queue or field name>

**You'll see:** <what a person sees working, in one sentence>
**Blocked by:** <Task M>, or none

- [ ] <a behaviour, checkable by looking>
- [ ] <another, if any: the empty case, the limit>
- [ ] Committed

**For the builder**
- Files: `path/to/file` (change: `functionName`), `path/to/test` (create)
- Uses / Gives: <exact names and signatures shared with another task>   (only when there are)
- Test: <the test code, whole, with exact values>
- Run: `<command>` → <what passing prints>; `<analyzer>` → nothing new
````

Keep these forms whatever the language: the app reads them. The boxes are this task's « Done when »
lines, each in exactly one task, plus `Committed` — never a step of the method (red, green). The test
is the one code the plan writes; for a bug, point to the red test in the tree. The body is the
builder's, unless it's an algorithm the test doesn't pin or wording the ticket fixes. A box that
decides nothing (« handle edge cases ») is a hole.

Read the plan once beside the ticket and fix it in place: names and signatures match across tasks
and the code; each step lets the builder write one reasonable thing.

| The thought | The reality |
|---|---|
| "The test names are enough" | Then the builder decides the values. Write the test. |
| "Server, then route, then screen: the natural order" | Nothing to see until the last. One slice through all three. |
