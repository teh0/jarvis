import { Globe, Smartphone, SquareTerminal } from 'lucide-react'
import { t } from '../../shared/i18n'
import { RowGroup } from '@/components/design/settings'

type Part = { path: string; role: string; see: string; install: string; run: string; verify: string }

const SEE: Record<string, React.ReactNode> = {
  simulator: <Smartphone className="size-3" />,
  browser: <Globe className="size-3" />,
  terminal: <SquareTerminal className="size-3" />,
}

/** The parts, as `jarvis.yaml` says them: path, role, where the result is seen, the commands Jarvis runs. */
export default function ProjectParts({ parts }: { parts: Part[] }): React.JSX.Element {
  return (
    <RowGroup>
      {parts.map((p) => (
        <div key={p.path} className="grid grid-cols-[180px_1fr_auto] items-center gap-3 px-3 py-2">
          <div className="min-w-0">
            <div className="truncate font-mono text-note">{p.path}</div>
            <div className="mt-0.5 inline-flex items-center gap-1 text-note text-muted-foreground">
              {SEE[p.see]}
              {t(`setupView.see.${p.see as 'simulator' | 'browser' | 'terminal' | 'none'}`)}
            </div>
          </div>
          <div className="min-w-0 text-ui">{p.role}</div>
          <div className="flex gap-1.5">
            {(['install', 'run', 'verify'] as const)
              .filter((k) => p[k])
              .map((k) => (
                <span key={k} title={p[k]} className="rounded-full border px-2 font-mono text-micro text-muted-foreground">
                  {k}
                </span>
              ))}
          </div>
        </div>
      ))}
    </RowGroup>
  )
}
