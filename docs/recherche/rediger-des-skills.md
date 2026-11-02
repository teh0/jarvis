# Benchmark : comment écrire nos skills

Fait le 2026-11-02 pour réécrire `.claude/skills/writing-skills/SKILL.md` (règles A1–A10 du 2026-10-17).
But : des skills **pareils entre eux**, une forme par sorte de fichier, chaque choix appuyé sur une
source reconnue, pas sur un avis.

Ce que j'ai lu côté Jarvis avant : le guide actuel, `docs/manifeste-des-workflows.md`,
`skills/mission/SKILL.md`, `skills/plan/SKILL.md`, `skills/foundation-product/SKILL.md` (et son
`flow.yaml`), `skills/foundation-product/domains/onboarding.md`, `skills/create-project/flow.yaml`,
`agents/reviewer.md`, `skills/step/SKILL.md` (début), `skills/tdd/SKILL.md` (début),
`apps/atelier/src/main/skillsAgnostic.test.ts`, `evals/README.md`. J'ai aussi mesuré les 26 `SKILL.md`
et les 9 agents (chiffres dans « Les contrôles automatisables »).

---

## Les sources lues

| # | Source | Où | Date | Lu |
|---|---|---|---|---|
| 1 | Anthropic, *Skill authoring best practices* | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices (docs.claude.com redirige ici) | page vivante, lue le 2026-11-02 | en entier |
| 2 | Anthropic, *Agent Skills* (vue d'ensemble) | https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview | idem | en entier |
| 3 | Agent Skills, la spécification (le standard ouvert) | https://agentskills.io/specification (le `spec/` d'anthropics/skills y renvoie) | idem | en entier |
| 4 | Claude Code, *Extend Claude with skills* | https://code.claude.com/docs/en/skills | idem | les parties sur l'écriture, le frontmatter, l'invocation, la vie du contenu, les sous-agents, l'évaluation, le dépannage (voir « Points non vérifiés ») |
| 5 | Claude Code, *Create custom subagents* | https://code.claude.com/docs/en/sub-agents | idem | les parties sur le fichier, le frontmatter, les skills préchargés, la délégation, le contexte de départ, les exemples (voir « Points non vérifiés ») |
| 6 | Anthropic Engineering, *Equipping agents for the real world with Agent Skills* (Zhang, Lazuka, Murag) | https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills | 2025-10-16, mise à jour du 2025-12-18 | en entier |
| 7 | Anthropic Engineering, *Effective context engineering for AI agents* (équipe Applied AI) | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | 2025-09-29 | en entier |
| 8 | Dépôt anthropics/skills : README, `template/SKILL.md`, descriptions des 19 skills | https://github.com/anthropics/skills (commit `ca45fc4`, 2026-10-28) | 2026-10-28 | README et modèle en entier ; des autres skills, la description seulement |
| 9 | Anthropic, `skill-creator` | `~/.claude/plugins/marketplaces/claude-plugins-official/plugins/skill-creator/` (identique à la version d'anthropics/skills, sauf la licence) | dépôt du 2026-10-05 | `SKILL.md`, `references/schemas.md`, `scripts/quick_validate.py` en entier ; `agents/grader.md` et `agents/analyzer.md` en partie |
| 10 | Superpowers (Jesse Vincent), `writing-skills` | https://github.com/obra/superpowers (commit `2ce8aa1`, 2026-10-21) | 2026-10-21 | `SKILL.md`, `references/discovery.md`, `bulletproofing.md`, `flowcharts.md`, `testing-skills-with-subagents.md`, `persuasion-principles.md` en entier ; `CLAUDE_MD_TESTING.md` en partie ; plus `subagent-driven-development/implementer-prompt.md` et `tests/skill-size/` |
| 11 | Matt Pocock, `writing-for-agents` | `~/.claude/plugins/marketplaces/mattpocock/skills/productivity/writing-for-agents/` (version 1.3.1 du CHANGELOG) | 2026 | `SKILL.md` et `SKILL-MECHANICS.md` en entier |
| 12 | Matt Pocock, README, `ask-matt`, `.agents/invocation.md`, `CLAUDE.md` | même dossier | idem | en entier ; `skills/engineering/tdd/SKILL.md` en partie |
| 13 | Simon Willison, *Claude Skills are awesome, maybe a bigger deal than MCP* | https://simonwillison.net/2025/Oct/16/claude-skills/ | 2025-10-16 | en entier ; plus les extraits de la page https://simonwillison.net/tags/skills/ |
| 14 | HumanLayer (Dex Horthy), *12-factor agents* : facteurs 2, 3, 8, 10 | https://github.com/humanlayer/12-factor-agents (dépôt du 2025-09-21) | 2025 | facteurs 2, 3, 10 en entier, 8 en partie |
| 15 | Dex Horthy, *Getting AI to Work in Complex Codebases* (« advanced context engineering ») | https://github.com/humanlayer/advanced-context-engineering-for-coding-agents/blob/main/ace-fca.md | 2025-08 (talk YC du 20 août) | en entier |
| 16 | HumanLayer blog, *Writing a good CLAUDE.md* | https://www.humanlayer.dev/blog/writing-a-good-claude-md | date non affichée | en entier |
| 17 | Hamel Husain, *Your AI Product Needs Evals* | https://hamel.dev/blog/posts/evals/ | 2024-03-29 | en entier sauf « Evaluating RAG » et « Fine-tuning » |
| 18 | Armin Ronacher, *Skills vs Dynamic MCP Loadouts* | https://lucumr.pocoo.org/2025/12/13/skills-vs-mcp/ | 2025-12-13 | en entier |

**Pourquoi ces voix-là.** Simon Willison (co-créateur de Django, auteur du blog LLM le plus cité, le
premier à avoir décortiqué les skills, avant leur annonce) : il dit ce qu'est un skill, pas comment
l'écrire. Dex Horthy (fondateur de HumanLayer, auteur de *12-factor agents*, a popularisé « context
engineering ») : il dit comment tenir le contexte d'un agent. Hamel Husain (a dirigé CodeSearchNet chez
GitHub, enseigne les évals de produits IA avec Shreya Shankar) : il dit comment tester ce qui sort d'un
LLM, ce qui manque le plus aux guides de skills. Armin Ronacher (créateur de Flask, chez Sentry, écrit
beaucoup sur le code avec agents) : un retour d'usage réel, skills contre MCP.

---

## Par source

### 1. Anthropic, la documentation officielle (sources 1 à 5, 8, 9)

