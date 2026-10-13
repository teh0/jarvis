# Le board, outil partagé ; le parcours, une boucle qui lit le ticket

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

Theo, 2026-10-12 : le board et les tickets représentent le travail d'un agent, mais l'IA doit
pouvoir s'en servir librement, quand elle le juge utile. Prochaine envie : ouvrir une discussion
libre avec l'IA sur un projet, et qu'elle propose de la transformer en un ou plusieurs tickets.
En même temps, un ticket se résout par une succession de sessions neuves, chacune lancée sur un
skill, sans Theo.

Piste à discuter : tout l'état du travail vit dans le ticket (plan, cases cochées, `Choice:`,
verdicts) ; le parcours n'est qu'une boucle qui relit le ticket, choisit l'étape suivante d'après
le dernier verdict (comme `routeur`) et lance le skill dans une session neuve ; toute session,
discussion libre comprise, a les outils du board (créer, lire, écrire, commenter, découper,
déplacer) ; Jarvis donne ces outils et fait tourner la boucle sur les tickets qu'on lui confie,
l'écran ne fait que montrer le ticket.

À trancher : quels outils du board chaque session reçoit ; qui fait tourner la boucle (Jarvis en
code, ou une session chef) ; ce qui se passe quand une session modifie un ticket pendant que la
boucle le traite ; comment une discussion propose des tickets et ce que Theo valide avant qu'ils
existent ; ce que devient la longue session « workflow » d'aujourd'hui.

## Answer

Theo, 2026-10-12. Écrit en décision : [017](../../../docs/decisions/017-le-parcours-une-session-par-etape.md) ;
glossaire mis à jour (Parcours, Verdict, Discussion libre, Ticket proposé ; Workflow retiré).

- **L'état vit dans le ticket** : le texte pour les sessions ; quelques champs (étape, verdict,
  allers-retours) posés par un outil, que Jarvis lit.
- **Jarvis fait tourner la boucle dans son code**, d'après le verdict.
- **Une session neuve par étape** : `cleanup` → `plan` → `implement` → `review` → démo. **La
  notion de workflow disparaît** (Theo), Superpowers avec elle. Pesé contre une seule session à la
  Superpowers : des yeux neufs pour la relecture, tout écrit dans le ticket (sinon le board et une
  discussion ne voient pas l'état), reprise d'une étape seule, coût et modèle par étape ; on accepte
  de relire un peu de code à chaque étape et un entretien asynchrone.
- **Les colonnes restent celles d'aujourd'hui** (Theo) : À faire, En cours, T'attend, À vérifier.
  Elles découlent du verdict. Glisser de À faire à En cours lance le parcours. **La carte montre ce
  qu'on attend de Theo** : « à accepter », la question, le point à trancher.
- **Toute session lit le board et propose des tickets, n'écrit que le sien** ; un ticket proposé
  arrive en À faire, marqué « à accepter ».
- **Une modification en cours de parcours devient un commentaire daté** ; changer la demande
  renvoie à `plan` d'un geste explicite.
- **Pas d'étape d'entretien** : les questions de `plan` en cartes.
- **La discussion libre** est un terminal Claude ouvert en choisissant un projet (Theo) ; place
  dans l'écran à dessiner ; lecture seule sur le dépôt.
- **Après « Accepté »** : démo, puis À vérifier ; la PR reste un clic.
- **Une étape qui plante** : relancée une fois, puis T'attend avec l'erreur.
