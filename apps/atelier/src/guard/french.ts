// Telling French from English, for the guard: in names (a lexicon of French words checked by hand) and in sentences
// (stop words and accents). Taken from the hygiene audit's scripts (.scratch/hygiene/fr.cjs and fr2.cjs).

/**
 * French words found in Jarvis's names, without accents, as they are written in code. Words that are also plain
 * English (mission, message, agent, session, case, fine…) are left out: they would count English names.
 */
const LEXICON = new Set(
  (
    'ombre texte statut bouton encre etape jauge projet onglet onglets fenetre icone lecteur ambre demarrer haut brillant ' +
    'ecran clair liste etat actif succes survol lettre carre disque fait attente chemin ajout retrait panneau creux ' +
    'inactif vide reflet touche progres quoi controle coche lueur evaluer ajoute raison livraison ecrit faux couleur ' +
    'filet fond entree bord sortie choisie apparait visionneuse carte rangee ligne doux grise vert rouge bleu jaune ' +
    'gris noir blanc taille largeur hauteur nom valeur fichier dossier dossiers fichiers sauver ouvrir fermer suivant ' +
    'precedent retour annuler valider erreur avertissement compte comptes reglages tache taches billet cellule ' +
    'cellules moteur outil outils travail debut temps heure jour semaine mois annee nouveau nouvelle ancien vieux ' +
    'petit grand gros epais mince milieu gauche droite bas lien liens reponse demande demandes depot depots branche ' +
    // the abandoned XP desktop (« le bureau »), whose names the spec removes
    'bureau'
  ).split(' '),
)

/** The French words of a name: `statutOf` → statut, `bureau-onglet` → bureau, onglet. */
export function frenchWordsOf(name: string): string[] {
  return name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[\s_\-$0-9./]+/)
    .filter((w) => LEXICON.has(w))
}

const STOP = new Set(
  (
    'le la les des du un une est sont pour pas avec dans qui que sur au aux et ne ce cette ces son sa ses mais ou on je ' +
    'tu il elle nous vous plus tout tous toute être fait sans comme quand où déjà rien jamais encore très ça cela leur ' +
    'leurs y en se si mon ma mes ton ta ici là puis donc car entre chez après avant aussi même'
  ).split(' '),
)
const ACCENT = /[éèêëàâùûçôîïœÉÈÀÇ]/g

/** Whether a sentence reads as French: an accent and a stop word, two accents, or many stop words. */
export function isFrenchSentence(text: string): boolean {
  const words = text.toLowerCase().match(/[a-zàâçéèêëîïôûùœ']+/g) ?? []
  if (words.length === 0) return false
  let stops = 0
  for (const w of words) for (const part of w.split("'")) if (STOP.has(part)) stops++
  const accents = (text.match(ACCENT) ?? []).length
  return (accents >= 1 && stops >= 1) || (stops >= 3 && stops / words.length > 0.2) || accents >= 2
}