**Description.** Elle dit **ce que fait le skill et quand s'en servir**, à la troisième personne :
« Always write in third person. The description is injected into the system prompt ». Mots-clés
précis : « Be specific and include key terms ». 1 024 caractères au plus, pas de `<` ni `>` ; dans
Claude Code, la description et `when_to_use` sont coupées à 1 536 caractères, donc « Put the key use
case first ». `skill-creator` ajoute : Claude a tendance à **sous-déclencher**, alors une description
un peu « pushy ». Pour un sous-agent : « When Claude should delegate to this subagent », courte (alerte
au-delà de 15 000 tokens pour toutes les descriptions), et « use proactively » pour pousser à déléguer.

**Longueur et dévoilement progressif.** Trois niveaux : la description (~100 tokens, toujours
chargée), le corps (« under 5k tokens », « under 500 lines »), les fichiers à côté (zéro coût tant
qu'on ne les lit pas). « The context window is a public good » ; « Default assumption: Claude is
already very smart » : n'écrire que ce qu'il ne sait pas. Deux faits de Claude Code qui comptent pour
nous : le contenu d'un skill **reste dans la conversation et n'est jamais relu** (« write guidance that
should apply throughout a task as standing instructions rather than one-time steps ») ; après un
compactage, seuls **les 5 000 premiers tokens** de chaque skill reviennent (« put the most important
instructions near the top »).

**Structure.** Le modèle officiel est presque vide : `# Nom`, `## Instructions`, `## Examples`
(vue d'ensemble), ou `[instructions] / ## Examples / ## Guidelines` (anthropics/skills). La spec
recommande : les étapes, des exemples entrée/sortie, les cas limites. Le guide propose des motifs
plutôt qu'un plan : la **liste à cocher** que Claude recopie pour un travail en plusieurs étapes, la
**boucle de validation** (« Run validator → fix errors → repeat »), le **choix conditionnel**
(« Creating new content? → … Editing? → … »), le **gabarit de sortie** (strict ou souple selon le
besoin). Un vocabulaire constant : « Choose one term and use it throughout ». Pas d'information datée
(« If you're doing this before August 2025… » est l'exemple à fuir) ; pas trop d'options : « Provide a
default (with escape hatch) ».

**Degré de liberté.** « Match the level of specificity to the task's fragility » : le pont étroit
entre deux falaises (instructions exactes, script) contre le champ ouvert (direction générale).

**Exemples.** Des paires entrée/sortie « just like in regular prompting » quand la qualité dépend du
style ; « Examples are concrete, not abstract ». Le billet sur le contexte : « curate a set of
diverse, canonical examples » plutôt qu'« a laundry list of edge cases ».

**Ton.** Deux voix chez Anthropic. Le guide : « Prefer using the imperative form » ; `skill-creator` :
« explain to the model why things are important in lieu of heavy-handed musty MUSTs… If you find
yourself writing ALWAYS or NEVER in all caps… that's a yellow flag ». La page Claude Code dit le
contraire sur un point : « State what to do rather than narrating how or why ». Le billet sur le
contexte donne l'arbitre : la « right altitude », entre la logique « if-else » codée en dur et la
consigne vague.

**Règles et interdits.** Pas de liste d'interdits dans le guide ; mais une règle qui doit tenir **à
chaque fois** n'a pas sa place en prose : « move the rule into a hook » (Claude Code, « Claude stops
following a skill »).

**Fichiers à côté et scripts.** Liés **à un seul niveau** depuis `SKILL.md` (sinon Claude lit en partie
avec `head`) ; une table des matières au-delà de 100 lignes ; des noms parlants (`reference/finance.md`,
pas `doc2.md`) ; rangés par domaine (« Claude reads only the relevant reference file »). Un script est
**lancé** (seule sa sortie coûte) ou **lu** : le dire. « Solve, don't defer » : le script traite ses
erreurs ; messages d'erreur précis ; pas de « voodoo constants ». Pour un outil MCP, son nom complet
`Serveur:outil`.

**Sous-agents.** Un fichier = frontmatter (`name`, `description` obligatoires ; `tools`, `model`,
`skills`, `memory`…) + un corps qui **est** le prompt système. Le sous-agent ne voit pas la
conversation : « Claude composes a delegation message », donc la consigne se suffit. `skills:` y
injecte le contenu entier des skills. Bonnes pratiques : « Design focused subagents », « Write
descriptions that single out one subagent », « Limit tool access ». Le billet sur le contexte : le
sous-agent explore large mais rend « a condensed, distilled summary of its work (often 1,000-2,000
tokens) ».

**Tester.** « Create evaluations BEFORE writing extensive documentation » : faire tourner Claude sans
skill, noter les échecs, **trois scénarios**, une mesure de départ, « Write minimal instructions », puis
comparer. Tester avec chaque modèle visé (Haiku, Sonnet, Opus). Claude A écrit, Claude B (une session
neuve) essaie ; observer **comment il navigue** : fichiers jamais lus, fichiers relus sans cesse.
Claude Code : « Seeing a skill trigger tells you Claude found it, not that it did what you intended » :
mesurer à part le déclenchement et le résultat, toujours dans une session neuve. `skill-creator` : avec
et sans skill lancés ensemble ; des assertions vérifiables ; un correcteur qui juge aussi les
assertions (« A passing grade on a weak assertion is worse than useless ») ; un analyste qui repère les
assertions qui passent avec et sans le skill (« non-discriminating ») ; et **20 requêtes de
déclenchement**, moitié « doit déclencher », moitié « ne doit pas », surtout des quasi-ratés, coupées
60/40, chacune jouée 3 fois.

### 2. Superpowers, Jesse Vincent (source 10)

**Description.** « says only when to use it: triggering conditions and symptoms, starting with "Use
when..." It never summarizes the skill's workflow, because an agent that reads a workflow summary
follows it instead of reading the skill. » Un cas vu : une description « code review between tasks » a
produit **une** revue au lieu des deux du skill. Troisième personne, moins de 500 caractères si
possible, des mots qu'un agent chercherait (messages d'erreur, symptômes, synonymes). Pour un skill de
discipline : les symptômes du moment où l'on **va** enfreindre la règle.

**Longueur.** Des cibles en **mots** : un skill chargé partout, moins de 200 ; les autres, moins de 500.
Un test du dépôt fait échouer tout `SKILL.md` de 20 000 octets ou plus, à cause de la coupe au
compactage. Les détails d'un outil : renvoyer à son `--help`.

