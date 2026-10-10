# 003 · Une session par ticket, des sous-agents dedans

**Remplacée par [011](011-les-workflows-se-branchent-par-une-fiche.md)** : c'est le workflow qui décide de ses sessions. L'arbre des agents est repris par [010](010-deux-etats-par-ticket.md). Octobre 2026.

## La décision
Un ticket a **une** session Claude. Elle invoque des sous-agents ; ce ne sont pas des sessions
sœurs. Dans l'interface, un arbre : la session à la racine, ses sous-agents en dessous, avec un
chevron par niveau de profondeur.

## Pourquoi des sous-agents
**Les frontières de contexte sont des frontières de sous-agents.** Un sous-agent démarre d'une
fenêtre vide et la sienne meurt avec lui : le contexte se vide par construction, sans `/clear`
à déclencher ni session à relancer.

**Vérifié, pas supposé** : interrogé sur le contenu de la session qui l'a lancé, un sous-agent
répond « je ne sais pas » — il ignore jusqu'à l'existence d'une conversation. Seul le type
`fork` hérite du parent, et la chaîne ne l'utilise pas.

Et ce qui remonte est aussi étroit : seulement le rapport final, jamais les appels d'outils.
Un agent peut lire quarante fichiers sans que l'orchestrateur grossisse de plus de deux lignes.
D'où la règle des pointeurs — un numéro de ticket, un chemin, une branche — empruntée à
`implement-spec`.

## Une frontière qu'on ne coupe pas
Interview, spec et tickets vivent dans **la même** fenêtre. `ask-matt` le dit : *« Keep steps
1–3 in one unbroken context window »*, et `/to-spec` : *« Do NOT interview the user; just
synthesize what you already know »*. La spec est la synthèse de l'interview : couper avant, et
elle s'écrit à vide.

## Conséquence dans l'interface
On ne peut pas **écrire** à un sous-agent : il tourne jusqu'à son rapport. La saisie du terminal
est donc active sur la session, éteinte sur un sous-agent, avec le motif affiché.

Pour voir les sous-agents travailler, deux branchements : la **session** sur un vrai PTY (TUI
complète, `shift+tab`, slash commands), les **sous-agents** sur un xterm alimenté par le flux
structuré, trié par `parent_tool_use_id`. Le drapeau `--forward-subagent-text` existe pour ça.
