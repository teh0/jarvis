import { cn } from 'cn'

/**
 * Le vocabulaire FERMÉ des états de l'atelier. Un état = une icône + un mot +
 * un ton, jamais la couleur seule (Primer StateLabel, Geist StatusDot). Voir
 * docs/design/langage.md, « États ».
 *
 * Deux familles qui partagent le même dessin :
 * - l'état de GESTION d'un ticket (décision 010) : à faire, en cours,
 *   t'attend, à vérifier ;
 * - l'état d'une SESSION, d'une étape ou d'un agent, calqué sur les six états
 *   de session de Linear : en attente, actif, t'attend, erreur, fini, arrêté.
 *
 * Ajouter un état ici est une décision de langage, pas un détail d'écran.
 */
export type StateName =
  | 'a_faire'
  | 'en_cours'
  | 't_attend'
  | 'a_verifier'
  | 'en_attente'
  | 'actif'
  | 'erreur'
  | 'fini'
  | 'arrete'

type Tone = 'neutre' | 'actif' | 'attention' | 'succes' | 'danger'
type Shape = 'pointille' | 'moitie' | 'trois_quarts' | 'tourne' | 'alerte' | 'coche' | 'croix' | 'barre'

export const STATES: Record<StateName, { word: string; tone: Tone; shape: Shape }> = {
  a_faire: { word: 'À faire', tone: 'neutre', shape: 'pointille' },
  en_cours: { word: 'En cours', tone: 'actif', shape: 'moitie' },
  t_attend: { word: "T'attend", tone: 'attention', shape: 'alerte' },
  a_verifier: { word: 'À vérifier', tone: 'succes', shape: 'trois_quarts' },
  en_attente: { word: 'En attente', tone: 'neutre', shape: 'pointille' },
  actif: { word: 'Actif', tone: 'actif', shape: 'tourne' },
  erreur: { word: 'Erreur', tone: 'danger', shape: 'croix' },
  fini: { word: 'Fini', tone: 'succes', shape: 'coche' },
  arrete: { word: 'Arrêté', tone: 'neutre', shape: 'barre' },
}

const ICON_TONE: Record<Tone, string> = {
  neutre: 'text-etat-neutre',
  actif: 'text-etat-actif',
  attention: 'text-etat-attention',
  succes: 'text-etat-succes',
  danger: 'text-etat-danger',
}

const TEXT_TONE: Record<Tone, string> = {
  neutre: 'text-etat-neutre-texte',
  actif: 'text-etat-actif-texte',
  attention: 'text-etat-attention-texte',
  succes: 'text-etat-succes-texte',
  danger: 'text-etat-danger-texte',
}

/**
 * L'icône d'un état, dessinée ici plutôt que prise chez Lucide : les neuf
 * partagent le même cercle de 14 px, et c'est la forme intérieure qui change.
 * On distingue ainsi les états même sans couleur (daltonisme, capture en noir
 * et blanc). Seul « actif » s'anime — Geist n'anime que ce qui travaille.
 */