**Sortes de skills.** Trois : **technique** (une méthode à étapes), **pattern** (une façon de penser),
**référence** (une API, une doc d'outil). Et, pour les tests, une quatrième : la **discipline**
(une règle qu'on enfreint sous pression). Un modèle de `SKILL.md` : *Overview* (le principe en 1-2
phrases), *When to Use* (symptômes, et quand ne pas), *Core Pattern*, *Quick Reference*,
*Implementation*, *Common Mistakes*.

**Exemples.** « One excellent example beats many mediocre ones » : complet, tiré d'un vrai cas, dans un
seul langage ; jamais un gabarit à trous ni une histoire (« In session 2025-10-03, we found… »).

**Ton et interdits : la forme suit l'échec.** C'est l'apport le plus fort :

| Échec vu sans le skill | La bonne forme | La mauvaise |
|---|---|---|
| sait la règle, l'enfreint sous pression | interdit + tableau des excuses + signaux d'alerte | conseil mou (« prefer… ») |
| obéit, mais la sortie a la mauvaise forme | une recette : ce que la sortie **est**, ses parties, dans l'ordre | une liste d'interdits |
| oublie un élément | un champ **obligatoire** dans le gabarit | un rappel en prose |
| dépend d'une condition | une condition sur un fait observable | règle générale + exceptions |

Leurs tests de formulation : l'interdit produit **plus** du contenu indésirable que la recette, « and
trended worse than even the no-guidance control ». « No nuance clauses » : « Don't X unless it
matters » rouvre la négociation. Pour la discipline seulement : « Violating the letter of the rules is
violating the spirit of the rules », le tableau des excuses **mot pour mot**, la liste « Red Flags ».

**Fichiers à côté.** Seulement pour une référence lourde (100 lignes et plus) ou un outil réutilisable ;
le reste en ligne. Lancer un script par son interpréteur (`bash scripts/x.sh`), jamais par son chemin
nu. Pour citer un autre skill : son nom avec un marqueur (« **REQUIRED SUB-SKILL:** Use … »), jamais un
lien `@` qui charge tout de suite.

**Sous-agents.** Le gabarit d'un exécutant (`implementer-prompt.md`) : la tâche, le contexte, « Ask them
now », le travail, quand s'arrêter et remonter, une relecture de soi, et un **contrat de retour** :
« Status: DONE | DONE_WITH_CONCERNS | BLOCKED | NEEDS_CONTEXT », moins de 15 lignes, le détail dans un
fichier. Et : « A dispatch prompt describes one task, not the session's history » (un envoi réel
faisait 42 000 caractères, dont 99 % d'historique collé).

**Tester.** « NO SKILL WITHOUT A FAILING TEST FIRST », y compris pour une retouche. Rouge : le scénario
sans skill, les excuses notées mot pour mot ; vert : le plus petit skill qui les ferme ; refactor :
boucher chaque nouvelle excuse. Scénarios **sous pression** (temps, coût déjà payé, autorité, fatigue),
3 pressions combinées, un choix A/B/C forcé. Avant les scénarios complets, des **micro-tests de
formulation** : toujours un témoin sans consigne (« If the control doesn't exhibit the failure, there
is nothing to fix »), au moins 5 essais par variante, lire chaque cas à la main, et « Variance is a
metric ». Un test différent par sorte : retrouver l'info (référence), l'appliquer à un cas neuf
(technique), reconnaître quand ne **pas** l'appliquer (pattern).

### 3. Matt Pocock (sources 11, 12)

**Description = un pointeur.** « The pointer's wording, not its target, decides when the agent
reaches the material. » « Front-load the leading word », « One trigger per branch » (deux synonymes
pour un même cas en font un seul), « Cut identity the body already carries ». Un skill lancé à la main
seulement (`disable-model-invocation: true`) a une description pour l'humain, sans déclencheurs.

**Deux sortes, selon qui lance.** « User-invoked skills… their job is to orchestrate. Model-invoked
skills… hold the reusable discipline. A user-invoked skill may invoke model-invoked skills, but never
another user-invoked one. » Le routeur (`ask-matt`) nomme les flows et quand prendre chacun ; il ne
lance rien. Pour en appeler un autre : « Call the Skill tool with "grilling" », un appel par skill.

**Hiérarchie de l'information.** Trois étages : l'étape dans le fichier, la référence dans le fichier,
la référence dévoilée derrière un pointeur. Le test : « inline what every branch needs, and push behind
a pointer what only some branches reach ». Garder une notion, ses règles et ses exceptions sous un
même titre (co-location). L'excès a un nom : *sprawl*.

**Étapes.** « Every step ends on a completion criterion » ; deux qualités : **clair** (sinon fin
prématurée, attirée par les étapes visibles après) et **exigeant** (« Every modified model accounted
for »). « The strongest criteria are both checkable and exhaustive. » Couper une suite d'étapes
seulement si les étapes suivantes poussent à bâcler celle d'avant, et seulement à une vraie frontière
de contexte (un sous-agent).

**Ton.** Les **mots-leviers** : un mot que le modèle connaît déjà (*tracer bullet*, *red*) vaut une
phrase. La négation : « steering by prohibition drags the forbidden behaviour into context… Prompt the
positive » ; un interdit seulement pour un garde-fou qu'on ne peut pas dire en positif, et toujours
avec la cible.

**Élaguer.** Une source de vérité par sens ; l'environnement (`package.json`, `--help`) en est une : ne
recopier que ce qu'on ne trouve pas en cherchant. Chasser les **no-ops** : « an instruction the model
already obeys by default pays load to say nothing », et le test se fait en faisant tourner, pas en
débattant. Sans élagage, la *sediment*.

**Pas de workflow en configuration.** README : « Approaches like GSD, BMAD, and Spec-Kit try to help by
owning the process… they take away your control. » Ses skills sont « small, easy to adapt, and
composable ». Les liens entre skills sont les **livrables** (spec, tickets, `/handoff`).

**Tester.** Pas de méthode à lui dans ces fichiers ; il renvoie au fait de « running the document ».

### 4. Simon Willison (source 13)

Ce qu'est un skill : « a Markdown file telling the model how to do something, optionally accompanied by
extra documents and pre-written scripts ». Chaque skill coûte « a few dozen extra tokens » tant qu'il
n'est pas lancé. Il préfère un outil en ligne de commande à un MCP : « LLMs know how to call cli-tool
--help ». Ajouter un script seulement « if they'll help make things more reliable or efficient ». Le
cœur : « The simplicity is the point… throw in some text and let the model figure it out. » Il cite le
prompt de Codex : « The YAML description in SKILL.md is the primary trigger signal ». Rien sur les
sous-agents ni sur les tests.

### 5. HumanLayer, Dex Horthy (sources 14, 15, 16)

**Contexte.** « LLMs are stateless functions » ; à optimiser dans l'ordre : justesse, complétude,
taille, trajectoire ; le pire, dans l'ordre : l'info fausse, l'info manquante, le bruit. Garder la
fenêtre entre 40 et 60 % (« frequent intentional compaction »).

**Agents.** « Small, Focused Agents… 3-10, maybe 20 steps max ». « Subagents are not about playing house
and anthropomorphizing roles. Subagents are about context control. » Leur réponse idéale ressemble à un
bon résumé de compactage. « Own your prompts » : les traiter comme du code, avec tests et évals.
« Own your control flow » : le code décide des boucles, des pauses, de l'appel à un humain.

**Leviers humains.** « A bad line of code is… a bad line of code. But a bad line of a plan could lead to
hundreds of bad lines of code. » La revue humaine va sur la recherche et le plan.

**Fichier toujours chargé (CLAUDE.md, mais ça vaut pour toute description).** « Frontier thinking LLMs
can follow ~150-200 instructions », le harnais en prend déjà ~50 ; biais vers le début et la fin du
prompt ; quand le nombre d'instructions monte, **toutes** sont moins suivies. Les « hotfixes » ajoutés
après un mauvais run font ignorer le fichier. « Prefer pointers to copies ». « Never send an LLM to do a
linter's job » : un contrôle déterministe dès qu'on peut.

### 6. Hamel Husain (source 17)

Tester sans fin, et simplement. Trois niveaux : des **assertions** rapides et bon marché à chaque
changement, la revue humaine et par modèle des traces, l'A/B. « If you have trouble thinking of
assertions, you should critically examine your traces and failure modes. » Des notes **bon / mauvais**
plutôt qu'une échelle. « One signal you are writing good tests and assertions is when the model
struggles to pass them. » « Your pass rate is a product decision. » Un juge-LLM doit être aligné sur un
humain, et suivi. « You are doing it wrong if you aren't looking at lots of data. » Le symptôme qu'il
décrit est le nôtre : « Addressing one failure mode led to the emergence of others, resembling a game of
whack-a-mole… Prompts expanded into long and unwieldy forms ».

### 7. Armin Ronacher (source 18)

« Skills are really just short summaries of which skills exist and in which file the agent can learn
more about them. » Un skill n'ajoute pas d'outil : il apprend à mieux se servir de ceux qui existent.
Il fait **écrire et entretenir** ses skills par l'agent (« because the agent maintains it, it works out
better »). Une mise en garde : un skill qui décrit un outil tiers devient faux sans bruit quand l'outil
change (« my suggestions for how to use it became a hindrance and I did not discover the issue straight
away »).

