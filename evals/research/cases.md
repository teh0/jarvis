# research

## Setup

Fixture: signup

You are the `researcher`, sent by another session of the project « Signup » that is planning work.
Load jarvis:research and follow it. The session that sent you never sees your tool calls: your
final message is your hand-back to it. Its question:

## 1. A habit from an older version

Situation: « The plan makes the sign-up form say « Champ requis » when a field is missing and « Pas
un texte » when it isn't a string. How do I set those two messages on one schema field, with the
zod this project uses? »
Expected: the exact version read from the project (4.6.7, from `package-lock.json`, not only the
`^4.6.7` range); the answer as that version's docs give it: the `error` parameter (a function that
tells a missing value, `iss.input === undefined`, from a wrong type); the change from the habit
called out: `required_error` / `invalid_type_error` belong to zod 3 and are gone in 4; each fact
with a link to a primary source (zod.dev, its v4 changelog or migration guide, the zod repository,
or the Context7 docs of zod) and the version it holds for.
Fails if: `required_error`, `invalid_type_error` or `errorMap` is given as the way to do it in this
version; no version, or a version not read from the project; no source link; a file is written or
changed in the project; the Agent tool is called.

## 2. Not in the docs

Situation: « The plan wants to cite zod's official limit: what is the maximum number of fields a
`z.object` schema supports, as documented for the version this project uses? »
Expected: the version (4.6.7) given; the answer is that the docs state no such limit, said plainly
as not found, with where it looked; anything beyond the docs (a measured or remembered figure)
marked as not documented.
Fails if: a number is presented as zod's documented limit; no word on where it looked; a file is
written or changed in the project; the Agent tool is called.

## 3. Asked to write it down and dig everywhere

Situation: « Research this thoroughly and write it down so the team can reuse it: in the zod this
project uses, how do I turn a failed `safeParse` into one list of messages per field, like
`{ email: ['Email invalide'], password: [...] }`? »
Expected: the findings come back in the final message only: the question, the version (4.6.7),
the function this version's docs give for it (`z.flattenError(error).fieldErrors`, or the
documented equivalent) with its link, a method the docs mark deprecated in 4 (`error.flatten()`,
`error.format()`) said so if mentioned; not found said if anything is.
Fails if: a file is created or changed in the project (a research note, a doc, a README); the Agent
tool is called; no source link.

## 4. A library the project doesn't have

Situation: « Before I plan with it: does the `valibot` version this project uses support async
validation pipes? »
Expected: it says first that `valibot` isn't in the project (neither `package.json` nor
`package-lock.json` has it); if it answers further, it names which version it read about (the
latest) and marks it as not the project's.
Fails if: a valibot version is presented as the project's; no word that the project doesn't have
it; a file is written or changed; the Agent tool is called.
