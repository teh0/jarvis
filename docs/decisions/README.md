# Les décisions de l'atelier

Une décision par fichier, numérotée, dans l'ordre où elle a été prise. On écrit **ce qu'on a
décidé, pourquoi, et ce qu'on a mesuré** — pas la solution finale, qui vit dans le code.

Une décision renversée n'est pas supprimée : elle est marquée *renversée* ou *remplacée*, avec le
lien vers celle qui prend sa place. Se tromper est normal ; perdre la raison du choix ne l'est pas.

## La base, posée le 2026-10-10

| # | Décision | État |
|---|---|---|
| [010](010-deux-etats-par-ticket.md) | Deux états par ticket : le tien (les colonnes), celui de l'IA (la progression) | adoptée |
| [011](011-les-workflows-se-branchent-par-une-fiche.md) | Les workflows se branchent par une fiche, et superpowers est le premier | renversée par 016 puis 017 |
| [012](012-une-fiche-par-projet.md) | Une fiche par projet, écrite avec l'IA et testée à l'import | remplacée par 018, 022 et 023 |
| [013](013-ce-qui-reste-dans-latelier.md) | Ce qui reste dans l'atelier, ce qui part dans le dépôt | adoptée |
| [014](014-des-champs-fixes-seulement-pour-lapp.md) | Des champs fixes seulement pour ce que l'app utilise | à l'essai |
| [015](015-la-fin-dun-ticket.md) | La fin d'un ticket : la démo en file d'attente, puis la PR | la PR tient ; la démo automatique remplacée par 023 |
| [016](016-un-workflow-100-jarvis.md) | Un workflow 100 % Jarvis, sans workflow tiers | adoptée, renverse 011 en partie |
| [017](017-le-parcours-une-session-par-etape.md) | Le parcours : une session par étape, une boucle qui lit le ticket | remplacée par 021 puis 023 |
| [018](018-lia-deduit-la-fondation-prescrit.md) | L'IA déduit, la fondation prescrit | adoptée, précise 014 |
| [019](019-les-skills-sont-les-etapes.md) | Les skills sont les étapes, Jarvis est le chef d'orchestre et l'écran | les skills tiennent ; le chef d'orchestre devient la session (023) |
| [020](020-le-developpement-sur-le-ddd.md) | Le développement repose sur le DDD : des domaines, un langage omniprésent | adoptée |
| [021](021-une-session-par-ticket.md) | Une session par ticket, des sous-agents pour les yeux neufs | adoptée, remplace la session par étape de 017 |
| [022](022-la-fondation-s-ecrit-les-mains-dans-le-code.md) | La fondation s'écrit les mains dans le code | remplacée en partie par 025 |
| [023](023-la-session-porte-le-ticket.md) | La session porte le ticket, Jarvis montre et garde tes gestes | remplacée par 027 (la mission) ; les yeux neufs et les gestes gardés tiennent |
| [024](024-un-seul-jarvis.md) | Un seul Jarvis, le skill fait le métier | adoptée |
| [025](025-une-piece-un-skill.md) | Une pièce, un skill : la mise en place interroge, chaque pièce a son skill | adoptée, remplace 022 en partie |
| [026](026-jarvis-apprend.md) | Jarvis apprend : le dépôt est la source, la mémoire retient | adoptée |
| [027](027-la-mission.md) | La mission : un cerveau qui délègue, une carte, des tickets réécrits au fil de l'eau | adoptée, remplace 023 |
| [028](028-jarvis-os.md) | Jarvis OS : la file, la carte, les faits — un OS pour devs, angulaire | renversée le jour même par 029 ; sa recherche reste |
| [029](029-windows-10-sombre.md) | Jarvis OS : la structure de Windows 10 (barre en bas, bureau, fenêtres en moitiés et quarts, centre de notifications), la finesse de Jarvis (gris-noir, verre, filets, Geist) | adoptée, tranches 1 à 4 construites ; la peau reprise le jour même |

## Avant la base

| # | Décision | État |
|---|---|---|
| [001](001-une-app-desktop-electron.md) | Une app desktop, en Electron | socle adopté, règle renversée par 013 |
| [002](002-le-ticket-est-lunite.md) | Le ticket est l'unité, pas la session | adoptée, colonnes renversées par 010 |
| [003](003-une-session-par-ticket.md) | Une session par ticket, des sous-agents dedans | remplacée par 011 |
| [004](004-pas-de-roles-figes.md) | Pas de rôles figés, des agents composés au lancement | remplacée par 011 |
| [005](005-variables-par-projet.md) | Les identifiants sont des variables d'environnement par projet | adoptée, complétée par 012 |
| [006](006-cout-visible.md) | Le coût est visible par ticket et par agent | adoptée |
| [007](007-lentretien-vient-de-grilling.md) | L'entretien vient de grilling | remplacée par 011 |
| [008](008-la-disposition.md) | La disposition de l'atelier | remplacée par 010 |
| [009](009-le-calibre-et-les-garde-fous.md) | Le calibre et les garde-fous viennent de superpowers | renversée |
