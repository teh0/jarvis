# Le board, outil partagé ; le parcours, une boucle qui lit le ticket

Type: grilling
Status: open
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
