/**
 * PROTOTYPE — à jeter. L'historique des livraisons, en troisième vue de la page
 * Tickets (Liste, Tableau, Livraisons), en dev seulement (ticket « L'historique
 * des livraisons », .scratch/livraison). Les livraisons sont inventées.
 *
 * Suit docs/design/langage.md : une section par livraison, la plus récente
 * d'abord, en-tête collant de 32 px sur `muted` (le motif des tentatives de
 * démo) ; ses tickets en lignes de 32 px ; puis une ligne par partie du
 * monorepo (un périmètre : app, back-office, backend), avec sa version, son
 * état et ses étapes repliables (le motif d'une session), repliées sauf sur un
 * échec.
 */
import { useState } from 'react'
import { ChevronRight, Clock } from 'lucide-react'
import type { TicketType } from '../../shared/templates'
import type { Project } from '../../shared/types'
import { Etat, IconeEtat, type NomEtat } from '@/components/langage/etat'
import { TypeTicket } from '@/components/langage/type'
import { Ident, TempsRelatif } from '@/components/langage/divers'
import { IconeProjet } from '@/components/langage/projet'
import StackLogo from './StackLogo'

type Etape = { nom: string; technique: string; etat: NomEtat; duree: string; note?: string }
/** Une partie du monorepo (un périmètre du projet) : chacune part à sa façon. */
type Partie = {
  dossier: string
  stack: string
  /** facultatif : seule une app a un numéro */
  version: string
  etat: NomEtat
  libelle: string
  duree: string
  etapes: Etape[]
  /** ce qui reste à faire à la main, une fois la partie partie */
  reste?: string
}
type Livraison = {
  id: string
  projet: string
  date: string
  titre: string
  etat: NomEtat
  libelle: string
  duree: string
  /** les parties que chaque ticket touche : déduites des fichiers de sa PR */
  tickets: { ident: string; type: TicketType; titre: string; pr: number; parties: string[] }[]
  parties: Partie[]
}

