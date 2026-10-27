import { mainPr, type TicketPr } from '../../../../shared/pr'

/**
 * A ticket's PR numbers: the project's own first, bare; one in another repo with its repo's name
 * (« #158 · appwin-infra#44 »), as GitHub writes it.
 */
export function PrNumbers({ prs }: { prs: readonly TicketPr[] }): React.JSX.Element {
  const main = mainPr(prs)
  const ordered = main ? [main, ...prs.filter((p) => p !== main)] : []
  return (
    <span className="font-mono" title={ordered.map((p) => p.url).join('\n')}>
      {ordered.map((p) => (p.own ? `#${p.number}` : `${p.repo.split('/').pop()}#${p.number}`)).join(' · ')}
    </span>
  )
}
