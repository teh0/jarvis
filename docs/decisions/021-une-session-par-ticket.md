# 021 · Une session par ticket, des sous-agents pour les yeux neufs

**Adoptée.** 2026-10-12. Remplace, dans [017](017-le-parcours-une-session-par-etape.md), « une
session neuve par étape ». Garde le reste de 017 : l'état dans le ticket, la boucle tenue par
Jarvis, les colonnes de 010, les verdicts.

## Le problème
Sur BAS-2, la démo s'est bloquée : la migration du ticket n'était pas en prod. Theo voulait lui
répondre, puis lui demander une précision, puis revenir au code. Chaque étape étant une session
neuve et close, il fallait savoir à quelle session parler, la rouvrir, et elle avait oublié le
reste. « Le fait d'avoir plusieurs sessions rend le process de feedback pas très pratique » (Theo).
Superpowers tient tout son cycle dans une seule session, et confie à des sous-agents neufs ce qui
demande un regard extérieur.

## La décision
**Un ticket a une seule session Claude Code, du plan à la démo.** C'est elle que Theo voit, et à
elle qu'il parle, à tout moment, dans son terminal.

- **Jarvis tient toujours la boucle** (`chain.yaml`) : quand la session rend un verdict, Jarvis
  choisit la suite et la lui envoie comme un message (« Étape suivante : la relecture… »), au lieu
  d'ouvrir une session neuve. Une session morte (Jarvis redémarré, plantage) est reprise
  (`--resume`) avec ce message.
- **Une étape se fait par la session ou par un sous-agent** (`by` dans `chain.yaml`) :
  - `plan` : la session elle-même. Ses questions arrivent là où Theo répond.
  - `implement` : la session coordonne, un sous-agent par tâche (le skill `implement`).
  - `review` : un sous-agent neuf. Il n'a pas écrit le code.
  - `foundation` : un sous-agent, pour ne pas encombrer la mémoire de la session.
  - la démo : un sous-agent neuf, quand la file des démos donne son tour au ticket.
  Un sous-agent ne parle pas à Theo : il rend son rapport à la session, qui rend le verdict et, s'il
  le faut, pose la question.
- **Le ticket reste la mémoire écrite** : le plan dans son emplacement, les comptes rendus, les
  verdicts par l'outil `verdict`. Le board, la bannière, les onglets Plan et Démo ne lisent que ça.
- **« T'attend » ne ferme rien** : la session reste ouverte ; Theo lui répond dans le terminal (ou
  par la carte), elle reprend l'étape et rend un nouveau verdict.
- **Une démo bloquée ou ratée se reprend dans la conversation** : la session relance le sous-agent
  de démo, ce qui ouvre une nouvelle tentative.
- **L'écran** : un seul onglet de session, « Ticket ». Sa vue lisible se range par étape, d'après
  le moment où Jarvis a donné chacune ; le terminal reste à côté.
- **La mise au propre reste à part** : elle précède le parcours et rédige la demande.

## Pourquoi
- **Un seul interlocuteur** : répondre, corriger, préciser, revenir au code se fait dans la même
  discussion, qui se souvient de tout.
- **Les yeux neufs restent** : relecture et démo sont des sous-agents qui n'ont rien construit.
- **Rien de caché** : ce que les étapes décident est écrit dans le ticket, comme en 017.

## Ce qu'on accepte
- **La mémoire grossit** sur un long ticket. Le travail lourd vit dans les sous-agents, et Claude
  Code résume seul au besoin. Après un résumé, un hook (`SessionStart`, `compact`) dit à la session
  où est sa mémoire : le dernier « Étape : » de Jarvis, le ticket et son plan coché, `git log`.
  C'est le carnet de Superpowers, tenu par Jarvis plutôt que par un fichier à part.
- **Un sous-agent ne lance pas de sous-agent** : la relecture ne consulte plus l'agent `answerer`
  elle-même ; un point à trancher remonte à la session, qui le consulte ou demande à Theo.
- **Un seul modèle pour la session** ; chaque sous-agent a le sien (`model` dans `chain.yaml`).
