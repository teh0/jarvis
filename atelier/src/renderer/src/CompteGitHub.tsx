import { useEffect, useState } from 'react'
import type { EtatGh } from '../../partage/types'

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

  if (!gh) return <Carte><p className="text-sm text-discret">Vérification de GitHub…</p></Carte>

  if (!gh.installe)
    return (
      <Carte alerte>
        <Titre etat="absent" quoi="GitHub CLI n'est pas installé" />
        <p className="mt-2 text-[13px] leading-relaxed text-alerte-texte">
          Sans lui, aucun ticket ne peut être lu et aucun agent ne saura ouvrir une PR. Installe-le avec{' '}
          <code className="font-mono">brew install gh</code>, puis reviens.
        </p>
      </Carte>
    )

  return (
    <Carte alerte={!gh.connecte || gh.manquants.length > 0}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Titre
            etat={!gh.connecte ? 'absent' : gh.manquants.length ? 'partiel' : 'ok'}
            quoi={gh.connecte ? `Connecté en ${gh.compte}` : 'Aucun compte connecté'}
          />
          <p className="mt-1.5 text-[13px] leading-relaxed text-discret">
            {gh.connecte ? (
              <>
                Jeton rangé dans {gh.rangement === 'keyring' ? 'le trousseau macOS' : gh.rangement}.{' '}
                <strong className="font-medium text-second">
                  Tout agent qui lance gh hérite de ce compte
                </strong>{' '}
                — c'est lui qui lira les issues et ouvrira les PR.
              </>
            ) : (
              "Les agents ne pourront ni lire les issues ni ouvrir de PR tant qu'aucun compte n'est connecté."
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setSaisie((v) => !v)}
          className="min-h-9 shrink-0 rounded-bouton border border-bordure bg-surface px-3 text-[13px] font-medium text-second hover:bg-creux"
        >
          {gh.connecte ? 'Changer de compte' : 'Connecter'}
        </button>
      </div>

      {scopes.length > 0 && (
        <div className="mt-4 flex flex-col gap-2 border-t border-creux pt-3.5">
          {scopes.map((s) => {
            const a = gh.scopes.includes(s.nom)
            return (
              <div key={s.nom} className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-chip border px-2 py-1 font-mono text-[11px] leading-none ${
                    a
                      ? 'border-succes/30 bg-succes-fond text-succes-texte'
                      : s.requis
                        ? 'border-alerte-bord bg-alerte-fond text-alerte-texte'
                        : 'border-bordure bg-creux text-discret'
                  }`}
                >
                  {a ? '✓' : s.requis ? '!' : '·'} {s.nom}
                </span>
                <span className="text-[12px] text-discret">{s.pourquoi}</span>
                {!a && !s.requis && <span className="text-[11px] text-trait">facultatif</span>}
              </div>
            )
          })}
        </div>
      )}

      {saisie && (
        <div className="mt-4 border-t border-creux pt-3.5">
          <label htmlFor="jeton" className="mb-1.5 block text-[13px] font-medium">
            Jeton personnel (classique)
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id="jeton"
              type="password"
              value={jeton}
              onChange={(e) => setJeton(e.target.value)}
              placeholder="ghp_…"
              className="min-h-10 min-w-0 flex-1 rounded-bouton border border-bordure bg-surface px-3 font-mono text-[13px] outline-none focus:border-primaire"
            />
            <button
              type="button"
              disabled={!jeton.trim() || occupe}
              onClick={connecter}
              className="min-h-10 rounded-bouton bg-primaire px-4 text-[13px] font-semibold text-white disabled:opacity-40"
            >
              {occupe ? 'Connexion…' : 'Connecter'}
            </button>
          </div>
          <p className="mt-2 text-[12px] leading-relaxed text-discret">
            Le jeton est passé à <code className="font-mono">gh</code> sur son entrée standard, jamais en argument
            de ligne de commande — un argument serait lisible par <code className="font-mono">ps</code>. Il finit
            dans le trousseau, pas dans un fichier de l'atelier.
          </p>
          {motif && <p className="mt-2 text-[12px] text-alerte-texte">{motif}</p>}
        </div>
      )}
    </Carte>
  )
}

function Carte({ children, alerte }: { children: React.ReactNode; alerte?: boolean }): React.JSX.Element {
  return (
    <div
      className={`rounded-carte border bg-surface px-5 py-4 shadow-carte ${
        alerte ? 'border-alerte-bord' : 'border-bordure'
      }`}
    >
      {children}
    </div>
  )
}

function Titre({ etat, quoi }: { etat: 'ok' | 'partiel' | 'absent'; quoi: string }): React.JSX.Element {
  const teinte = etat === 'ok' ? 'bg-succes' : etat === 'partiel' ? 'bg-alerte' : 'bg-danger'
  return (
    <div className="flex items-center gap-2.5">
      <span className={`size-2 shrink-0 rounded-full ${teinte}`} />
      <h2 className="text-[15px] font-semibold">{quoi}</h2>
    </div>
  )
}
