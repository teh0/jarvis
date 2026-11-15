/**
 * A grid's tags: one `field:value` per value seen, so the catalogue filters on any field of the grids
 * (`trial:none`, `close:delayed`, `social_proof:testimonial`) without a column per field. Derived from the
 * fields as written by the analysis skills; nothing is kept for `unknown`, which is not a value.
 */
const slug = (v) => String(v).trim().toLowerCase().replace(/\s+/g, '-')

export function tagsOf(fields) {
  const tags = new Set()
  for (const [key, field] of Object.entries(fields ?? {})) {
    const value = field && typeof field === 'object' && 'value' in field ? field.value : field
    if (value === 'unknown' || value === null || value === undefined) continue
    const add = (v) => tags.add(`${key}:${slug(v)}`)
    if (typeof value === 'string' || typeof value === 'boolean') add(value)
    else if (typeof value === 'number') add(field.band ?? value)
    else if (Array.isArray(value)) {
      if (value.length === 0) add('none')
      for (const v of value) if (typeof v === 'string') add(v)
    } else if (typeof value === 'object') {
      add('yes')
      for (const v of Object.values(value)) if (Array.isArray(v)) for (const s of v) if (typeof s === 'string') add(s)
    }
  }
  return [...tags].sort()
}
