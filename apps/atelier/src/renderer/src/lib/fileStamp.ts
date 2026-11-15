// A page of the Mac's disk shown in the browser panel, told when it changes (main's `file:stamp`).
import { useEffect, useRef, useState } from 'react'
import { useGitWatch } from '@/lib/gitWatch'

/**
 * The stamp of a `file://` page inside a project — its file and what lies beside it, which it links (a stylesheet, an
 * image) —, read again each time the project's folder moves; empty for any other address.
 */
export function useFileStamp(project: string, url: string): string {
  const path = url.startsWith('file://') ? decodeURIComponent(url.slice('file://'.length).split(/[?#]/)[0]) : ''
  const [stamp, setStamp] = useState('')
  const at = useRef(path)
  at.current = path
  const read = (): void => {
    const p = at.current
    if (p) void window.atelier.fileStamp(p).then((s) => at.current === p && setStamp(s)).catch(() => undefined)
  }
  useEffect(() => setStamp(''), [path])
  useEffect(read, [path])
  useGitWatch(path ? project : '', read)
  return stamp
}
