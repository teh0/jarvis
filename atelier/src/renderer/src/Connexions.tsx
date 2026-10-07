import { CircleAlert } from 'lucide-react'
import { enClair, type Releve, type ProjetConnexions, type Serveur, type EtatGh } from '../../partage/types'
import CompteGitHub from './CompteGitHub'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

const MOTIF: Record<Serveur['secret'], string> = {
  'en-dur': 'en dur dans le fichier',
  argv: 'en argument — visible par ps',
  variable: '${VAR}',
  aucun: '',
}

function Puce({ s }: { s: Serveur }): React.JSX.Element {
  const souci = enClair(s)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant={souci ? 'destructive' : s.secret === 'variable' ? 'default' : 'secondary'}
          className="font-mono font-normal"
        >
          {souci && <CircleAlert />}
          {s.nom}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{MOTIF[s.secret] || s.portee}</TooltipContent>
    </Tooltip>
  )
}

function Chiffre({ n, quoi, alerte }: { n: number; quoi: string; alerte?: boolean }): React.JSX.Element {
  return (
    <Card className="min-w-44 flex-1 gap-0 py-4">
      <CardContent className="px-4">
        <CardTitle
          className={`text-[32px] font-medium tabular-nums ${alerte ? 'text-destructive' : ''}`}
        >
          {n}
        </CardTitle>
        <CardDescription className="mt-1.5 text-xs leading-snug">{quoi}</CardDescription>
      </CardContent>
    </Card>
  )
}

function Ligne({ p }: { p: ProjetConnexions }): React.JSX.Element {
  const souci = p.serveurs.some(enClair)
  const portee = [...new Set(p.serveurs.map((s) => s.portee))].join(' + ')
  const commite = p.serveurs.some((s) => s.commite === true)
  return (
    <TableRow>
      <TableCell className="w-[240px] align-top">
        <div className="mb-0.5 flex items-center gap-2">
          <span className={`size-2 shrink-0 rounded-full ${souci ? 'bg-destructive' : 'bg-primary'}`} />
          <span className="truncate text-sm font-semibold">{p.nom}</span>
        </div>
        <code className="font-mono text-[11px] text-muted-foreground">
          {portee}
          {commite && ' · commité'}
        </code>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1.5">
          {p.serveurs.map((s) => (
            <Puce key={s.nom + s.portee} s={s} />
          ))}
        </div>
      </TableCell>
    </TableRow>
  )
}

export default function Connexions({
  inv,
  gh,
  rechargerGh,
}: {
  inv: Releve
  gh: EtatGh | null
  rechargerGh: () => void
}): React.JSX.Element {
  const tous = inv.projets.flatMap((p) => p.serveurs)
  const distincts = new Set(tous.map((s) => s.nom)).size
  const nbEnClair = tous.filter(enClair).length
  const aCorriger = inv.projets.flatMap((p) =>
    p.serveurs.filter(enClair).map((s) => ({ projet: p.nom, s })),
  )

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <h1 className="text-[32px] font-medium leading-tight">Les connexions</h1>
      <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
        Quels serveurs MCP sont actifs, sur quel projet, et d&apos;où vient leur identifiant. Lu dans les{' '}
        <code className="font-mono text-[13px]">.mcp.json</code> des dépôts et dans la configuration de la
        machine.
      </p>

      <h2 className="mb-3 mt-7 text-[22px] font-medium leading-tight">Le compte GitHub</h2>
      <CompteGitHub gh={gh} recharger={rechargerGh} />

      <h2 className="mb-3 mt-8 text-[22px] font-medium leading-tight">Les serveurs MCP</h2>
      <div className="flex flex-wrap gap-3">
        <Chiffre n={inv.projets.length} quoi="projets avec au moins un serveur" />
        <Chiffre n={distincts} quoi="serveurs distincts" />
        <Chiffre n={nbEnClair} quoi="identifiants en clair" alerte={nbEnClair > 0} />
      </div>

      <Card className="mt-6 overflow-hidden py-0">
        <Table>
          <TableBody>
            {inv.projets.map((p) => (
              <Ligne key={p.chemin} p={p} />
            ))}
          </TableBody>
        </Table>
      </Card>

      {aCorriger.length > 0 && (
        <>
          <h2 className="mb-1.5 mt-8 text-[22px] font-medium leading-tight">À corriger</h2>
          <p className="mb-3.5 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
            Un identifiant écrit en clair, ou passé en argument de ligne de commande, est lisible par tout
            process de la machine avec <code className="font-mono text-[13px]">ps</code>.
          </p>
          <Card className="overflow-hidden py-0">
            <Table>
              <TableBody>
                {aCorriger.map(({ projet, s }) => (
                  <TableRow key={projet + s.nom}>
                    <TableCell className="w-[240px] text-sm font-medium">{projet}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{s.nom}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant="destructive">
                        <CircleAlert />
                        {MOTIF[s.secret]}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </>
      )}

      <p className="mt-6 font-mono text-[11px] text-muted-foreground">
        relevé le {new Date(inv.releveLe).toLocaleString('fr-FR')}
      </p>
    </div>
  )
}
