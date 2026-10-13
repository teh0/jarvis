# 017 · Le parcours : une session par étape, une boucle qui lit le ticket

> **Remplacée** par [021](021-une-session-par-ticket.md) puis [023](023-la-session-porte-le-ticket.md) : plus de `chain.yaml`, la session se pilote seule.

**Adoptée.** 2026-10-12, en partie remplacée par [021](021-une-session-par-ticket.md) (une session par ticket). Renverse [011](011-les-workflows-se-branchent-par-une-fiche.md) en entier
(plus de workflow, plus de fiche de workflow) et achève [016](016-un-workflow-100-jarvis.md).
Garde les colonnes de [010](010-deux-etats-par-ticket.md).

## Le problème
Aujourd'hui, un ticket ouvre trois sessions : le nettoyage, le « workflow » et la démo. Le
workflow est une seule session qui enchaîne l'entretien, le plan et le code de Superpowers ; sa
mémoire grossit d'une étape à l'autre, et une partie de l'état n'existe que dans sa tête.

Theo veut deux choses à la fois (carte « Le fonctionnement de Jarvis », ticket « Le board, outil
partagé ; le parcours, une boucle qui lit le ticket ») : que l'IA se serve librement du board (une
discussion libre qui propose des tickets, une session qui en découpe un), et qu'un ticket se
résolve en fond, sans lui, par une succession de sessions.

## La décision
**Tout l'état du travail vit dans le ticket**, et un ticket se résout par un **parcours** :
`cleanup` → `plan` → `implement` → `review` → démo, **une session neuve par étape**, qui ne reçoit
que le ticket. La notion de workflow disparaît.

- **Le texte du ticket** porte ce que les sessions lisent et écrivent : la demande, le plan, les
  cases cochées, les `Choice:`, les verdicts. **Quelques champs** (étape, dernier verdict, nombre
  d'allers-retours) sont posés par un outil quand une étape rend son verdict ; Jarvis lit les
  champs, jamais le texte.
- **Jarvis fait tourner la boucle, dans son code** : il lit le verdict et lance l'étape suivante.
  Choisir la suite d'après un verdict est mécanique ; le jugement reste dans chaque étape.
- **Les colonnes restent celles de 010** : À faire, En cours, T'attend, À vérifier ; elles
  découlent du verdict, aucune session ne déplace un ticket. **Glisser un ticket de À faire à En
  cours lance le parcours.** **La carte montre ce qu'on attend de Theo** : « à accepter » pour un
  ticket proposé, la question ou le point à trancher en T'attend.
- **Toute session lit le board et propose des tickets ; chacune n'écrit que le sien.** Un ticket
  proposé arrive en À faire, marqué « à accepter », et attend un clic de Theo.
- **Une modification pendant le parcours devient un commentaire daté**, lu par l'étape suivante ;
  l'étape en cours n'est pas interrompue. Si elle change la demande, on renvoie le ticket à `plan`
  d'un geste explicite.
- **Pas d'étape d'entretien à part** : les questions de `plan` (« il manque une info ») arrivent en
  cartes ; Theo répond tout de suite s'il est là, sinon elles l'attendent.
- **La discussion libre** est un terminal Claude ouvert en choisissant un projet (sa place dans
  l'écran reste à dessiner). Elle lit le code et le board, propose des tickets, commente ; elle
  n'écrit pas dans le dépôt, comme la démo : le code passe par le parcours, sinon il échappe à la
  relecture.
- **Après « Accepté »** : la démo, puis À vérifier ; la PR reste un clic de Theo jusqu'au skill
  `release`.
- **Une étape qui plante** est relancée une fois à partir du ticket ; si elle replante, le ticket
  passe en T'attend avec l'erreur.

## Pourquoi une session par étape
- **Des yeux neufs** : `review` ne vaut que s'il n'a pas construit le code ; Superpowers met déjà sa
  relecture et son code dans des sous-agents neufs.
- **Tout est écrit** : des sessions séparées ne se passent que le ticket ; c'est ce qui permet au
  board et à une discussion d'y intervenir sans état caché.
- **Reprise** : une étape qui plante se relance seule, pas tout le parcours.
- **Coût et réglage** : la mémoire ne grossit pas, et chaque étape a son modèle. Essais sur Basta
  n°1 : `plan` 1,05 $, `implement` 0,76 $, `review` 0,62 $.

## Ce qu'on accepte
- Chaque étape relit un peu du code (mesuré : `review` en 1 minute).
- L'entretien devient asynchrone : les nuances d'une conversation en direct se perdent si elles ne
  sont pas écrites ; une discussion libre ouverte sur le ticket les écrit.

## Ce qui reste ouvert
Le câblage (les outils de chaque étape, ce que l'écran montre, le compteur d'allers-retours) et
l'essai du parcours complet dans Jarvis, sur la même carte.
