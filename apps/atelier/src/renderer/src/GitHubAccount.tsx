import { useEffect, useState } from 'react'
import type { GhState } from '../../shared/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Etat } from '@/components/langage/etat'
import { Cadre, LigneReglage, LigneVide } from '@/components/langage/reglage'

type Scope = { name: string; pourquoi: string; requis: boolean }

export default function GitHubAccount({
  gh,
  recharger,
}: {
  gh: GhState | null
  recharger: () => void
}): React.JSX.Element {
  const [scopes, setScopes] = useState<Scope[]>([])
  const [jeton, setJeton] = useState('')
  const [input, setSaisie] = useState(false)
  const [busy, setOccupe] = useState(false)
  const [reason, setMotif] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.ghScopes().then(setScopes)
  }, [])

  const connecter = (): void => {
    setOccupe(true)
    setMotif(null)
    window.atelier
      .ghLogin(jeton)
      .then((r) => {
        if (r.ok) {
          setJeton('')
          setSaisie(false)
          recharger()
        } else setMotif(r.reason ?? 'La connexion a échoué.')
      })
      .finally(() => setOccupe(false))
  }

  if (!gh)
    return (
      <Cadre>
        <LigneVide>Vérification de GitHub…</LigneVide>
      </Cadre>
    )

  if (!gh.installed)
    return (
      <Cadre>
        <LigneReglage libelle="GitHub CLI" description="Installe-le avec « brew install gh », puis relis le disque.">
          <Etat etat="erreur" libelle="Absent" />
        </LigneReglage>
      </Cadre>
    )

  const etat = !gh.connected ? 'erreur' : gh.missing.length ? 't_attend' : 'fini'

  return (
    <Cadre>
      <LigneReglage
        libelle={gh.connected ? <>Connecté en <span className="font-mono">{gh.account}</span></> : 'Aucun compte connecté'}
        description={
          gh.connected
            ? `Jeton dans ${gh.storage === 'keyring' ? 'le trousseau macOS' : gh.storage}. Tout agent qui lance gh hérite de ce compte.`
            : 'Les agents ne liront pas les issues et n’ouvriront pas de PR.'
        }
      >
        <Etat etat={etat} libelle={etat === 'fini' ? 'Connecté' : etat === 't_attend' ? 'Droits manquants' : 'Déconnecté'} />
        <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => setSaisie((v) => !v)}>
          {gh.connected ? 'Changer…' : 'Connecter…'}
        </Button>
      </LigneReglage>

      {scopes.map((x) => {
        const a = gh.scopes.includes(x.name)
        return (
          <LigneReglage key={x.name} libelle={x.name} mono description={x.pourquoi}>
            {a ? (
              <Etat etat="fini" libelle="Accordé" />
            ) : x.requis ? (
              <Etat etat="erreur" libelle="Manquant" />
            ) : (
              <Etat etat="en_attente" libelle="Facultatif" />
            )}
          </LigneReglage>
        )
      })}

      {input && (
        <form
          className="flex flex-col gap-1.5 px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (jeton.trim() && !busy) connecter()
          }}
        >
          <div className="flex items-center gap-2">
            <Input
              id="jeton"
              type="password"
              value={jeton}
              onChange={(e) => setJeton(e.target.value)}
              placeholder="ghp_…  jeton personnel classique"
              aria-label="Jeton personnel"
              className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
            />
            <Button type="submit" size="sm" className="h-7 text-ui" disabled={!jeton.trim() || busy}>
              {busy ? 'Connexion…' : 'Connecter'}
            </Button>
          </div>
          <span className="text-note text-muted-foreground">
            Passé à gh sur son entrée standard, rangé dans le trousseau.
          </span>
          {reason && <span className="text-note text-etat-danger-texte">{reason}</span>}
        </form>
      )}
    </Cadre>
  )
}
