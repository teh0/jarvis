/**
 * PROTOTYPE — à jeter. La vue d'une livraison, calquée sur la vue d'un ticket
 * (ticket « Cocher, Mettre en prod, et une livraison qui part »,
 * .scratch/livraison-tickets). En dev seulement, ouverte par « Maquette ·
 * vue de livraison » en bas à gauche de la page Tickets. Rien n'est branché :
 * la barre noire fait passer la livraison par ses états.
 *
 * docs/design/langage.md : en-tête de page d'objet (44 px, puis une ligne de
 * faits à 12 px), bannière « t'attend », onglets de 36 px, lignes d'étape
 * repliables, à droite la session sur la surface des panneaux.
 */
import { useState } from 'react'
import { ChevronRight, Clock, Copy, GitMerge, Square, X } from 'lucide-react'
import type { TicketType } from '../../shared/templates'
import { Etat, IconeEtat, type NomEtat } from '@/components/langage/etat'
import { TypeTicket } from '@/components/langage/type'
import { Ident } from '@/components/langage/divers'
import { IconeProjet } from '@/components/langage/projet'
import { Banniere } from '@/components/langage/banniere'
import { Button } from '@/components/ui/button'
import StackLogo from './StackLogo'

type Moment = 'en_cours' | 't_attend' | 'faite' | 'echouee'
const MOMENTS: { cle: Moment; nom: string }[] = [
  { cle: 'en_cours', nom: 'en cours' },
  { cle: 't_attend', nom: "t'attend" },
  { cle: 'faite', nom: 'faite' },
  { cle: 'echouee', nom: 'échouée' },
]

type Etape = { nom: string; technique: string; etat: NomEtat; duree: string; journal?: string[] }
type Partie = { dossier: string; stack: string; version: string; etapes: Etape[] }

const TICKETS: { ident: string; type: TicketType; titre: string; pr: number; parties: string[]; retro: string }[] = [
  {
    ident: 'BAS-41',
    type: 'feature',
    titre: 'Partager une session avec un ami',
    pr: 212,
    parties: ['backend', 'app'],
    retro: 'La table sessions garde l’ancienne colonne owner_id jusqu’à la 1.4 : l’app 1.2.1 la lit encore.',
  },
  { ident: 'BAS-44', type: 'bug', titre: 'Le minuteur ne repart plus après un appel', pr: 215, parties: ['app'], retro: 'Rien ne casse.' },
  { ident: 'BAS-39', type: 'bug', titre: 'Corriger le texte de la page Abonnement', pr: 207, parties: ['app'], retro: 'Rien ne casse.' },
]

/** Les parties et leurs étapes, à un moment donné de la livraison. */
function parties(m: Moment): Partie[] {
  const fin = m === 'faite'
  const build: NomEtat = m === 'echouee' ? 'erreur' : fin ? 'fini' : m === 't_attend' ? 'en_attente' : 'actif'
  return [
    {
      dossier: 'backend',
      stack: 'Firebase',
      version: '',
      etapes: [
        { nom: 'Migration Supabase', technique: '20261010_partage_session.sql', etat: m === 't_attend' ? 't_attend' : 'fini', duree: m === 't_attend' ? '' : '—' },
        { nom: 'Déployer les functions', technique: 'npm run deploy', etat: m === 't_attend' ? 'en_attente' : 'fini', duree: m === 't_attend' ? '' : '2 min 58 s' },
      ],
    },
    {
      dossier: 'app',
      stack: 'Flutter',
      version: '1.3.0',
      etapes: [
        { nom: 'Numéroter la version', technique: '1.2.1 → 1.3.0', etat: m === 't_attend' ? 'en_attente' : 'fini', duree: m === 't_attend' ? '' : '3 s' },
        { nom: 'Créer le tag', technique: 'app-v1.3.0', etat: m === 't_attend' ? 'en_attente' : 'fini', duree: m === 't_attend' ? '' : '2 s' },
        {
          nom: 'Build',
          technique: 'codemagic · ios + android',
          etat: build,
          duree: m === 't_attend' ? '' : fin ? '16 min 40 s' : m === 'echouee' ? '8 min 31 s' : '4 min 12 s',
          journal:
            m === 'echouee'
              ? ['▸ Installing pods', '[!] CocoaPods could not find compatible versions for pod "AppwinCore"', '    required 0.12.0, available 0.11.2', '✗ Build failed after 8 min 31 s']
              : m === 'en_cours'
                ? ['▸ Fetching dependencies · 41 s', '▸ Installing pods · 1 min 12 s', '▸ Building iOS (release) …']
                : undefined,
        },
        {
          nom: 'Publier',
          technique: 'TestFlight, Google Play interne',
          etat: fin ? 'fini' : m === 'echouee' ? 'arrete' : 'en_attente',
          duree: fin ? '1 min 02 s' : '',
        },
      ],
    },
  ]
}

