# Le skill to-ticket, d'une discussion au board

Type: prototype
Status: open
Assignee: Theo
Blocked by:

## Question

Theo, 2026-10-12, après plusieurs allers-retours (voir plus bas) : dans une discussion libre sur un
projet, il explique un besoin ; quand c'est mûr, il dit « ok, transforme ça en ticket » (ou « … et
lance-le »), sans commande à taper. Le skill `to-ticket` (aussi `/jarvis:to-ticket`, nom choisi par Theo : moins ambigu que `ticket`), appelé par Claude
sur cette phrase :

- écrit le ticket depuis la conversation : le besoin, et surtout **ce qui a été décidé** ensemble,
  la seule chose que les étapes suivantes ne pourront pas deviner ; propre d'emblée, donc sans
  `cleanup` ;
- si la conversation couvre plusieurs sujets, montre les tickets avant de les créer (la seule
  question qu'il pose) ;
- le ticket arrive en **À faire**, déjà accepté (Theo l'a demandé) ; « et lance-le » le passe en
  **En cours** et la résolution démarre, suivie dans la vue du ticket.

À trancher en l'écrivant : sa description (pour que Claude l'appelle sur la bonne phrase, et pas
sur un « on pourrait en faire un ticket ? ») ; ce qu'il garde de la conversation et ce qu'il
laisse ; les outils du board qu'il appelle ; hors de Jarvis (un terminal), où il écrit le ticket.
Benchmark d'abord : Matt `to-spec` et `to-tickets`, Superpowers `brainstorming` (sa fin, le
design écrit), notre `cleanup`. Essai : une vraie discussion sur Basta, transformée en ticket.

**Ce que ce ticket n'est plus** : le skill qui enchaîne les étapes d'un ticket. Comment la
résolution s'enchaîne (une boucle de Jarvis, ou un skill qui mène les étapes en sous-agents) est
un choix de construction, à trancher dans « Le câblage du parcours dans Jarvis ». Ce qui en a été
dit en séance, pour ce ticket-là : Theo veut que tout se passe par l'interface, et la chaîne ne
doit être écrite qu'à un endroit ; des sous-agents n'ont pas de terminal à eux (un onglet par étape
serait une vue lisible en direct, pas un terminal) ; un sous-agent qui lance un sous-agent ne marche
qu'en tâche de fond (essayé), donc `implement` resterait dans la session principale.
