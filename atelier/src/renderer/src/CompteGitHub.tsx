import { useEffect, useState } from 'react'
import { Check, CircleAlert, Minus } from 'lucide-react'
import type { EtatGh } from '../../partage/types'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'

type Scope = { nom: string; pourquoi: string; requis: boolean }

export default function CompteGitHub({
  gh,
  recharger,
}: {
  gh: EtatGh | null
  recharger: () => void
}): React.JSX.Element {
  const [scopes, setScopes] = useState<Scope[]>([])
  const [jeton, setJeton] = useState('')
  const [saisie, setSaisie] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [motif, setMotif] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.ghScopes().then(setScopes)
  }, [])

  const connecter = (): void => {
    setOccupe(true)
    setMotif(null)
    window.atelier
      .ghConnecter(jeton)
      .then((r) => {
        if (r.ok) {
          setJeton('')
          setSaisie(false)
          recharger()
        } else setMotif(r.motif ?? 'La connexion a échoué.')
      })
      .finally(() => setOccupe(false))
  }

  if (!gh)
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">Vérification de GitHub…</CardContent>
      </Card>
    )

  if (!gh.installe)
    return (
      <Alert variant="destructive">
        <CircleAlert />
        <AlertTitle>GitHub CLI n&apos;est pas installé</AlertTitle>
        <AlertDescription>
          Sans lui, aucun ticket ne peut être lu et aucun agent ne saura ouvrir une PR. Installe-le avec{' '}
          <code className="font-mono">brew install gh</code>, puis reviens.
        </AlertDescription>
      </Alert>
    )

  const etat = !gh.connecte ? 'absent' : gh.manquants.length ? 'partiel' : 'ok'
  const pastille =
    etat === 'ok' ? 'bg-[--succes]' : etat === 'partiel' ? 'bg-[--alerte]' : 'bg-destructive'

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2.5">
          <span className={`size-2 shrink-0 rounded-full ${pastille}`} />
          {gh.connecte ? `Connecté en ${gh.compte}` : 'Aucun compte connecté'}
        </CardTitle>
        <CardDescription>
          {gh.connecte ? (
            <>
              Jeton rangé dans {gh.rangement === 'keyring' ? 'le trousseau macOS' : gh.rangement}.{' '}
              <strong className="font-medium text-foreground">
                Tout agent qui lance gh hérite de ce compte
              </strong>{' '}
              — c&apos;est lui qui lira les issues et ouvrira les PR.
            </>
          ) : (
            "Les agents ne pourront ni lire les issues ni ouvrir de PR tant qu'aucun compte n'est connecté."
          )}
        </CardDescription>
        <div className="col-start-2 row-span-2 row-start-1 self-start justify-self-end">
          <Button variant="outline" size="sm" onClick={() => setSaisie((v) => !v)}>
            {gh.connecte ? 'Changer de compte' : 'Connecter'}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {scopes.length > 0 && (
          <div className="flex flex-col gap-2">
            {scopes.map((s) => {
              const a = gh.scopes.includes(s.nom)
              return (
                <div key={s.nom} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <Badge variant={a ? 'default' : s.requis ? 'destructive' : 'secondary'} className="font-mono">
                    {a ? <Check /> : s.requis ? <CircleAlert /> : <Minus />}
                    {s.nom}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{s.pourquoi}</span>
                  {!a && !s.requis && <span className="text-[11px] text-muted-foreground">facultatif</span>}
                </div>
              )
            })}
          </div>
        )}

        {saisie && (
          <>
            <Separator />
            <div className="flex flex-col gap-2">
              <Label htmlFor="jeton">Jeton personnel (classique)</Label>
              <div className="flex flex-wrap gap-2">
                <Input
                  id="jeton"
                  type="password"
                  value={jeton}
                  onChange={(e) => setJeton(e.target.value)}
                  placeholder="ghp_…"
                  className="min-w-0 flex-1 font-mono"
                />
                <Button disabled={!jeton.trim() || occupe} onClick={connecter}>
                  {occupe ? 'Connexion…' : 'Connecter'}
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Le jeton est passé à <code className="font-mono">gh</code> sur son entrée standard, jamais en
                argument de ligne de commande — un argument serait lisible par{' '}
                <code className="font-mono">ps</code>. Il finit dans le trousseau, pas dans un fichier de
                l&apos;atelier.
              </p>
              {motif && (
                <Alert variant="destructive">
                  <CircleAlert />
                  <AlertDescription>{motif}</AlertDescription>
                </Alert>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  )
}