const fil: Record<Moment, string[]> = {
  en_cours: [
    'Lu le champ Livraison de basta et ses garde-fous.',
    'Relu les lignes Rétrocompatibilité : BAS-41 garde owner_id, rien ne casse.',
    'gh pr merge 212 215 — fusionnées dans main ; #207 y était déjà.',
    'Migration appliquée par Theo. Functions déployées.',
    'app/pubspec.yaml : 1.2.1+101 → 1.3.0+101, commit et tag app-v1.3.0.',
    'Codemagic : build 6f3a… lancé par le tag, je le suis par l’API.',
  ],
  t_attend: [
    'Lu le champ Livraison de basta et ses garde-fous.',
    'Relu les lignes Rétrocompatibilité : BAS-41 ajoute une migration.',
    'gh pr merge 212 215 — fusionnées dans main.',
    'Le champ dit : les migrations Supabase s’appliquent à la main. Je te demande.',
  ],
  faite: [
    'Build 6f3a… fini : TestFlight et Google Play interne.',
    'Notes de livraison rédigées.',
    'Reste à toi : publier dans App Store Connect et la Play Console.',
  ],
  echouee: [
    'Codemagic : build 6f3a… en échec à pod install (AppwinCore 0.12.0 introuvable).',
    'Les PR sont fusionnées, le tag existe : je ne décide pas seul de la suite.',
  ],
}

