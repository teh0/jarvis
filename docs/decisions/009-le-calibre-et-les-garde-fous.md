# 009 — Le calibre d'une demande, et les garde-fous, viennent de superpowers

**Date** : 2026-10-08
**Statut** : renversée — le calibre a été retiré du code (`71fa84d`), et la méthode vient désormais du workflow branché ([011](011-les-workflows-se-branchent-par-une-fiche.md))

## Le problème

Toutes les demandes passaient par les quatre mêmes phases. Un `null` mal placé et
la refonte d'un sous-système avaient droit au même traitement, et le plan d'un
ticket d'une ligne coûtait une fenêtre entière pour conclure « change cette
ligne ».

Et nos skills disaient quoi faire sans jamais dire ce que l'agent se raconterait
pour ne pas le faire. Une consigne qu'on espère suivie n'est pas une règle.

## Ce qu'on a envisagé et écarté

**Brancher les paquets de skills existants tels quels**, avec un choix de
méthode à la création d'un ticket — « la méthode pocock », « superpowers »,
« maison ». L'idée tient : ces paquets ne sont incompatibles avec nous que parce
qu'ils rangent leurs résultats ailleurs (des issues GitHub pour l'un, des
fichiers Markdown pour l'autre), et un texte d'adaptation de trente lignes dans
le prompt système suffirait à les rediriger vers nos outils MCP — superpowers
écrit lui-même que les instructions de l'utilisateur passent avant les skills.

Écarté pour trois raisons. Superpowers enchaîne ses étapes DANS LA MÊME session,
alors que nous tenons une session par phase (un prompt système est figé au
démarrage et rejoué à la reprise). Charger quinze skills coûte des jetons sur
chaque session, même celles qui ne s'en servent pas — on a déjà mesuré ce que
coûte d'ouvrir large (voir [006](006-cout-visible.md)). Et surtout : leurs skills
font 3 888 lignes en anglais, alors que la thèse du produit est que les skills
sont du contenu qu'on relit.

## La décision

On porte la MÉCANIQUE de [obra/superpowers](https://github.com/obra/superpowers)
(MIT, © 2025 Jesse Vincent) dans nos skills. Pas le texte.

### Le calibre

Trois tailles, posées au tout premier geste de la normalisation par un outil MCP
`calibrer`, et stockées sur le ticket :

- **petit** — un comportement déjà là qu'on corrige, sans choix ouvert. **Saute
  entièrement la découpe** : `phase_done` l'envoie en implémentation.
- **moyen** — un ajout cadré sur du code lisible. Découpe courte.
- **gros** — un sous-système neuf, ou des frontières déplacées. Chemin complet.

**Le cliquet est imposé par le serveur, pas espéré** : `calibrer` REFUSE de
redescendre. On monte quand on découvre de la complexité ; chercher à rapetisser
un ticket, c'est chercher à sauter du travail.

C'est le point qui distingue notre reprise de l'original : chez eux le classement
est une consigne que l'agent s'applique à lui-même ; chez nous c'est une écriture
en base qui change le chemin du ticket.

### Les portes écrites

Chaque skill dit maintenant ce qu'une validation autorise, et ce qu'elle
n'autorise pas : « une réponse valide ce que tu viens de montrer, et rien
d'autre », « reprends à la première étape incomplète ». La porte existait dans le
code (`phase_done` refuse un livrable vide) ; elle existe désormais aussi dans le
texte que l'agent lit.

### Les tableaux de rationalisation

Chaque skill porte un tableau « ce que tu te dis / la réalité ». C'est le
dispositif le moins cher et le plus efficace de superpowers. Le contenu est le
nôtre, tiré de ce qu'on a vu rater ici.

### Le format d'étape

`decoupage` écrit maintenant, pour chaque étape : les fichiers exacts, ce qu'elle
FOURNIT aux suivantes (noms et signatures — celui qui implémente l'étape 3 ne
voit que l'étape 3), ce qu'elle consomme, et la preuve nommée. Plus deux sections
de tête : les murs recopiés mot pour mot, et ce qu'il faudra surveiller.

## Ce qu'on n'a pas pris

Le ton — `EXTREMELY-IMPORTANT`, « tu ne peux pas te justifier pour y échapper ».
Le volume : 285 lignes rien que pour leur `brainstorming`, graphe Graphviz inclus.
Leurs artefacts sur disque : nous avons la base et le serveur MCP, qui rendent
les règles opposables au lieu de les espérer.
