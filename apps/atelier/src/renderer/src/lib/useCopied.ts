import { useEffect, useState } from 'react'

/** Something copied, then 'Copied' for a second and a half: the one copy-with-feedback of every screen. */
export function useCopied(): [boolean, (text: string) => void] {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timer)
  }, [copied])
  return [
    copied,
    (text) => {
      window.atelier.copyToClipboard(text)
      setCopied(true)
    },
  ]
}
