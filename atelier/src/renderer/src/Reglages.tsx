import { useEffect, useState } from 'react'
import type { EtatGh, Editeur } from '../../partage/types'
import { STACKS } from '../../partage/stacks'
import CompteGitHub from './CompteGitHub'
import Logo from './Logo'
import Chemin from './Chemin'

type Section = 'github' | 'skills' | 'dossiers' | 'editeurs'

const SECTIONS: { id: Section; titre: string; groupe: string }[] = [
  { id: 'github', titre: 'Compte GitHub', groupe: 'Connexions' },
  { id: 'skills', titre: 'Les skills', groupe: 'Les agents' },
  { id: 'dossiers', titre: 'Où chercher les dépôts', groupe: 'La machine' },
  { id: 'editeurs', titre: 'Les éditeurs', groupe: 'La machine' },
]

export default function Reglages({
  fermer,
  gh,
  rechargerGh,
  rechargerProjets,
}: {
  fermer: () => void
  gh: EtatGh | null
  rechargerGh: () => void
  rechargerProjets: () => void
}): React.JSX.Element {
  const [section, setSection] = useState<Section>('github')
  const groupes = [...new Set(SECTIONS.map((s) => s.groupe))]

  return (
    <div className="flex h-full">
      <nav className="flex w-[232px] shrink-0 flex-col border-r border-bordure bg-surface">
        <button
          type="button"
          onClick={fermer}
          className="flex min-h-11 items-center gap-2.5 border-b border-bordure px-4 text-[13px] text-second hover:bg-creux"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M11 18l-6-6 6-6" />
          </svg>
          Retour à l'atelier
        </button>

        <div className="flex flex-col gap-5 overflow-y-auto px-3 py-4">
          {groupes.map((g) => (
            <div key={g}>
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-trait">
                {g}
              </div>
              <div className="flex flex-col gap-0.5">
                {SECTIONS.filter((s) => s.groupe === g).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSection(s.id)}
                    aria-current={s.id === section ? 'page' : undefined}
                    className={`min-h-9 rounded-bouton px-2.5 text-left text-sm ${
                      s.id === section ? 'bg-primaire-fond font-medium text-primaire' : 'text-second hover:bg-creux'
                    }`}
                  >
                    {s.titre}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </nav>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl px-8 py-7">
          {section === 'github' && (
            <Bloc titre="Compte GitHub" quoi="Les agents héritent de ce compte pour lire les issues et ouvrir les PR.">
              <CompteGitHub gh={gh} recharger={rechargerGh} />
            </Bloc>
          )}
          {section === 'skills' && <Skills />}
          {section === 'dossiers' && <Dossiers rechargerProjets={rechargerProjets} />}
          {section === 'editeurs' && <Editeurs />}
        </div>
      </div>
    </div>
  )
}

function Bloc({
  titre,
  quoi,
  children,
}: {
  titre: string
  quoi: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <>
      <h1 className="text-[28px] font-medium leading-tight">{titre}</h1>
      <p className="mb-6 mt-2 max-w-[68ch] text-sm leading-relaxed text-discret">{quoi}</p>
      {children}
    </>
  )
}

function Skills(): React.JSX.Element {
  const [poses, setPoses] = useState<{ nom: string; ou: string }[] | null>(null)
  useEffect(() => {
    window.atelier.skillsPoses().then(setPoses)
  }, [])

  const noms = new Set((poses ?? []).map((s) => s.nom))
  const parStack = Object.entries(STACKS).filter(([, f]) => f.skill !== '—')
  const manquants = parStack.filter(([, f]) => !noms.has(f.skill))

  return (
    <Bloc
      titre="Les skills"
      quoi="Un agent charge le skill de la stack sur laquelle il travaille. Un skill absent, et il travaillera sans mode d'emploi."
    >
      {manquants.length > 0 && (
        <div className="mb-5 rounded-carte border border-alerte-bord bg-alerte-fond px-4 py-3.5">
          <p className="text-[13px] font-medium text-alerte-texte">
            {manquants.length} stack{manquants.length > 1 ? 's' : ''} sans skill
          </p>
          <div className="mt-2.5 flex flex-col gap-1.5">
            {manquants.map(([stack, f]) => (
              <div key={stack} className="flex items-center gap-2.5 text-[13px] text-alerte-texte">
                <Logo stack={stack} taille={14} />
                <span>{stack}</span>
                <code className="font-mono text-xs opacity-80">{f.skill}</code>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-carte border border-bordure bg-surface shadow-carte">
        {(poses ?? []).map((s) => (
          <div key={s.nom} className="flex items-center justify-between gap-3 border-b border-creux px-4 py-2.5">
            <code className="font-mono text-[13px] text-encre">{s.nom}</code>
            <span className="text-[11px] text-discret">{s.ou}</span>
          </div>
        ))}
        {poses && poses.length === 0 && <p className="px-4 py-3 text-sm text-discret">Aucun skill posé.</p>}
        {!poses && <p className="px-4 py-3 text-sm text-discret">Lecture…</p>}
      </div>
    </Bloc>
  )
}

function Dossiers({ rechargerProjets }: { rechargerProjets: () => void }): React.JSX.Element {
  const [racines, setRacines] = useState<string[] | null>(null)
  const [ajout, setAjout] = useState('')
  useEffect(() => {
    window.atelier.racines().then(setRacines)
  }, [])

  const poser = (l: string[]): void => {
    window.atelier.poserRacines(l).then((r) => {
      setRacines(r)
      rechargerProjets()
    })
  }

  return (
    <Bloc
      titre="Où chercher les dépôts"
      quoi="Les dossiers parcourus quand tu ajoutes un projet. L'app s'arrête au premier .git d'une branche : un dépôt n'en contient pas un autre."
    >
      <div className="overflow-hidden rounded-carte border border-bordure bg-surface shadow-carte">
        {(racines ?? []).map((r) => (
          <div key={r} className="flex items-center justify-between gap-3 border-b border-creux px-4 py-2.5">
            <Chemin chemin={r} />
            <button
              type="button"
              onClick={() => poser((racines ?? []).filter((x) => x !== r))}
              className="min-h-8 rounded-bouton border border-bordure px-2.5 text-xs text-discret hover:bg-creux hover:text-second"
            >
              Retirer
            </button>
          </div>
        ))}
        {!racines && <p className="px-4 py-3 text-sm text-discret">Lecture…</p>}
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          value={ajout}
          onChange={(e) => setAjout(e.target.value)}
          placeholder="/Users/…/un-dossier"
          className="min-h-10 min-w-0 flex-1 rounded-bouton border border-bordure bg-surface px-3 font-mono text-[13px] outline-none focus:border-primaire"
        />
        <button
          type="button"
          disabled={!ajout.trim()}
          onClick={() => {
            poser([...(racines ?? []), ajout.trim()])
            setAjout('')
          }}
          className="min-h-10 rounded-bouton bg-primaire px-4 text-[13px] font-semibold text-white disabled:opacity-40"
        >
          Ajouter
        </button>
      </div>
    </Bloc>
  )
}

function Editeurs(): React.JSX.Element {
  const [liste, setListe] = useState<Editeur[] | null>(null)
  useEffect(() => {
    window.atelier.editeurs().then(setListe)
  }, [])
  return (
    <Bloc
      titre="Les éditeurs"
      quoi="Ceux trouvés sur cette machine. Ils apparaissent dans le menu d'un chemin, pour ouvrir un dossier d'un clic."
    >
      <div className="overflow-hidden rounded-carte border border-bordure bg-surface shadow-carte">
        {(liste ?? []).map((e) => (
          <div key={e.id} className="flex items-center justify-between gap-3 border-b border-creux px-4 py-2.5">
            <span className="text-[13px] font-medium">{e.nom}</span>
            <span className="font-mono text-[11px] text-discret">{e.chemin.replace('/Applications/', '')}</span>
          </div>
        ))}
        {liste && liste.length === 0 && (
          <p className="px-4 py-3 text-sm text-discret">Aucun éditeur connu n'est installé.</p>
        )}
        {!liste && <p className="px-4 py-3 text-sm text-discret">Lecture…</p>}
      </div>
    </Bloc>
  )
}
