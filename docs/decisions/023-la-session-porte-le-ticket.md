# 023 · La session porte le ticket, Jarvis montre et garde tes gestes

**Adoptée.** 2026-10-13. Remplace le parcours de [017](017-le-parcours-une-session-par-etape.md) et
[019](019-les-skills-sont-les-etapes.md) (Jarvis enchaînait les étapes), la démo automatique de
[015](015-la-fin-dun-ticket.md), et la fiche projet de [012](012-une-fiche-par-projet.md), déjà
remplacée par la fondation de [018](018-lia-deduit-la-fondation-prescrit.md) et
[022](022-la-fondation-s-ecrit-les-mains-dans-le-code.md). Garde la session unique et les yeux neufs
de [021](021-une-session-par-ticket.md).

## Le problème
Jarvis pilotait le ticket par du code : `chain.yaml` disait quelle étape suit quel verdict, une file
lançait la démo toute seule, une démo ratée retournait au code une fois. Chaque cas imprévu demandait
une règle de plus. Et la démo automatique tournait pour tous les tickets, même quand Theo voulait
tester lui-même, sur son téléphone.

## La décision
**La session du ticket se pilote seule**, avec le skill `jarvis:ticket` : plan, code, relecture,
fondation et scénario de test, puis « à tester ». Elle relit le ticket et git à chaque reprise, et
décide où aller, y compris après un retour de la personne. Le skill donne un cap, quatre règles qui
ne plient pas, et la boîte à outils ; un blocage est à elle, elle le lève avec ses outils.

**Les yeux neufs restent des sous-agents** : relecture, fondation, scénario (écrit sans voir le
code), démo. C'est non négociable.

**Jarvis montre et garde.** Il affiche ce que la session déclare avec `ticket_state` (en cours, à
tester, t'attend, prêt), lit son journal pour l'écran de session (phases, journal, équipe, sorts,
tokens), et garde les gestes de la personne : cocher chaque étape du scénario, « Lancer la démo
IA », « Envoyer le résultat ». Chaque geste arrive à la session en message.

**Les comptes de test et les secrets** : la session les demande (`secret_request`) ou range ceux
qu'elle crée (`secret_set`), par projet ou pour tout le studio.

**Ce qui part** : `chain.yaml` et l'outil `verdict`, la file des démos, la vérification lancée par
Jarvis entre le code et la relecture, les sessions de workflow (superpowers), la fiche projet, le
mode import de la création, l'ancien tunnel de mise en place.

## Ce qu'on a mesuré
Premier run réel, Basta, le bug du petit-déjeuner à 0 : la session est arrivée seule à « à tester »
en une vingtaine de minutes, avec une passation complète (preuves, choix faits sans toi, ce qui est
irréversible), a prévenu que l'app pointait la prod, et a installé une version release sur l'iPhone
de Theo à sa demande. Deux défauts vus : l'état déclaré n'était pas mis à jour entre les phases, et
un blocage de la démo (pas de compte de test) était rendu à la personne au lieu d'être levé par la
session — d'où le principe « un blocage est à toi ».

## Ce qu'on accepte
- Le format du journal de Claude Code n'est pas un contrat public : l'écran de session peut casser
  avec une mise à jour de Claude Code.
- La session peut oublier de déclarer son état. Le skill le demande ; un rappel par Jarvis viendra si
  les runs le montrent.
