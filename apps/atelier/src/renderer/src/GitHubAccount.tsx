import { useEffect, useState } from 'react'
import type { GhState } from '../../shared/types'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { StateLabel } from '@/components/langage/etat'
import { RowGroup, SettingsRow, EmptyRow } from '@/components/langage/reglage'

type Scope = { name: string; reason: string; required: boolean }

export default function GitHubAccount({
  gh,
  reload: reload,
}: {
  gh: GhState | null
  reload: () => void
}): React.JSX.Element {
  const [scopes, setScopes] = useState<Scope[]>([])
  const [token, setToken] = useState('')
  const [input, setInput] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reason, setReason] = useState<string | null>(null)

  useEffect(() => {
    window.atelier.ghScopes().then(setScopes)
  }, [])

  const connect = (): void => {
    setBusy(true)
    setReason(null)
    window.atelier
      .ghLogin(token)
      .then((r) => {
        if (r.ok) {
          setToken('')
          setInput(false)
          reload()
        } else setReason(r.reason ?? 'La connexion a échoué.')
      })
      .finally(() => setBusy(false))
  }

  if (!gh)
    return (
      <RowGroup>
        <EmptyRow>Vérification de GitHub…</EmptyRow>
      </RowGroup>
    )

  if (!gh.installed)
    return (
      <RowGroup>
        <SettingsRow label="GitHub CLI" description="Installe-le avec « brew install gh », puis relis le disque.">
          <StateLabel state="erreur" label="Absent" />
        </SettingsRow>
      </RowGroup>
    )

  const state = !gh.connected ? 'erreur' : gh.missing.length ? 't_attend' : 'fini'

  return (
    <RowGroup>
      <SettingsRow
        label={gh.connected ? <>Connecté en <span className="font-mono">{gh.account}</span></> : 'Aucun compte connecté'}
        description={
          gh.connected
            ? `Jeton dans ${gh.storage === 'keyring' ? 'le trousseau macOS' : gh.storage}. Tout agent qui lance gh hérite de ce compte.`
            : 'Les agents ne liront pas les issues et n’ouvriront pas de PR.'
        }
      >
        <StateLabel state={state} label={state === 'fini' ? 'Connecté' : state === 't_attend' ? 'Droits manquants' : 'Déconnecté'} />
        <Button variant="outline" size="sm" className="h-7 text-ui" onClick={() => setInput((v) => !v)}>
          {gh.connected ? 'Changer…' : 'Connecter…'}
        </Button>
      </SettingsRow>

      {scopes.map((x) => {
        const a = gh.scopes.includes(x.name)
        return (
          <SettingsRow key={x.name} label={x.name} mono description={x.reason}>
            {a ? (
              <StateLabel state="fini" label="Accordé" />
            ) : x.required ? (
              <StateLabel state="erreur" label="Manquant" />
            ) : (
              <StateLabel state="en_attente" label="Facultatif" />
            )}
          </SettingsRow>
        )
      })}

      {input && (
        <form
          className="flex flex-col gap-1.5 px-3 py-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (token.trim() && !busy) connect()
          }}
        >
          <div className="flex items-center gap-2">
            <Input
              id="jeton"
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_…  jeton personnel classique"
              aria-label="Jeton personnel"
              className="h-7 min-w-0 flex-1 font-mono text-note md:text-note"
            />
            <Button type="submit" size="sm" className="h-7 text-ui" disabled={!token.trim() || busy}>
              {busy ? 'Connexion…' : 'Connecter'}
            </Button>
          </div>
          <span className="text-note text-muted-foreground">
            Passé à gh sur son entrée standard, rangé dans le trousseau.
          </span>
          {reason && <span className="text-note text-etat-danger-texte">{reason}</span>}
        </form>
      )}
    </RowGroup>
  )
}
