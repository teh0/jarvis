import { CheckCircle2, FileText, Hammer, ListChecks, ScanEye, Sparkles } from 'lucide-react'
import type { SessionPhase } from '../../shared/entities'

/**
 * Comment une phase se montre : son icône et son nom court.
 *
 * Deux écrans en ont besoin — le bloc de session, pour ses onglets, et le
 * panneau d'analyse, pour son filtre. Deux copies auraient divergé au premier
 * renommage, et une phase qui change de nom d'un panneau à l'autre se lit comme
 * deux phases différentes.
 */

/** Une icône par phase : on reconnaît l'étape avant de lire son nom. */
export const ICONES: Record<SessionPhase, typeof FileText> = {
  brut: FileText,
  plan: ListChecks,
  implement: Hammer,
  review: ScanEye,
  deploy: CheckCircle2,
  // La session du workflow branché par sa fiche : une seule, qui va de
  // l'entretien au code. Son vrai nom vient de la fiche.
  workflow: Sparkles,
}

/**
 * Le nom d'une phase, sur ses onglets et dans le suivi.
 *
 * Ils disent le TRAVAIL, là où le tableau dit l'attente : la colonne « Prêt à
 * planifier » contient des tickets qui attendent, l'onglet « Plan » porte la
 * session qui planifie. Mais « Normalisation » face à une colonne « Brut »
 * n'était pas une nuance, c'était deux noms pour une même chose.
 */
export const NOMS_PHASE: Record<SessionPhase, string> = {
  brut: 'Mise au propre',
  plan: 'Plan',
  implement: 'Implémentation',
  review: 'Relecture',
  deploy: 'Livraison',
  workflow: 'Workflow',
}