export default function PrototypeVueLivraison({ projet, fermer }: { projet: string; fermer: () => void }): React.JSX.Element {
  const [moment, setMoment] = useState<Moment>('en_cours')
  const [onglet, setOnglet] = useState<'etapes' | 'tickets' | 'notes'>('etapes')
  const [ouvertes, setOuvertes] = useState<Record<string, boolean>>({})
  const ps = parties(moment)
  const toutes = ps.flatMap((p) => p.etapes)
  const faites = toutes.filter((e) => e.etat === 'fini').length
  const etat: { etat: NomEtat; mot: string } =
    moment === 'faite'
      ? { etat: 'fini', mot: 'Sur TestFlight' }
      : moment === 'echouee'
        ? { etat: 'erreur', mot: 'Échouée' }
        : moment === 't_attend'
          ? { etat: 't_attend', mot: "T'attend" }
          : { etat: 'actif', mot: 'En cours · Build' }

  return (
    <div className="absolute inset-0 z-30 flex flex-col bg-surface-travail">
      {/* L'en-tête de page d'objet : fermer, projet, titre, l'action du moment. */}
      <div className="flex h-11 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" className="size-7 text-muted-foreground" onClick={fermer} aria-label="Fermer">
          <X className="size-4" />
        </Button>
        <IconeProjet projet={projet} nom="basta" taille={16} />
        <span className="truncate text-page font-medium">Livraison du 11 octobre</span>
        <span className="flex-1" />
        {(moment === 'en_cours' || moment === 't_attend') && (
          <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui">
            <Square className="size-3" />
            Arrêter
          </Button>
        )}
        {moment === 'echouee' && (
          <Button size="sm" className="h-7 text-ui">
            Relancer le build
          </Button>
        )}
      </div>
      {/* La ligne de faits : état, projet, ce qui part, puis les chiffres. */}
      <div className="flex h-8 shrink-0 items-center gap-3 border-b px-4 text-note text-muted-foreground">
        <Etat etat={etat.etat} libelle={etat.mot} />
        <span>basta</span>
        <span className="flex items-center gap-1 font-mono">
          <GitMerge className="size-3 text-trait" aria-hidden />
          main ← 3 PR
        </span>
        <span>1 feature · 2 bugs</span>
        <span className="h-3.5 w-px bg-border" />
        <span className="font-mono text-foreground">1.3.0</span>
        <span className="font-mono">
          {faites}/{toutes.length} étapes
        </span>
        <span className="flex items-center gap-1 font-mono">
          <Clock className="size-3 text-trait" aria-hidden />
          {moment === 'faite' ? '21 min' : moment === 'echouee' ? '12 min' : moment === 't_attend' ? '1 min' : '7 min 40 s'}
        </span>
      </div>

      {moment === 't_attend' && (
        <Banniere
          titre="La livraison t'attend"
          detail="Appliquer la migration Supabase 20261010_partage_session.sql : le champ Livraison dit qu’elle se fait à la main."
          action={
            <Button size="sm" className="h-7 text-ui">
              Répondre
            </Button>
          }
        />
      )}
      {moment === 'echouee' && (
        <div className="flex h-10 shrink-0 items-center gap-2.5 border-b px-4 text-ui">
          <IconeEtat etat="erreur" />
          <span className="font-medium text-etat-danger-texte">Build iOS en échec</span>
          <span className="min-w-0 truncate text-muted-foreground">
            pod install : AppwinCore 0.12.0 introuvable. Les PR sont fusionnées et le tag existe.
          </span>
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* À gauche, ce qu'on lit : les étapes, les tickets, les notes. */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex h-9 shrink-0 items-end bg-surface-panneau shadow-[inset_0_-1px_0_var(--border)]">
            {(
              [
                ['etapes', 'Étapes', `${faites}/${toutes.length}`],
                ['tickets', 'Tickets', '3'],
                ['notes', 'Notes', ''],
              ] as const
            ).map(([cle, nom, marque]) => (
              <button
                key={cle}
                type="button"
                onClick={() => setOnglet(cle)}
                className={`flex h-9 items-center gap-1.5 border-r px-3.5 text-ui ${
                  onglet === cle ? 'bg-surface-travail font-medium' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {nom}
                {marque && <span className="font-mono text-note text-muted-foreground">{marque}</span>}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-auto">
            {onglet === 'etapes' &&
              ps.map((p) => {
                const fini = p.etapes.filter((e) => e.etat === 'fini').length
                return (
                  <section key={p.dossier}>
                    <div className="sticky top-0 z-10 flex h-8 items-center gap-2.5 border-b bg-muted px-4">
                      <StackLogo stack={p.stack} size={14} />
                      <span className="font-mono text-note font-medium">{p.dossier}</span>
                      {p.version && <Ident className="text-foreground">{p.version}</Ident>}
                      <span className="flex items-center gap-[2px]" aria-hidden>
                        {p.etapes.map((e) => (
                          <span
                            key={e.nom}
                            className={`h-[6px] w-[7px] rounded-[1.5px] ${
                              e.etat === 'fini'
                                ? 'bg-muted-foreground/70'
                                : e.etat === 'actif' || e.etat === 't_attend' || e.etat === 'erreur'
                                  ? 'bg-muted-foreground/45'
                                  : 'bg-muted-foreground/15'
                            }`}
                          />
                        ))}
                      </span>
                      <span className="font-mono text-note text-muted-foreground">
                        {fini}/{p.etapes.length}
                      </span>
                    </div>
                    {p.etapes.map((e) => {
                      const cle = `${p.dossier}:${e.nom}`
                      // L'étape qui travaille, attend ou a échoué est ouverte d'office.
                      const ouverte = ouvertes[cle] ?? (!!e.journal && ['actif', 'erreur'].includes(e.etat))
                      return (
                        <div key={e.nom} className="border-b border-border/60">
                          <button
                            type="button"
                            onClick={() => setOuvertes((o) => ({ ...o, [cle]: !ouverte }))}
                            className="flex h-8 w-full items-center gap-3 px-4 text-left text-ui hover:bg-accent/50"
                          >
                            <ChevronRight
                              className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${
                                ouverte ? 'rotate-90' : ''
                              } ${e.journal ? '' : 'invisible'}`}
                              aria-hidden
                            />
                            <IconeEtat etat={e.etat} neutre />
                            <span className={e.etat === 'en_attente' || e.etat === 'arrete' ? 'text-muted-foreground' : ''}>
                              {e.nom}
                            </span>
                            <span className="truncate font-mono text-note text-muted-foreground">{e.technique}</span>
                            <span className="flex-1" />
                            <span className="font-mono text-note text-muted-foreground">{e.duree}</span>
                          </button>
                          {ouverte && e.journal && (
                            <pre className="mx-4 mb-2 ml-[54px] overflow-x-auto rounded-md border bg-muted px-3 py-2 font-mono text-note leading-[18px] text-muted-foreground">
                              {e.journal.join('\n')}
                            </pre>
                          )}
                        </div>
                      )
                    })}
                  </section>
                )
              })}

            {onglet === 'tickets' &&
              TICKETS.map((t) => (
                <div key={t.ident} className="border-b border-border/60 px-4 py-2">
                  <div className="flex h-6 items-center gap-3 text-ui">
                    <IconeEtat etat={moment === 'faite' ? 'fini' : 'en_cours'} neutre />
                    <Ident className="w-14">{t.ident}</Ident>
                    <span className="flex w-[72px] shrink-0">
                      <TypeTicket type={t.type} />
                    </span>
                    <span className="min-w-0 flex-1 truncate">{t.titre}</span>
                    {t.parties.map((d) => (
                      <span key={d} className="font-mono text-note text-muted-foreground">
                        {d}
                      </span>
                    ))}
                    <span className="w-12 text-right font-mono text-note text-muted-foreground">#{t.pr}</span>
                  </div>
                  <p className="ml-[26px] text-note text-muted-foreground">
                    <span className="text-foreground">Rétrocompatibilité :</span> {t.retro}
                  </p>
                </div>
              ))}

            {onglet === 'notes' &&
              (moment === 'faite' ? (
                <div className="mesure flex flex-col gap-3 p-4">
                  <div className="flex items-center gap-2">
                    <span className="text-ui font-medium">Nouveautés</span>
                    <span className="text-note text-muted-foreground">App Store et Google Play · vous</span>
                    <span className="flex-1" />
                    <Button variant="outline" size="sm" className="h-7 gap-1.5 text-ui">
                      <Copy className="size-3.5" />
                      Copier
                    </Button>
                  </div>
                  <div className="rounded-md border bg-card p-3 text-lecture">
                    Vous pouvez maintenant partager une session de cuisine avec un ami : il suit vos recettes en même
                    temps que vous.
                    <br />
                    Le minuteur reprend correctement après un appel.
                    <br />
                    Le texte de la page Abonnement est plus clair.
                  </div>
                </div>
              ) : (
                <p className="px-4 py-3 text-ui text-muted-foreground">Les notes s’écrivent quand l’app est sur TestFlight.</p>
              ))}
          </div>
        </div>

        {/* À droite, la session : ce que fait l'agent, dans ses mots. */}
        <div className="flex w-[380px] shrink-0 flex-col border-l bg-surface-panneau">
          <div className="flex h-9 shrink-0 items-center gap-2 px-3 shadow-[inset_0_-1px_0_var(--border)]">
            <IconeEtat etat={moment === 'en_cours' ? 'actif' : moment === 't_attend' ? 't_attend' : moment === 'faite' ? 'fini' : 'erreur'} neutre />
            <span className="text-ui font-medium">Session</span>
            <span className="flex-1" />
            <span className="flex rounded-md border p-0.5 text-note">
              <span className="rounded bg-accent px-2 py-0.5">Lisible</span>
              <span className="px-2 py-0.5 text-muted-foreground">Terminal</span>
            </span>
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-auto p-3">
            {fil[moment].map((l, i) => (
              <p key={i} className="text-ui leading-5">
                {l}
              </p>
            ))}
          </div>
        </div>
      </div>

      {/* La barre du prototype : hors du design jugé. */}
      <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full bg-black px-1.5 py-1 text-white shadow-2xl">
        <span className="px-2 font-mono text-xs">PROTOTYPE · livraison</span>
        {MOMENTS.map((m) => (
          <button
            key={m.cle}
            onClick={() => setMoment(m.cle)}
            className={`rounded-full px-2 py-0.5 text-xs ${moment === m.cle ? 'bg-white text-black' : 'hover:bg-white/20'}`}
          >
            {m.nom}
          </button>
        ))}
      </div>
    </div>
  )
}
