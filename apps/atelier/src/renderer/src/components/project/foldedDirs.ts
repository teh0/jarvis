import { useEffect, useState } from 'react'
import type { FolderFile } from './files'

/** What a folded folder holds once read: its entries, one level, and how many more beyond the cap. */
type Inside = { files: FolderFile[]; more: number }

/**
 * The folders of a tree read only when opened (an ignored `node_modules`, `dist`; main/repo.ts `folderChildren`): what
 * each holds, by its path, read again each time it is opened — a tool may have filled it meanwhile. Nothing without a
 * folder to read from.
 */
export function useFoldedDirs(cwd: string | undefined): { read: Map<string, Inside>; open: (dir: string) => void } {
  const [read, setRead] = useState<Map<string, Inside>>(new Map())
  useEffect(() => setRead(new Map()), [cwd])
  const open = (dir: string): void => {
    if (!cwd || typeof window.atelier.git?.folderChildren !== 'function') return
    void window.atelier.git
      .folderChildren(cwd, dir)
      .then((x) => setRead((m) => new Map(m).set(dir, x)))
      .catch(() => undefined)
  }
  return { read, open }
}
