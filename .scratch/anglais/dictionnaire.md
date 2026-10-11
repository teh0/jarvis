# Le code en anglais — le dictionnaire

Une traduction par mot, toujours la même, dans tout le code. L'écran, les docs et le glossaire
restent en français ; les méthodes des agents aussi, sauf les noms d'outils.

## Les mots du domaine

| Français (glossaire) | Code |
|---|---|
| ticket | `ticket` |
| état de gestion | `boardState` |
| à faire · en cours · t'attend · à vérifier | `todo` · `inProgress` · `waitingOnYou` · `toReview` |
| progression · étape (du workflow) | `progress` · `stage` |
| mise au propre · brut · prêt | `cleanup` · `raw` · `ready` |
| demande (du ticket) | `request` |
| découverte (amendement) | `amendment` |
| vue · onglet · dock · moitié (scindée) | `view` · `tab` · `dock` · `pane` |
| journal | `journal` |
| workflow · fiche de workflow · copie figée · moteur | `workflow` · `workflowSheet` · `frozenCopy` · `engine` |
| session · sous-agent · fil · vue lisible | `session` · `subagent` · `thread` · `readableView` |
| consigne (rôle / départ) · méthode | `role` · `kickoff` · `method` |
| question (carte) · réponse | `ask` · `answer` |
| projet · périmètre · connexion | `project` · `scope` · `connection` |
| fiche projet | `projectSheet` |
| champs : voir · lancer · entrer · vérifier · garde-fous · livraison · essai | `view` · `launch` · `signIn` · `verify` · `guardrails` · `release` · `trial` |
| historique de la fiche · proposition | `sheetHistory` · `proposal` |
| fichiers Figma · maquette | `figmaFiles` · `design` |
| dossier de travail | `worktree` |
| démo · tentative · file des démos · plan de vérification · étape de démo · preuve · capture | `demo` · `attempt` · `demoQueue` · `verificationPlan` · `demoStep` · `proof` · `screenshot` |
| aperçu · appareil | `preview` · `device` |
| PR · leçon · rétrocompatibilité | `pr` · `lesson` · `backwardCompat` |
| à livrer · livraison · une livraison · partie (monorepo) · notes de livraison | `toShip` · `release` · `release` · `part` · `releaseNotes` |
| icône de projet | `projectIcon` |
| réglages · raccourci · bannière · rappel (état gris) | `settings` · `shortcut` · `banner` · `muted` |

## Les états (valeurs en base)

| Français | Code |
|---|---|
| démo : `en_file` `en_cours` `passee` `echec` `bloquee` `annulee` | `queued` `running` `passed` `failed` `blocked` `cancelled` |
| étape de démo : `a_faire` `ok` `echec` `bloque` | `todo` `ok` `failed` `blocked` |
| livraison : `en_cours` `faite` `echouee` | `running` `done` `failed` |
| CI : `verte` `rouge` `en_cours` | `green` `red` `running` |
| état d'un élément : en attente · actif · t'attend · erreur · fini · arrêté | `pending` · `active` · `waitingOnYou` · `error` · `done` · `stopped` |

## La base (tables et colonnes renommées par migration, données gardées)

| Avant | Après |
|---|---|
| `fiche_projet` (voir, lancer, entrer, verifier, garde_fous, essai, essayee_le, maj_le, livraison) | `project_sheet` (view, launch, sign_in, verify, guardrails, trial, tried_at, updated_at, release) |
| `fiche_historique` (champ, avant, apres, pourquoi, le) | `sheet_history` (field, before, after, reason, at) |
| `fiche_figma` (projet, nom, lien, ajoute_le) | `figma_file` (project, name, link, added_at) |
| `projet_icone` | `project_icon` |
| `demo` (tentative, etat, priorite, en_file_le, debut, fin, raison, retour, plan_le) | `demo` (attempt, state, priority, queued_at, started_at, ended_at, reason, feedback, planned_at) |
| `demo_etape` (attendu, statut, fin, capture_chemin) | `demo_step` (expected, status, ended_at, screenshot_path) |
| `apercu` (titre, ouvert_le) | `preview` (title, opened_at) |
| `document` (chemin, contenu, empreinte, ecrit_le) | `document` (path, content, hash, written_at) |
| `livraison` / `livraison_ticket` (projet, etat, dossier, raison, cree_le, fini_le) | `release` / `release_ticket` (project, state, worktree, reason, created_at, ended_at) |
| `ticket` (valide, demande, calibre, numero, pr_etat, pr_ci) | `ticket` (valid, request, calibrated, number, pr_state, pr_ci) |

## Les outils des agents (serveur MCP « atelier »)

| Avant | Après |
|---|---|
| `demander` | `ask` |
| `ticket_read` · `ticket_write` · `phase_done` | inchangés |
| `apercu` · `appareil` | `preview` · `device` |
| `workflow_lire` | `workflow_read` |
| `fiche_projet_lire` · `fiche_projet_ecrire` · `fiche_projet_proposer` | `project_sheet_read` · `project_sheet_write` · `project_sheet_propose` |
| `demo_plan` · `demo_etape` | `demo_plan` · `demo_step` |
| `livraison_lire` · `livraison_finir` | `release_read` · `release_finish` |

## Ce qui ne change pas

- Tout ce qui s'affiche à l'écran, en français.
- `docs/`, `GLOSSARY.md`, `CONTEXT.md` : en français.
- `methodes/*.md`, les skills et les fiches de workflow : leur texte reste en français ; seuls les
  noms d'outils et de fichiers cités suivent.
- Le dossier `methodes/` lui-même et `fiches/` : renommés `methods/` et `workflows/`.
