import { CircleAlert, Plus } from 'lucide-react'
import type { Projet, Perimetre, LienGitHub, EtatGh } from '../../partage/types'
import Logo from './Logo'
import Chemin from './Chemin'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'

function Etat({ p }: { p: Projet }): React.JSX.Element {
  const { branche, sale, derriere, devant } = p.git
  const bouts = [
    devant ? `${devant} devant` : null,
    derriere ? `${derriere} derrière` : null,
    sale ? `${sale} modifié${sale > 1 ? 's' : ''}` : null,
  ].filter(Boolean) as string[]
  return (
    <span className="flex flex-wrap gap-1.5">
      <Badge variant="secondary" className="font-mono font-normal">
        {branche}
      </Badge>
      {bouts.map((b) => (
        <Badge key={b} variant="outline" className="font-mono font-normal">
          {b}
        </Badge>
      ))}
    </span>
  )
}

function Lien({ l }: { l: LienGitHub | undefined }): React.JSX.Element {
  if (!l) return <span className="font-mono text-[13px] text-muted-foreground">vérification…</span>

  if (!l.accessible)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="destructive">
            <CircleAlert />
            injoignable
          </Badge>
        </TooltipTrigger>
        <TooltipContent>{l.motif ?? 'Dépôt injoignable'}</TooltipContent>
      </Tooltip>
    )

  const soucis = [
    l.archive ? 'archivé' : null,
    l.issuesActives === false ? 'issues désactivées' : null,
  ].filter(Boolean) as string[]

  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
        {l.issuesOuvertes} issue{(l.issuesOuvertes ?? 0) > 1 ? 's' : ''}
        {l.prOuvertes ? ` · ${l.prOuvertes} PR` : ''}
      </span>
      {l.prive && <Badge variant="secondary">privé</Badge>}
      {soucis.map((m) => (
        <Badge key={m} variant="destructive">
          {m}
        </Badge>
      ))}
    </span>
  )
}

function Ligne({ s, depot }: { s: Perimetre; depot: string }): React.JSX.Element {
  return (
    <div className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 ${s.bibliotheque ? 'opacity-60' : ''}`}>
      <Chemin chemin={depot + (s.chemin === '.' ? '' : '/' + s.chemin.replace(/\/$/, ''))} libelle={s.chemin} />
      <span className="flex items-center gap-2 text-[13px]">
        <Logo stack={s.stack} />
        {s.stack}
      </span>
      {s.skill !== '—' &&
        (s.skillInstalle ? (
          <code className="font-mono text-xs text-muted-foreground">{s.skill}</code>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <Badge variant="destructive" className="font-mono font-normal">
                <CircleAlert />
                {s.skill} manquant
              </Badge>
            </TooltipTrigger>
            <TooltipContent>
              Ce skill n&apos;est posé nulle part sur cette machine : un agent ne pourra pas le charger.
            </TooltipContent>
          </Tooltip>
        ))}
      <span className="font-mono text-[11px] text-muted-foreground">d&apos;après {s.preuve}</span>
      {s.bibliotheque && (
        <Badge variant="outline">bibliothèque — un ticket la touche, il ne la vise pas</Badge>
      )}
    </div>
  )
}

export default function Projets({
  projets,
  ouvrirAjout,
  retirer,
  liens,
  gh,
}: {
  projets: Projet[]
  ouvrirAjout: () => void
  retirer: (chemin: string) => void
  liens: Map<string, LienGitHub>
  gh: EtatGh | null
}): React.JSX.Element {
  const perimetres = projets.reduce((n, p) => n + p.perimetres.length, 0)

  if (projets.length === 0)
    return (
      <div className="mx-auto flex h-full max-w-[560px] flex-col justify-center px-8">
        <h1 className="text-[30px] font-medium leading-tight">Aucun projet pour l&apos;instant</h1>
        <p className="mt-3.5 max-w-[54ch] text-[15px] leading-relaxed text-muted-foreground">
          Un projet, c&apos;est un dépôt GitHub et son dossier sur cette machine. Les tickets viendront des
          issues du dépôt, le travail se fera dans le dossier.
        </p>
        <Button size="lg" onClick={ouvrirAjout} className="mt-7 w-fit">
          <Plus />
          Ajouter mon premier projet
        </Button>
      </div>
    )

  return (
    <div className="mx-auto max-w-5xl px-8 py-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[32px] font-medium leading-tight">Les projets</h1>
          <p className="mt-2 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">
            {projets.length} projet{projets.length > 1 ? 's' : ''}, {perimetres} périmètre
            {perimetres > 1 ? 's' : ''}. Les périmètres sont lus sur le disque, pas saisis : chaque verdict
            nomme le fichier qui l&apos;a produit.
          </p>
        </div>
        <Button onClick={ouvrirAjout}>
          <Plus />
          Ajouter un projet
        </Button>
      </div>

      {gh && (!gh.installe || !gh.connecte) && (
        <Alert variant="destructive" className="mt-5">
          <CircleAlert />
          <AlertDescription>
            {!gh.installe
              ? "GitHub CLI n'est pas installé. Sans lui, aucun ticket ne peut être lu : installe-le avec « brew install gh »."
              : "GitHub CLI n'est pas connecté. Lance « gh auth login » : sans accès, les dépôts privés restent injoignables."}
          </AlertDescription>
        </Alert>
      )}

      <div className="mt-6 flex flex-col gap-3.5">
        {projets.map((p) => (
          <Card key={p.chemin}>
            <CardHeader>
              <CardTitle className="flex min-w-0 items-center gap-2.5 text-[17px]">
                {p.nom}
                {p.monorepo && <Badge>monorepo</Badge>}
              </CardTitle>
              <div className="col-start-2 row-span-2 row-start-1 flex items-center gap-3 self-start justify-self-end">
                <Etat p={p} />
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button variant="ghost" size="sm" onClick={() => retirer(p.chemin)}>
                      Retirer
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Retirer de l&apos;atelier — le dépôt n&apos;est pas touché</TooltipContent>
                </Tooltip>
              </div>
            </CardHeader>

            <CardContent>
              <dl className="flex flex-wrap gap-x-10 gap-y-2.5">
                <div className="min-w-0">
                  <dt className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                    Dépôt
                  </dt>
                  <dd className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-[13px]">{p.slug}</span>
                    <Lien l={liens.get(p.slug)} />
                  </dd>
                </div>
                <div className="min-w-0">
                  <dt className="mb-1 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                    Local
                  </dt>
                  <dd>
                    <Chemin chemin={p.chemin} />
                  </dd>
                </div>
              </dl>

              {p.perimetres.length > 0 && (
                <>
                  <Separator className="my-5" />
                  <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.07em] text-muted-foreground">
                    Périmètres
                  </div>
                  <div className="flex flex-col gap-2.5">
                    {p.perimetres.map((s) => (
                      <Ligne key={s.chemin} s={s} depot={p.chemin} />
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
