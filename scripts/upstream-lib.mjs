// The pure parts of scripts/upstream.mjs: reading and bumping skills/upstream.yaml, matching its globs, diffing a
// JSON rule file by rule id, reading a skill's upstream.md, and finding what cites a changed upstream file.
// No git and no file system here, so the test reads them on plain strings.

const LISTS = new Set(['files', 'rules', 'skills'])

/** A line without its comment: `#` at the start, or after a space (a URL or a SHA never holds « #»). */
const uncommented = (line) => line.replace(/(^|\s)#.*$/, '').trimEnd()

/**
 * The entries of skills/upstream.yaml. Only the shape that file uses: a top-level list of maps, each value a scalar,
 * an inline `[]`, or a list of scalars one per line. A `files` item may name our skills it feeds,
 * `- path: [skill, skill]`: they land in `fileSkills`, keyed by the path.
 */
export function parseUpstream(text) {
  const entries = []
  let entry = null
  let list = null
  text.split('\n').forEach((raw, i) => {
    const line = uncommented(raw)
    if (!line.trim()) return
    const where = `skills/upstream.yaml:${i + 1}`
    let m
    if ((m = line.match(/^- (\w+):\s*(.*)$/))) {
      entry = { files: [], rules: [], skills: [], fileSkills: {} }
      entries.push(entry)
      list = null
      set(entry, m[1], m[2], where)
    } else if ((m = line.match(/^ {2}(\w+):\s*(.*)$/)) && entry) {
      list = null
      if (LISTS.has(m[1]) && m[2] === '') list = entry[m[1]] = []
      else set(entry, m[1], m[2], where)
    } else if ((m = line.match(/^ {4}- (.+?)(?::\s*\[(.*)\])?$/)) && list) {
      list.push(m[1].trim())
      if (m[2] !== undefined && list === entry.files) entry.fileSkills[m[1].trim()] = m[2].split(',').map((s) => s.trim()).filter(Boolean)
    }
    else throw new Error(`${where}: unreadable line « ${raw.trim()} »`)
  })
  for (const e of entries) for (const key of ['id', 'repo', 'read_at']) if (!e[key]) throw new Error(`skills/upstream.yaml: an entry without ${key}`)
  return entries
}

function set(entry, key, value, where) {
  if (LISTS.has(key)) {
    if (value !== '[]') throw new Error(`${where}: ${key} is a list, one item per line, or []`)
    entry[key] = []
  } else entry[key] = value.replace(/^(['"])(.*)\1$/, '$2')
}

/**
 * The same text with one entry's `read_at` and `read_on` moved; every other line, comments included, untouched.
 */
export function bumpUpstream(text, id, sha, day) {
  const lines = text.split('\n')
  const start = lines.findIndex((l) => uncommented(l) === `- id: ${id}`)
  if (start === -1) throw new Error(`no entry « ${id} » in skills/upstream.yaml`)
  let end = lines.findIndex((l, i) => i > start && /^- /.test(l))
  if (end === -1) end = lines.length
  const done = new Set()
  for (let i = start; i < end; i++) {
    const m = lines[i].match(/^ {2}(read_at|read_on):\s*\S+(.*)$/)
    if (!m) continue
    lines[i] = `  ${m[1]}: ${m[1] === 'read_at' ? sha : day}${m[2]}`
    done.add(m[1])
  }
  for (const key of ['read_at', 'read_on']) if (!done.has(key)) throw new Error(`entry « ${id} » has no ${key}`)
  return lines.join('\n')
}

/** A glob as written in `files`: `**` crosses folders, `*` and `?` stay within one. */
export function globToRegExp(glob) {
  let out = ''
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i]
    if (c === '*' && glob[i + 1] === '*') {
      i++
      if (glob[i + 1] === '/') {
        i++
        out += '(?:.*/)?'
      } else out += '.*'
    } else if (c === '*') out += '[^/]*'
    else if (c === '?') out += '[^/]'
    else out += c.replace(/[.+^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp(`^${out}$`)
}

export const matchesAny = (path, globs) => globs.some((g) => globToRegExp(g).test(path))

/** `git diff --name-status --no-renames` kept to the files read: added, changed, removed. */
export function filesChanged(nameStatus, globs) {
  const out = { added: [], changed: [], removed: [] }
  for (const line of nameStatus.split('\n')) {
    const [status, path] = line.split('\t')
    if (!path || !matchesAny(path, globs)) continue
    if (status.startsWith('A')) out.added.push(path)
    else if (status.startsWith('D')) out.removed.push(path)
    else out.changed.push(path)
  }
  return out
}

/**
 * The commits that touch a file read, from `git log --format=%x01%H --name-only`: each commit starts with \x01 and
 * its hash, its files on the lines after.
 */
export function commitsTouching(log, globs) {
  return log
    .split('\x01')
    .filter(Boolean)
    .filter((block) => block.split('\n').slice(1).some((p) => p && matchesAny(p, globs))).length
}

/** A JSON rule file (an array of objects with an `id`) before and after, by rule id. A missing side is null. */
export function diffRules(before, after) {
  const byId = (text) => {
    const rules = text == null ? [] : JSON.parse(text)
    if (!Array.isArray(rules)) throw new Error('a rule file is an array of rules')
    return new Map(rules.map((r) => [r.id, JSON.stringify(r)]))
  }
  const was = byId(before)
  const is = byId(after)
  return {
    added: [...is.keys()].filter((id) => !was.has(id)),
    changed: [...is.keys()].filter((id) => was.has(id) && was.get(id) !== is.get(id)),
    removed: [...was.keys()].filter((id) => !is.has(id)),
  }
}

/**
 * The rows of a skill's upstream.md: its table whose header names « Upstream ». Columns, by header: our rule or
 * section, upstream id, file, upstream rule or section. A file without such a table gives no rows.
 */
export function parseMapping(text) {
  const rows = []
  let columns = null
  for (const line of text.split('\n')) {
    if (!line.trim().startsWith('|')) {
      columns = null
      continue
    }
    const cells = line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
    if (!columns) {
      const lower = cells.map((c) => c.toLowerCase())
      const at = (word) => lower.findIndex((c, i) => i > 0 && c.includes(word))
      if (at('upstream') !== -1 && at('file') !== -1) columns = { ours: 0, upstream: at('upstream'), file: at('file'), rule: at('rule') }
      continue
    }
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue
    const plain = (s) => (s ?? '').replace(/`/g, '')
    rows.push({ ours: cells[columns.ours], upstream: plain(cells[columns.upstream]), file: plain(cells[columns.file]), rule: columns.rule === -1 ? '' : cells[columns.rule] })
  }
  return rows
}

/**
 * What cites one changed upstream file: our skills fed by the `files` globs that hold it (those the globs name, else
 * all the entry's skills), and the upstream.md rows that name it. `sources` maps a skill to its rows.
 */
export function citing(entry, path, sources) {
  const rows = Object.entries(sources).flatMap(([skill, list]) =>
    list.filter((r) => r.upstream === entry.id && r.file && matchesAny(path, [r.file])).map((r) => ({ skill, ...r })),
  )
  const globs = entry.files.filter((g) => matchesAny(path, [g]))
  const named = globs.filter((g) => entry.fileSkills?.[g]).flatMap((g) => entry.fileSkills[g])
  const skills = !globs.length ? [] : named.length ? [...new Set(named)] : entry.skills
  return { skills, rows }
}
