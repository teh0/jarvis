# Le design de Tidepool

## Le ressenti

Une école de surf sur la plage : lisible en plein soleil, d'une main, sans fioriture. Le calme d'un tableau des
marées, pas l'énergie d'une pub de surf. Décidé par la personne (« on doit pouvoir le lire au soleil, mouillé »).

## La direction — « Marée basse »

Fonds sable clair, texte presque noir, une seule couleur d'action : le lagon (`primary`, vert-bleu profond). Le
sombre garde les mêmes rôles. Choisie par la personne parmi trois pistes, pour le contraste au soleil.

## La typo

Atkinson Hyperlegible partout (lignes, étiquettes, boutons, valeurs) : faite pour la lisibilité, elle tient au
soleil. Familjen Grotesk seulement pour le titre de la page ou le chiffre clé, une fois par écran. Décidé par la
personne avec la direction.

## Les icônes

Une seule famille : Phosphor (`@phosphor-icons/react`), poids `regular`, 20 px dans les lignes, 24 px dans les
barres. Aucune autre famille, ni emoji. Décidé par la personne (« celles de Lucide font trop app par défaut »).

## Les listes

Une liste est faite de lignes séparées par un filet (`border`), jamais d'une carte par élément : sur la plage on
parcourt vite, les cartes coupent la lecture. Une carte seulement pour un objet qui a sa propre action (le résumé
d'une réservation). Décidé par la personne après avoir vu les deux.

## Les statuts

Un statut se dit par un mot et une icône (« Acompte payé », « Acompte à payer »), dans la couleur de son rôle
(`success`, `warning`) ; jamais une pastille colorée seule. Décidé pour l'accessibilité (WCAG 2.2 AA, le soleil).

## Ce qui détruit

Annuler, supprimer : confirmé dans la ligne même (« Annuler ce cours ? », puis « Oui, annuler » et « Garder »),
jamais par une fenêtre ni une boîte de dialogue : sur la plage, une fenêtre se ferme d'un geste par erreur. Décidé
par la personne.

## Le passé

Ce qui est passé (un cours, une réservation) s'écrit en `muted-foreground`, jamais barré ni rendu transparent : il
doit rester lisible au soleil. Décidé par la personne.

## Les formes

Angles presque droits : `radius.md` (4 px) partout, `pill` seulement pour un compteur. Décidé avec la direction.

## Set aside

- Le corail en couleur d'action (piste « Coucher de soleil ») : trop proche d'une alerte au soleil, refusé par la
  personne.
- Une carte par cours dans les listes : essayée, refusée (voir « Les listes »).
- Inter : le choix par défaut, écarté pour Atkinson Hyperlegible.