export function StateIcon({
  state: state,
  size: size = 14,
  muted: muted = false,
  className,
}: {
  state: StateName
  size?: number
  /** en gris : un rappel, pas l'endroit où l'on lit l'état ni celui où l'on agit */
  muted?: boolean
  className?: string
}): React.JSX.Element {
  const { shape: forme } = STATES[state]
  const tone: Tone = muted ? 'neutre' : STATES[state].tone
  const ring = <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
  const disc = <circle cx="7" cy="7" r="6.25" fill="currentColor" />
  let inner: React.ReactNode
  switch (forme) {
    case 'pointille':
      inner = (
        <circle
          cx="7"
          cy="7"
          r="5.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeDasharray="2.2 1.95"
        />
      )
      break
    case 'moitie':
      inner = (
        <>
          {ring}
          <path d="M7 3.5 A3.5 3.5 0 0 1 7 10.5 Z" fill="currentColor" />
        </>
      )
      break
    case 'trois_quarts':
      inner = (
        <>
          {ring}
          <path d="M7 3.5 A3.5 3.5 0 1 1 3.5 7 L7 7 Z" fill="currentColor" />
        </>
      )
      break
    case 'tourne':
      inner = (
        <>
          <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
          <path d="M7 1.5 A5.5 5.5 0 0 1 12.5 7" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )
      break
    case 'alerte':
      inner = (
        <>
          {disc}
          <path d="M7 3.9 V7.6" stroke="var(--background)" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="7" cy="9.9" r="0.9" fill="var(--background)" />
        </>
      )
      break
    case 'coche':
      inner = (
        <>
          {disc}
          <path
            d="M4.4 7.2 L6.2 9 L9.7 5.2"
            fill="none"
            stroke="var(--background)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )
      break
    case 'croix':
      inner = (
        <>
          {disc}
          <path d="M5 5 L9 9 M9 5 L5 9" stroke="var(--background)" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )
      break
    case 'barre':
      inner = (
        <>
          {ring}
          <path d="M4.6 9.4 L9.4 4.6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )
      break
  }
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      aria-hidden
      className={cn('shrink-0', ICON_TONE[tone], forme === 'tourne' && 'animate-spin', className)}
    >
      {inner}
    </svg>
  )
}

/**
 * Un état : icône + mot. `mot={false}` ne garde que l'icône, avec le mot en
 * info-bulle et pour les lecteurs d'écran — à réserver aux lignes denses où le
 * mot est déjà lu ailleurs (l'en-tête d'un groupe, d'une colonne).
 *
 * `neutre` garde l'icône et le mot mais les met en gris. Une couleur d'état
 * crie à deux endroits au plus par écran : là où l'on lit l'état (l'en-tête du
 * ticket, la colonne d'une liste) et là où l'on agit (la bannière). Partout
 * ailleurs — onglets, propriétés, tentatives, dock —, l'état est un rappel :
 * même forme, même mot, en neutre (docs/design/langage.md, « Couleur »).
 */
export function StateLabel({
  state: state,
  showWord: showWord = true,
  label: label,
  large: large = false,
  ink: ink = false,
  muted: muted = false,
  className,
}: {
  state: StateName
  showWord?: boolean
  /** remplace le mot du vocabulaire, pour préciser (« Actif · 2 agents ») */
  label?: string
  /** en taille d'interface (13 px) plutôt qu'en métadonnée (12 px) */
  large?: boolean
  /** le mot à l'encre plutôt qu'au ton : un en-tête de groupe, que l'icône suffit à teinter */
  ink?: boolean
  /** en gris : un rappel de l'état, qui ne réclame rien (voir plus haut) */
  muted?: boolean
  className?: string
}): React.JSX.Element {
  const e = STATES[state]
  const text = label ?? e.word
  // Pas de fusion de classes ici : « text-ui » et « text-etat-… » se
  // ressemblent assez pour qu'un outil de fusion jette l'une pour l'autre.
  const classes = [
    'inline-flex shrink-0 items-center gap-1.5 font-medium',
    large ? 'text-ui' : 'text-note',
    ink ? 'text-foreground' : TEXT_TONE[muted ? 'neutre' : e.tone],
    className ?? '',
  ].join(' ')
  return (
    <span
      className={classes}
      title={showWord ? undefined : text}
      role={showWord ? undefined : 'img'}
      aria-label={showWord ? undefined : text}
    >
      <StateIcon state={state} muted={muted} />
      {showWord && <span>{text}</span>}
    </span>
  )
}

/**
 * L'état d'une PR sur GitHub, dit avec le vocabulaire existant plutôt qu'un
 * état de plus : ouverte, c'est du travail en cours chez les relecteurs ;
 * fusionnée, c'est fini ; fermée sans fusion, c'est arrêté.
 */
export function prStateOf(e: 'OPEN' | 'MERGED' | 'CLOSED' | ''): { state: StateName; word: string } {
  switch (e) {
    case 'MERGED':
      return { state: 'fini', word: 'Fusionnée' }
    case 'CLOSED':
      return { state: 'arrete', word: 'Fermée' }
    default:
      return { state: 'en_cours', word: 'Ouverte' }
  }
}