const LIVRAISONS: Livraison[] = [
  {
    id: 'l4',
    projet: 'basta',
    date: '2026-10-11T00:42:00',
    titre: 'Livraison du 11 octobre',
    etat: 'fini',
    libelle: 'Finie',
    duree: '21 min',
    tickets: [
      { ident: 'BAS-41', type: 'feature', titre: 'Partager une session avec un ami', pr: 212, parties: ['app', 'backend'] },
      { ident: 'BAS-44', type: 'bug', titre: 'Le minuteur ne repart plus après un appel', pr: 215, parties: ['app'] },
      { ident: 'BAS-39', type: 'bug', titre: 'Corriger le texte de la page Abonnement', pr: 207, parties: ['app'] },
    ],
    parties: [
      {
        dossier: 'backend',
        stack: 'Firebase',
        version: '',
        etat: 'fini',
        libelle: 'Déployé',
        duree: '3 min 10 s',
        etapes: [
          { nom: 'Migration Supabase', technique: '20261010_partage_session.sql', etat: 'fini', duree: '—', note: 'Appliquée par Theo, à la demande de l’agent.' },
          { nom: 'Déployer les functions', technique: 'npm run deploy', etat: 'fini', duree: '2 min 58 s' },
        ],
      },
      {
        dossier: 'app',
        stack: 'Flutter',
        version: '1.3.0',
        etat: 'fini',
        libelle: 'Sur TestFlight',
        duree: '17 min 48 s',
        etapes: [
          { nom: 'Numéroter la version', technique: '1.2.1 → 1.3.0', etat: 'fini', duree: '3 s' },
          { nom: 'Créer le tag', technique: 'app-v1.3.0', etat: 'fini', duree: '2 s' },
          { nom: 'Build', technique: 'codemagic · ios + android', etat: 'fini', duree: '16 min 40 s' },
          { nom: 'Publier', technique: 'TestFlight, Google Play interne', etat: 'fini', duree: '1 min 02 s' },
        ],
        reste: 'À publier à la main dans App Store Connect et la Play Console.',
      },
    ],
  },
  {
    id: 'l3',
    projet: 'basta',
    date: '2026-10-08T17:10:00',
    titre: 'Livraison du 8 octobre',
    etat: 'erreur',
    libelle: 'Échouée',
    duree: '9 min',
    tickets: [
      { ident: 'BAS-36', type: 'bug', titre: 'Écran noir du replay de session', pr: 201, parties: ['app'] },
      { ident: 'BAS-37', type: 'bug', titre: 'Retirer la demande d’avis pendant un batch', pr: 203, parties: ['app'] },
    ],
    parties: [
      {
        dossier: 'app',
        stack: 'Flutter',
        version: '1.2.1',
        etat: 'erreur',
        libelle: 'Build en échec',
        duree: '8 min 36 s',
        etapes: [
          { nom: 'Numéroter la version', technique: '1.2.0 → 1.2.1', etat: 'fini', duree: '3 s' },
          { nom: 'Créer le tag', technique: 'app-v1.2.1', etat: 'fini', duree: '2 s' },
          {
            nom: 'Build',
            technique: 'codemagic · ios',
            etat: 'erreur',
            duree: '8 min 31 s',
            note: 'pod install : AppwinCore 0.12.0 introuvable sur le dépôt de pods.',
          },
          { nom: 'Publier', technique: 'TestFlight, Google Play interne', etat: 'arrete', duree: '' },
        ],
      },
    ],
  },
  {
    id: 'l2',
    projet: 'basta',
    date: '2026-10-07T11:20:00',
    titre: 'Livraison du 7 octobre',
    etat: 'fini',
    libelle: 'Finie',
    duree: '2 min',
    tickets: [
      { ident: 'BAS-33', type: 'feature', titre: 'Onglet Conseils pour rédiger conservation et réchauffage', pr: 22, parties: ['bo'] },
    ],
    parties: [
      {
        dossier: 'bo',
        stack: 'Next.js',
        version: '',
        etat: 'fini',
        libelle: 'En ligne',
        duree: '1 min 48 s',
        etapes: [{ nom: 'Déploiement', technique: 'github actions · deploy-bo', etat: 'fini', duree: '1 min 48 s' }],
      },
    ],
  },
]

