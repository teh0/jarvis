# Le skill to-ticket, d'une discussion au board

Type: prototype
Status: resolved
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

## Answer

2026-10-12. Skill écrit (`skills/to-ticket/SKILL.md`), essayé sur une vraie discussion libre sur
Basta (le `Podfile.lock` trouvé par l'essai de `setup`), en deux tours, sans commande tapée.

**Benchmark**

| Source | Ce qu'il fait | Repris | Laissé, et pourquoi |
|---|---|---|---|
| Matt `to-spec` | synthèse de la conversation en spec, sans interview ; publiée au tracker | pas d'interview, synthétiser ce qui a été dit ; pas de chemins de fichiers dans la demande | les user stories en longue liste, les « seams » de test, les décisions d'implémentation : c'est le travail de `plan` |
| Matt `to-tickets` | découpe en tranches verticales avec leurs blocages, validées avec l'humain | proposer plusieurs tickets si ça part séparément, montrer avant de créer | le découpage fin et les blocages : un ticket donne une PR, `plan` découpe en tâches |
| Superpowers `brainstorming` (sa fin) | un design écrit, approuvé avant de construire | marquer ce qui est une décision de l'humain et ce qui est le choix de l'IA | le relecteur du design, le dimensionnement |
| notre `cleanup` | réécrire une demande en ticket propre, sans décider | le titre qui dit ce qui se passe, les titres de section selon le contenu, le type | rien : `to-ticket` part d'une conversation déjà mûre, d'où « Ce qu'on a décidé » en plus |

**L'essai** : 2 tours, 1,11 $. La phrase « ok, transforme ça en ticket et lance-le » a suffi :
Claude a appelé `jarvis:to-ticket` seul. Le ticket : symptôme avec l'erreur exacte, quand ça
arrive, trois décisions de Theo prises en route (rester en 0.11.2 sans `pod update` libre, la règle
`Podfile.lock` dans les garde-fous, Codemagic hors périmètre), la cause trouvée avec commits et
versions, trois critères « quand c'est fini », aucun plan de correctif.

**Le défaut** : faute d'outil Jarvis pour créer un ticket, il a lu dans l'`AGENTS.md` de Basta
(la configuration de Matt) que les tickets vivent sur GitHub et a publié l'issue #25 sur le dépôt du
client, au nom de Theo. Corrigé : les tickets vivent dans Jarvis et nulle part ailleurs ; dans un
terminal, le skill rend le ticket en texte. Leçon pour le câblage : Jarvis doit donner l'outil de
création à la discussion libre, sinon l'IA prend celui qu'elle trouve.

**Jugé prêt.** Reste à câbler l'outil de création de ticket (« Le câblage »).