---

## Ce qui converge

- **Le contexte est rare.** Chaque ligne se paie (Anthropic : « public good » ; Matt : « context
  load » ; HumanLayer : « less is more » ; Dex : « smallest set of high-signal tokens » repris par
  Anthropic).
- **La description décide du déclenchement**, c'est la phrase la plus travaillée du skill : précise,
  mots que l'agent cherchera, troisième personne, l'essentiel en tête (tous).
- **Dévoilement progressif** : ce que chaque cas lit dans `SKILL.md`, ce que certains lisent dans un
  fichier à côté, derrière une ligne qui dit quand (Anthropic, spec, Superpowers, Matt, HumanLayer).
- **Tester avant d'écrire, contre une version sans skill**, dans une session neuve, et n'écrire que ce
  qui ferme un échec vu (Anthropic, `skill-creator`, Superpowers, Hamel).
- **Corriger par le principe, pas par le cas** : `skill-creator` (« fiddly overfitty changes »),
  Superpowers (pas d'histoire), HumanLayer (les hotfixes), Hamel (le jeu de la taupe).
- **Une étape finit sur un critère vérifiable** (Matt ; Anthropic : listes à cocher, boucles de
  validation, « Only proceed when validation passes »).
- **Une seule source par règle**, et pointer plutôt que recopier (Matt, HumanLayer, Superpowers).
- **Ce qui doit tenir à chaque fois va dans du code** (hook, test, script), pas en prose (Claude Code,
  HumanLayer, Superpowers : « if it's enforceable with regex/validation, automate it »).
- **Un sous-agent = une tâche, un contexte neuf, une consigne qui se suffit, un retour court** (Claude
  Code, billet sur le contexte, Superpowers, Dex, 12-factor).
- **Un exemple vaut mieux qu'une description**, peu d'exemples mais bons (Anthropic, Superpowers).

## Ce qui diverge

| Sujet | D'un côté | De l'autre | Notre choix proposé |
|---|---|---|---|
| Contenu de la description | Anthropic, la spec : **ce qu'il fait** et quand | Superpowers : **quand seulement**, jamais le déroulé ; Matt : déclencheurs par cas | « Use when… » + les situations ; un nom de livrable permis (« needs its plan »), jamais les étapes. Le « ce qu'il fait » d'Anthropic sert la découverte, le risque vu par Superpowers est le résumé de **méthode** : on garde le premier sans le second. |
| Description « pushy » | `skill-creator` : pousser, Claude sous-déclenche | Matt : élaguer chaque mot, il coûte à chaque tour | Pas de « pushy » : nos skills sont surtout appelés par nom depuis un flow ou un agent (`uses`, `skills:`). Le seul vrai déclenchement libre se mesure (tests de déclenchement) avant d'allonger. |
| Pourquoi ou pas | `skill-creator` : expliquer le pourquoi, pas de MUST | Claude Code : « rather than narrating how or why » ; Superpowers : MUST pour la discipline | Le pourquoi en une demi-phrase quand il change la conduite ; la règle nette pour une discipline ; jamais un paragraphe d'explication (Anthropic : « Claude is already very smart »). |
| Interdits | Superpowers : interdit + excuses pour une discipline | Matt et Superpowers (forme) : la négation renforce ce qu'elle nomme | Le tableau « la forme suit l'échec » de Superpowers tranche : interdit seulement pour une discipline vue enfreinte ou un garde-fou, recette sinon. |
| Longueur | Anthropic : 500 **lignes**, 5 000 tokens | Superpowers : 500 **mots**, 200 si chargé partout | Mots, comme Superpowers (plus proche de nos ~500) ; une cible par sorte de fichier. |
| Où vit l'enchaînement | 12-factor : le code tient le flot de contrôle | Matt, notre manifeste : pas de workflow exécuté depuis une config | Le manifeste tient : `flow.yaml` décrit, l'IA juge. On prend de 12-factor ce qui doit tenir à chaque fois → un test ou un hook, pas un moteur. |
| Sortes de skills | Superpowers : technique / pattern / référence / discipline | Matt : lancé par l'humain (orchestre) / par le modèle (discipline) ; Claude Code : contenu de référence / de tâche | Nos six sortes (plus bas), qui recoupent les deux axes. |
| Qui écrit le skill | Anthropic : Claude A écrit, Claude B teste ; Armin : l'agent l'entretient | Superpowers : la personne écrit, sous TDD strict | Claude écrit, la méthode rouge-vert reste ; la personne valide. |

---

## Nos règles A1–A10 face aux sources

| Règle | Verdict | Pourquoi, avec la source |
|---|---|---|
| **A1** — La description dit quand, jamais comment | **Confirmée, à préciser** | Superpowers (`discovery.md`, le cas des « two reviews ») et Matt (pointeur) la confirment. À ajouter : troisième personne (Anthropic), le cas principal en premier (Claude Code, coupe à 1 536 caractères), un déclencheur par cas, pas de synonymes (Matt), un nom de livrable permis (Anthropic, spec). Deux descriptions actuelles ne commencent pas par « Use » : `brain` et (par « Use before ») `memory` ; voir le contrôle plus bas. |
| **A2** — ~500 mots ; plus de 800 justifié ou coupé | **À changer** | Le chiffre est appuyé (Superpowers : <500 mots, <200 si toujours chargé). À changer : une cible **par sorte** de fichier, et l'ordre : le plus important en haut, car Claude Code ne garde que les 5 000 premiers tokens après compactage, et HumanLayer note le biais vers le début. Aujourd'hui `foundation` (972), `mission` (931), `plan` (840), `foundation-architecture` (827), `review` (820), `codebase-design` (815) dépassent 800. |
| **A3** — Ce que chaque run lit reste ; le reste à côté, derrière une ligne conditionnelle | **Confirmée, à compléter** | Anthropic (motifs 1 à 3), la spec, Matt (« inline what every branch needs »). À ajouter : un seul niveau de lien (Anthropic, spec), table des matières au-delà de 100 lignes (Anthropic), nom de fichier parlant, et dire si un script se lance ou se lit (Anthropic). |
| **A4** — Dire quoi faire ; un interdit seulement pour un garde-fou ; « What you'll tell yourself » seulement pour un échec vu | **À changer** | Le fond est confirmé (Matt : négation ; Superpowers : l'interdit fait pire que rien sur un problème de forme). Mais Superpowers montre une exception testée : une **discipline** enfreinte sous pression se tient par l'interdit, le tableau des excuses mot pour mot et les signaux d'alerte. Remplacer A4 par le tableau « la forme suit l'échec » ; ajouter « pas de clause de nuance » (Superpowers). La moitié « échec vu » est confirmée. |
| **A5** — Chaque étape finit sur un « Done when » vérifiable | **Confirmée, à renforcer** | Matt (« completion criterion », clair et exigeant : « checkable and exhaustive ») ; Anthropic (boucles de validation). Ajouter l'exigence (« every … accounted for »), pas seulement la vérifiabilité. |
| **A6** — Un exemple concret quand la sortie a une forme exacte | **Confirmée, à nuancer** | Superpowers (« One excellent example »), Anthropic (gabarit de sortie, paires entrée/sortie). Nuance d'Anthropic (« diverse, canonical examples ») : plusieurs exemples seulement s'ils montrent des cas **différents**, jamais deux fois le même. |
| **A7** — Deux formes : carte et méthode | **À changer** | Juste pour l'époque, dépassée par le manifeste : la carte devient le couple `flow.yaml` + `SKILL.md` du workflow ; la méthode se scinde en étape, savoir-faire et référence (Superpowers : technique / discipline / référence ; Matt : orchestrateur / discipline). Remplacer par les six sortes et leurs modèles. |
| **A8** — Une règle, un endroit ; ne pas recopier le dépôt ni la fondation | **Confirmée** | Matt (« single source of truth », l'environnement est une source), HumanLayer (« Prefer pointers to copies »), Anthropic (vocabulaire constant), le manifeste (`flow.yaml` seule source de la forme). Ajouter : chasser les no-ops (Matt). |
| **A9** — Testé, jamais sauté pour un petit changement | **Confirmée, à compléter** | Anthropic, `skill-creator`, Superpowers (« Iron Law… EDITS to existing skills »), Hamel. Manquent : le test du **déclenchement** à part du résultat (Claude Code, `skill-creator`), plusieurs essais par cas (Superpowers : 5 ; `skill-creator` : 3), lire les transcripts et pas seulement le verdict (`skill-creator`, Anthropic, Hamel), tester sur le modèle de l'agent qui lit le skill (Anthropic). |
| **A10** — Un principe, jamais un cas | **Confirmée** | `skill-creator` (« Generalize from the feedback »), Superpowers (« Narrative Example » en anti-modèle), HumanLayer (les hotfixes font ignorer le fichier), Hamel (le jeu de la taupe). |
| *Toujours* : anglais pour l'IA | **Choix du studio** | Aucune source ne le demande ni ne l'interdit ; Anthropic demande un vocabulaire constant, ce que l'anglais seul garantit. On garde. |
| *Toujours* : aucun nom de projet ni de personne | **Confirmée** | Superpowers : « Pattern applies broadly (not project-specific) » ; « Project-specific conventions (put in your instructions file) ». |
| *Toujours* : dire d'où vient un skill, licence à côté | **Confirmée** | La spec a un champ `license` ; Superpowers et Matt sont sous MIT. |
| *Toujours* : un commit par skill, avec son résultat d'éval | **Choix du studio** | Hamel (« track the results of your tests over time ») va dans ce sens. |

---

## Ce qui manque à notre guide

1. **Le test du déclenchement.** Rien ne vérifie qu'un skill est chargé quand il faut et pas
   autrement. `skill-creator` : 20 requêtes, moitié quasi-ratés ; Claude Code : « measure separately
   whether Claude invokes it ». Pour nous, surtout pour les skills chargés sans être nommés (savoir-faire
   comme `tdd`, `debug`, `memory`).
2. **La variance.** Un cas joué une fois ne dit rien (Superpowers : « Single samples lie », 5 essais ;
   `skill-creator` : 3). `evals/README.md` montre déjà des cas « instables ».
3. **Lire les transcripts.** Juger aussi le chemin (fichiers lus, fichiers jamais ouverts, travail
   refait à chaque cas, qui appelle un script) : `skill-creator` (« read the transcripts, not just the
   final outputs »), Anthropic (« Observe how Claude navigates Skills »), Hamel.
4. **Juger les cas eux-mêmes.** Un cas qui passe avec **et** sans le skill ne prouve rien
   (`skill-creator`, analyste) ; un bon cas, le modèle peine à le passer (Hamel).
5. **La forme suit l'échec** (Superpowers) : la grille qui dit quand écrire une recette, un champ
   obligatoire, une condition, ou un interdit.
6. **Le plus important en haut**, et des consignes qui valent pour toute la tâche (« Run the tests after
   every edit », pas « Run the tests ») : le skill n'est jamais relu et peut être coupé après 5 000
   tokens (Claude Code).
7. **Le degré de liberté** : instructions exactes ou script quand c'est fragile, direction générale
   quand plusieurs chemins mènent au but (Anthropic).
8. **Ce qui doit tenir à chaque fois va en code** : hook, test gardien, script (Claude Code,
   HumanLayer, Superpowers).
9. **Les scripts** : dire lancer ou lire ; les lancer par leur interpréteur ; ils traitent leurs erreurs
   et disent quoi corriger (Anthropic, Superpowers).
10. **Les fichiers à côté** : un seul niveau, table des matières au-delà de 100 lignes, nom parlant
    (Anthropic, spec).
11. **Rien de daté** dans un skill, ou daté et rangé à part (Anthropic). `onboarding.md` porte « four
    of its eight mobile apps, 2026-11-02 » : daté, donc acceptable, mais à surveiller.
12. **Un défaut avec une issue, pas un menu** (Anthropic : « Provide a default (with escape hatch) »).
13. **Les mots-leviers et la chasse aux no-ops** (Matt).
14. **Comment nommer un autre skill** : son nom et le fait qu'il est requis (Superpowers : « REQUIRED
    SUB-SKILL » ; Matt : « Call the Skill tool with … »), jamais un `@`.
15. **Le frontmatter valide** : `name` = nom du dossier, minuscules et tirets, 64 caractères au plus ;
    description non vide, 1 024 au plus, sans `<` ni `>` (spec, `quick_validate.py`) ; qui peut lancer
    le skill (`disable-model-invocation`, `user-invocable`, Claude Code ; Matt).
16. **Un modèle d'agent** : le guide dit « agents/ » mais ne dit pas ce qu'un agent contient : outils
    limités, modèle choisi, consigne qui se suffit, contrat de retour court (Claude Code, Superpowers,
    billet sur le contexte, Dex).
17. **Le modèle du `flow.yaml`** et ce qui le distingue du `SKILL.md` de son workflow (le manifeste,
    pas encore le guide).
18. **Tester sur le modèle qui lit** : nos agents ont des `model:` différents ; un skill lu par Haiku ou
    Sonnet se teste avec lui (Anthropic).

---

## Un modèle proposé par sorte de fichier

Comment le contrôle saura la sorte : `flow.yaml` à côté → **workflow** ; fichier sous `agents/` →
**agent** ; un `.md` autre que `SKILL.md` dans un dossier de skill → **référence** ; un `flow.yaml` →
**flow**. Entre **étape** et **savoir-faire**, rien ne se lit à coup sûr (`tdd` est dans des `uses`
comme `plan`) : je propose de le déclarer, `metadata: { kind: step }` ou `{ kind: know-how }`. Le champ
`metadata` est dans la spec et dans Claude Code, qui ne l'interprète pas. C'est le seul endroit où je
propose de déclarer au lieu de calculer : à trancher par Theo, puisque le manifeste préfère le calcul.

Pour les six modèles : frontmatter en tête, puis les sections **dans cet ordre**. Les sections
facultatives sont marquées ainsi.

### Workflow (`SKILL.md` à côté d'un `flow.yaml`)

| Section | Contenu | Source |
|---|---|---|
| frontmatter | `name` (= dossier), `description: Use when…` (situations, ≤ 300 caractères visés, aucune étape) | spec ; Superpowers ; Matt |
| `# <Verbe + livrable>` + 1-3 lignes | ce que le workflow livre, qui s'en sert après, qui tu es (« You are its brain ») | Superpowers (*Overview*) ; Matt (livrables comme liens) |
| `## The flow` | une ligne : « The steps are in `flow.yaml` beside this file: read it first. » Rien de plus. | manifeste (seule source de la forme) ; A8 |
| `## What doesn't bend` | les consignes valables pendant tout le run : qui décide, qui code, quand on demande à la personne, ce qui arrête tout ; chacune avec quoi faire | Claude Code (« standing instructions ») ; Superpowers (forme selon l'échec) |
| `## Between steps` | ce que le yaml ne peut pas dire : où renvoyer après un échec, combien d'essais, quoi écrire pour qu'une session neuve reprenne | manifeste (« ce qui reste en prose ») ; Dex (compactage) |
| `## Done when` | le livrable du workflow entier, vérifiable | Matt |
| `## What you'll tell yourself` *(facultatif)* | seulement des excuses vues dans un vrai run | Superpowers |

**Longueur** : 500 mots au plus ; c'est chargé pendant tout le run (Superpowers ; A2).
**Jamais dedans** : la liste des étapes ou leur ordre (c'est le `flow.yaml`), la méthode d'une étape
(c'est son skill), les noms des agents en guise d'étapes (le manifeste a vu `skillMap.ts` s'y perdre).

### Étape (un skill, un livrable)

| Section | Contenu | Source |
|---|---|---|
| frontmatter | `name`, `description: Use when…` (la situation où ce livrable manque), `metadata.kind: step` | spec ; Superpowers |
| `# <Verbe + livrable>` + 1-3 lignes | le livrable, et qui le lit après (« a fresh session knows only what you write ») | Superpowers ; Anthropic (sous-agent sans historique) |
| `## Your bounds` *(facultatif)* | ce que l'étape ne touche pas, chaque fois avec ce qu'elle fait à la place | Matt (positif) ; A4 |
| `## 1. …`, `## 2. …` | les sous-étapes, chacune finissant sur **« Done when »** | Matt ; Anthropic (listes, validation) |
| `## Handing back` | la forme exacte du rendu, avec **un** exemple si la forme est exacte | Anthropic (gabarit) ; Superpowers (contrat de retour) ; A6 |
| `## What you'll tell yourself` *(facultatif)* | excuses vues | Superpowers |

**Longueur** : 400 à 800 mots ; au-delà, un fichier de référence à côté (A3).
**Jamais dedans** : ce que fait l'étape suivante, l'ordre du workflow, une méthode générale qui a son
propre skill (on la nomme : « REQUIRED: `debug` »), l'historique d'un ticket.

### Savoir-faire / discipline (tdd, debug, grilling…)

| Section | Contenu | Source |
|---|---|---|
| frontmatter | `name`, `description: Use when…` avec les **symptômes** (pour une discipline : le moment où l'on va enfreindre), `metadata.kind: know-how` | Superpowers (`discovery.md`, `bulletproofing.md`) |
| `# <Nom>` + le principe en 1-2 phrases | ce que le savoir-faire garantit | Superpowers (*Overview*) |
| `## The rule` *(discipline)* ou `## When to use it` *(technique)* | la règle nette ; ou les cas, et quand ne pas s'en servir | Superpowers (types, tests des patterns) |
| `## The loop` / `## The method` | les étapes, chacune avec son « Done when » | Matt |
| `## Red flags` *(obligatoire pour une discipline)* | les signaux et le tableau des excuses, mot pour mot, tirés des runs | Superpowers |

**Longueur** : 500 mots au plus (Superpowers) ; il s'ajoute au skill d'étape déjà chargé.
**Jamais dedans** : un projet, un workflow, une étape précise (« in a mission… ») : il sert partout ; qui
l'appelle.

### Fichier de référence (à côté d'un skill, lu seulement si besoin : `domains/onboarding.md`, `tasks.md`…)

| Section | Contenu | Source |
|---|---|---|
| pas de frontmatter | il n'est jamais listé, seulement pointé | spec (`references/`) |
| `# <Nom>` + 1 ligne | ce que c'est et quand on le lit (« Part of `<skill>`: read when … ») | Superpowers (`discovery.md` : « Part of superpowers:writing-skills… ») ; Matt (pointeur) |
| `## Contents` *(si > 100 lignes)* | la table des matières | Anthropic |
| les sections de sa **famille**, fixes | ex. pour un domaine : *The product question*, *What to look for in the sources*, *The usual forms*, *The recommendation*, *The implementation*, *What gets written* (la forme posée par `onboarding.md`) | Matt (co-location) ; « uniformiser » |

**Longueur** : libre, mais un seul sujet par fichier (spec : « Keep individual reference files
focused »).
**Jamais dedans** : un lien vers un autre fichier de référence (un seul niveau : Anthropic, spec), les
étapes du skill parent, un chiffre ou un fait sans sa date.

### Agent (`agents/*.md`)

| Section | Contenu | Source |
|---|---|---|
| frontmatter | `name` (= nom du fichier), `description: Use when…` (quand déléguer, une phrase), `skills:` (sa méthode, préchargée), `tools:` (le strict nécessaire), `model:` (choisi, pas hérité par défaut) | Claude Code (champs, « Limit tool access ») ; Superpowers (« an omitted model silently inherits the session's most expensive one ») |
| 1 phrase : qui tu es | le rôle et l'étape (« You are the review step of one ticket… fresh eyes ») | Claude Code (exemples) ; Dex (contrôle du contexte, pas un personnage) |
| 1 phrase : où est ta méthode | « Your method is the `review` skill; where you are and what you hand back, the `step` skill. » | Claude Code (`skills:`) ; A8 |
| tes bornes | ce que tu ne fais jamais (ne pas lancer de sous-agent, ne pas toucher au code…), avec quoi faire | Superpowers (« You Do Not Dispatch Subagents ») |
| ton retour | le contrat : un statut parmi une liste fermée, ce que chaque statut veut dire, court | Superpowers (`DONE | … | NEEDS_CONTEXT`, < 15 lignes) ; billet sur le contexte (1 000-2 000 tokens) |

**Longueur** : 150 mots au plus pour le corps ; la méthode vit dans les skills (nos agents font déjà 51
à 137 mots).
**Jamais dedans** : la méthode (elle est dans le skill), l'historique d'une mission (le brief porte des
pointeurs : Superpowers, « one task, not the session's history »), un nom de projet.

### `flow.yaml`

| Partie | Contenu | Source |
|---|---|---|
| les 3 lignes de commentaire | « A BPMN-like process written in YAML… » | manifeste |
| une clé racine | le nom du workflow = le nom du dossier | manifeste ; spec (nom = dossier) |
| chaque étape | `title` (lu à l'écran, langue de la personne), `by`, puis `uses` **ou** `steps`, puis `next`, `each`, `when` au besoin | manifeste (sept clés) |
| `when` | une phrase en anglais que l'IA juge | manifeste ; « L'IA lit en anglais » |

**Longueur** : celle de l'arbre, pas plus ; une étape composée de plus de ~10 sous-étapes est un signe
de découpe (12-factor : « 3-10, maybe 20 steps max »).
**Jamais dedans** : une huitième clé sans les deux tests du manifeste, une variable, une expression, un
état, une méthode, un nom de projet.

---

## Les contrôles automatisables

Un test de conformité (à côté de `skillsAgnostic.test.ts`) peut vérifier tout ceci. Entre crochets, ce
qu'il trouverait **aujourd'hui** dans le dépôt.

**Pour tout `SKILL.md`**
- Le fichier commence par `---` et le YAML se lit (Claude Code : sinon le skill charge sans
  description). [26/26 ok]
- Clés permises seulement : `name`, `description`, `metadata`, `license`, `disable-model-invocation`,
  `user-invocable`, et celles qu'on décide d'autoriser (spec ; `quick_validate.py`). [26/26 : `name` et
  `description` seuls]
- `name` = nom du dossier, `^[a-z0-9]+(-[a-z0-9]+)*$`, 64 caractères au plus (spec). [26/26 ok]
- `description` non vide, ≤ 1 024 caractères (spec), visé ≤ 300, sans `<` ni `>` (spec ; Claude Code).
  [26/26 ok ; la plus longue fait 284]
- `description` commence par `Use when` (Superpowers) — ou `Use when|Use before` si on garde la variante
  du guide actuel. [`brain` échoue (« The map, in every Jarvis session's prompt… ») ; `memory` passe
  seulement avec « Use before »]
- Troisième personne dans la description : ni « I », ni « you can » (Anthropic).
- Nombre de mots sous la cible de sa sorte (Superpowers : `wc -w`). [au-dessus de 800 : `foundation`
  972, `mission` 931, `plan` 840, `foundation-architecture` 827, `review` 820, `codebase-design` 815]
- Taille sous 20 000 octets (Superpowers, `tests/skill-size`). [ok]
- Les titres obligatoires de sa sorte sont là, dans l'ordre.
- Chaque `## N.` d'une étape ou d'un workflow contient « Done when » (Matt ; A5). [aujourd'hui 8
  skills n'ont aucun « Done when » : `brain`, `codebase-design`, `demo`, `foundation-tidy-up`, `retro`,
  `simulator`, `step`, `tdd` ; certains sont des savoir-faire, d'où le besoin de connaître la sorte]
- Tout lien relatif (`[x](y.md)`, `` `y.md` `` à côté du skill) pointe vers un fichier qui existe.
- Aucun lien `@…` (Superpowers).
- Un script est appelé par son interpréteur (`node scripts/…`, `bash …`), jamais par son chemin nu
  (Superpowers).
- Aucun nom de projet ni de personne (existe : `skillsAgnostic.test.ts`).
- Un skill qui dit « Adapted from » ou « comes from … (MIT » a un `LICENSE-*` à côté (règle du guide).
- Câblage : chaque skill est dans `.claude-plugin/plugin.json` et nommé par au moins un `uses`, un
  `skills:` d'agent ou un autre skill (méthode, étape 5 du guide).
- Éval : `evals/<skill>/cases.md` existe, avec au moins 3 cas portant « Expected » et « Fails if »
  (Anthropic : trois scénarios ; `evals/README.md`), et une ligne datée dans le tableau du README.

**Pour un fichier de référence**
- Aucun lien vers un autre `.md` du même skill (un seul niveau : Anthropic, spec).
- Au-delà de 100 lignes, une section `## Contents` (Anthropic). [aucun ne dépasse aujourd'hui : le plus
  long fait 657 mots]
- La première ligne après le titre dit quand le lire.
- Il est pointé depuis le `SKILL.md` de son dossier (sinon il n'est jamais lu : Anthropic, « Ignored
  content »).

**Pour un agent**
- `name` = nom du fichier ; `description` présente et commençant par `Use when` ; `skills:` qui
  existent ; `model:` présent ; corps ≤ 150 mots (Claude Code ; Superpowers). [`model` manque à 6
  agents sur 9 ; les corps font 51 à 137 mots]
- Aucun `:` dans `name` (Claude Code).

**Pour un `flow.yaml`**
- Les trois lignes de commentaire en tête (manifeste). [ok sur les deux lus]
- Une clé racine = nom du dossier.
- Seulement les sept clés `title`, `steps`, `by`, `uses`, `next`, `each`, `when` (manifeste).
- `by` ∈ {`human`, `jarvis`} ou un fichier de `agents/` ; chaque `uses` est un dossier de `skills/`
  (le manifeste dit qu'un test gardien le vérifie : à confirmer qu'il existe).
- `steps: <nom>` désigne un dossier qui a un `flow.yaml`.
- Chaque cible de `next` est une étape sœur.
- Chaque étape a un `title`.
- Le `SKILL.md` du workflow ne recopie pas les `title` du yaml (heuristique : pas plus de deux titres
  d'étapes cités).

---

## Points non vérifiés

- **Claude Code, page skills** : pas lus les parties monorepos et dossiers ajoutés, skills synchronisés
  depuis claude.ai, restriction et visibilité par réglages, substitutions de chaînes, détail de
  l'injection de contexte dynamique, sortie visuelle. Elles ne touchent pas l'écriture.
- **Claude Code, page sous-agents** : pas lus la portée des fichiers, le choix du modèle en détail, la
  restriction des outils et des MCP, les modes de permission, les hooks, la reprise, le compactage, les
  forks.
- **agentskills.io, *Evaluating skill output quality*** et le billet d'annonce de la nouvelle version de
  `skill-creator` (https://claude.com/blog/improving-skill-creator-test-measure-and-refine-agent-skills) :
  cités par la doc, pas lus.
- **anthropics/skills** : des 19 skills, je n'ai lu que les descriptions et les longueurs (la plupart
  entre 300 et 3 000 mots ; `claude-api` 14 600), pas les corps.
- **skill-creator** : `agents/comparator.md` pas lu, `grader.md` et `analyzer.md` en partie.
- **Superpowers** : `references/anthropic-best-practices.md` pas relu (c'est une copie de la page
  d'Anthropic, lue à la source) ; `CLAUDE_MD_TESTING.md` en partie ; `graphviz-conventions.dot` pas lu ;
  les autres skills pas lus, sauf le gabarit de l'exécutant de `subagent-driven-development`. Les
  résultats de leurs « head-to-head wording tests » sont rapportés, pas publiés : je n'ai pas vu les
  données.
- **Matt Pocock** : `PHASE-BOUNDARIES.md` et ses autres skills pas lus (`tdd` en partie). Pas de date de
  version visible hors du CHANGELOG (1.3.1).
- **HumanLayer** : la date et l'auteur de *Writing a good CLAUDE.md* ne s'affichent pas dans la page
  extraite ; les chiffres « ~150-200 instructions » y sont présentés comme une recherche « not
  investigated in an incredibly rigorous manner ». *12-factor agents* : seulement les facteurs 2, 3, 8
  (en partie) et 10.
- **Simon Willison** : un seul billet lu en entier ; les autres (décembre 2025, 2026) seulement par les
  extraits de sa page d'étiquette.
- **Hamel Husain** : sauté *Evaluating RAG* et *Fine-tuning*, hors sujet. Le billet date de 2024 et
  parle de produits, pas de skills : je l'applique par analogie.
- **Persuasion (Superpowers, `persuasion-principles.md`)** : cite Meincke et al. (2025), « 33 % → 72 % »
  de conformité ; je n'ai pas lu l'article, et il porte sur des requêtes refusables, pas sur des skills.
- Les pages web ont été converties de HTML en texte : images et schémas perdus.
- La proposition `metadata.kind` est la mienne, pas celle d'une source : elle est là pour rendre les
  contrôles par sorte possibles.