export default function PrototypeLivraisons({ projects }: { projects: Project[] }): React.JSX.Element {
  // Les étapes d'une livraison ratée sont ouvertes d'office ; un choix à la main l'emporte.
  const [ouvertes, setOuvertes] = useState<Record<string, boolean>>({})
  const chemin = (nom: string): string => projects.find((p) => p.name.toLowerCase() === nom)?.path ?? nom

  return (
    <div className="min-h-0 flex-1 overflow-auto">
      {LIVRAISONS.map((l) => {
        const features = l.tickets.filter((t) => t.type === 'feature').length
        const bugs = l.tickets.length - features
        return (
          <section key={l.id}>
            {/* L'en-tête : le projet, le nom de la livraison, son numéro, son état, ses chiffres. */}
            <div className="sticky top-0 z-10 flex h-8 items-center gap-2.5 border-b bg-muted px-4">
              <IconeProjet projet={chemin(l.projet)} nom={l.projet} taille={14} />
              <span className="text-ui font-medium">{l.titre}</span>
              <Etat etat={l.etat} libelle={l.libelle} />
              <span className="flex-1" />
              <span className="text-note text-muted-foreground">
                {features > 0 && `${features} feature${features > 1 ? 's' : ''}`}
                {features > 0 && bugs > 0 && ' · '}
                {bugs > 0 && `${bugs} bug${bugs > 1 ? 's' : ''}`}
              </span>
              <span className="flex items-center gap-1 font-mono text-note text-muted-foreground">
                <Clock className="size-3 text-trait" aria-hidden />
                {l.duree}
              </span>
              <TempsRelatif date={l.date} className="w-16 text-right" />
            </div>

            {/* Ce qui est parti : les lignes d'un ticket ; les logos disent quelles parties il touche. */}
            {l.tickets.map((t) => (
              <div
                key={t.ident}
                role="button"
                tabIndex={0}
                className="group flex h-8 items-center gap-3 border-b border-border/60 px-4 text-ui outline-none hover:bg-accent focus-visible:bg-accent"
              >
                <IconeEtat etat="fini" neutre />
                <Ident className="w-14">{t.ident}</Ident>
                <span className="flex w-[72px] shrink-0">
                  <TypeTicket type={t.type} />
                </span>
                <span className="min-w-0 flex-1 truncate">{t.titre}</span>
                <span className="flex w-28 shrink-0 items-center justify-end gap-2.5">
                  {t.parties.map((d) => {
                    const p = l.parties.find((x) => x.dossier === d)
                    return (
                      <span key={d} className="flex items-center gap-1 font-mono text-note text-muted-foreground" title={`Touche ${d}/`}>
                        {p && <StackLogo stack={p.stack} size={12} />}
                        {d}
                      </span>
                    )
                  })}
                </span>
                <span className="w-14 shrink-0 text-right font-mono text-note text-muted-foreground">#{t.pr}</span>
              </div>
            ))}

            {/* Une ligne par partie du monorepo : sa version, son état, ses étapes repliables. */}
            {l.parties.map((p) => {
              const cle = `${l.id}:${p.dossier}`
              const ouverte = ouvertes[cle] ?? p.etat === 'erreur'
              return (
                <div key={p.dossier}>
                  <button
                    type="button"
                    onClick={() => setOuvertes((o) => ({ ...o, [cle]: !ouverte }))}
                    aria-expanded={ouverte}
                    className="flex h-8 w-full items-center gap-3 border-b border-border/60 px-4 text-left text-ui outline-none hover:bg-accent focus-visible:bg-accent"
                  >
                    <ChevronRight
                      className={`size-3.5 shrink-0 text-muted-foreground transition-transform ${ouverte ? 'rotate-90' : ''}`}
                      aria-hidden
                    />
                    <StackLogo stack={p.stack} size={14} />
                    <span className="font-mono text-note">{p.dossier}</span>
                    {p.version && <Ident className="text-foreground">{p.version}</Ident>}
                    <Etat etat={p.etat} libelle={p.libelle} neutre={p.etat !== 'erreur'} />
                    {p.reste && <span className="min-w-0 truncate text-note text-muted-foreground">· {p.reste}</span>}
                    <span className="flex-1" />
                    <span className="font-mono text-note text-muted-foreground">
                      {p.etapes.filter((e) => e.etat === 'fini').length}/{p.etapes.length}
                    </span>
                    <span className="w-24 text-right font-mono text-note text-muted-foreground">{p.duree}</span>
                  </button>
                  {ouverte &&
                    p.etapes.map((e) => (
                      <div key={e.nom} className="border-b border-border/60 pl-[68px] pr-4">
                        <div className="flex h-8 items-center gap-3 text-ui">
                          <IconeEtat etat={e.etat} neutre={e.etat !== 'erreur'} />
                          <span className={e.etat === 'arrete' ? 'text-muted-foreground' : ''}>{e.nom}</span>
                          <span className="truncate font-mono text-note text-muted-foreground">{e.technique}</span>
                          <span className="flex-1" />
                          <span className="w-24 text-right font-mono text-note text-muted-foreground">{e.duree}</span>
                        </div>
                        {e.note && <p className="-mt-1 pb-2 pl-[26px] text-note text-muted-foreground">{e.note}</p>}
                      </div>
                    ))}
                </div>
              )
            })}
          </section>
        )
      })}
    </div>
  )
}
