# Notes pour la fusion des plans

- G1 : `Apercu` → `Preview` (titre → title) ; TicketCapture déclare son propre type d'aperçu avec `titre` : G6 doit le renommer `title`.
- G1 : entities `ajoute_le` → added_at, `fait_le` → made_at, `en_clair` → exposed (colonnes déjà renommées par une migration ancienne).
- G1 : `MISE_AU_PROPRE` → `CLEANUP`, `EtatGestion` → `BoardState`, `Gestion` → `BoardStatus`, `Progression` → `Progress`, `Etape` → `ProgressStage`, `progression()` → `progressOf`, `identifiant` → `shortId`, `tempsRelatif` → `relativeTime`, `FichierFigma` → `FigmaFile`.
- Mots hors dictionnaire (G1) : terminee→ended, vivante→alive, occupee→busy, demarree→started, sousAgents→subagents, Tour→Turn, quoi→kind, quand→at, resume→summary, ajouts→additions, retraits→deletions, court→short, sujet→subject.
- G3 : bug corrigé (prendreDemande lisait `demande`), commit a5312b7 ; son entrée `demande` ne trouvera plus le champ : normal.
- G3/G4 : `Fiche` (workflow) → `WorkflowSheet` : onglets→tabs, garder→keep, progression→progress, reperes→markers, etapes→stages, consignes→role, demarrer→skills, exclure→exclude. `Repere` → `Marker` (motif→pattern, libelle→label).
- G4 : formes redéclarées de l'autre côté de l'IPC (preload, renderer) — à aligner à la main après application, le typecheck les montrera : attach (trouve→found, vivant→alive), dirtyFiles (combien→count, fichiers→files), branchContainment (seule→unique, ailleurs→elsewhere), fileDiff (texte→text, coupe→truncated), SCOPES (pourquoi→reason, requis→required), InstalledSkill (ou→origin), openPr (titre→title, corps→body, lecon→lesson, numero→number, etat→state, existait→existed, erreur→error), removeWorktree (raison→reason).
- G3 : preload redéclare contexte/consommation/lireFil : même alignement.
- Objets de tests non typés (FICHE, ONGLETS, toEqual) : à corriger à la main après application.
- G7 : composants Fabrique→NewTicketDialog, Modifs→Changes, Navigateur→Browser, DialoguePR→PrDialog, JaugeContexte→ContextGauge ; vue liste/tableau → layout. Les noms d'import par défaut dans App.tsx ne suivront pas : à régler à la main. Renommage des fichiers .tsx : passe à part.
- CONFLIT à trancher : fenêtre de contexte, `socle` → G3 `baseline`, G7 `base`. Retenir `baseline` (G3 possède la déclaration).
- G7 : liste des livraisons en cours : enCours→running, livres→shipped, attend→waitingOnYou, vivante→alive ; démo : rang→queueRank, tentatives→attempts ; historique `qui`→author.
- G6 : imports par défaut dans TicketCapture renommés (PrDialog, Browser, ReadableView, Changes, FigmaView) : cohérent avec G7/G8 à vérifier. RISQUE : `scinder` (shared/disposition, G2) → `split` entrerait en collision avec `split` importé de templates dans TicketCapture → préférer `splitPane` pour la fonction de disposition.
- G6 : actions de la palette ⌘K : nom/icone/raccourci/faire → name/icon/shortcut/run (type ContexteTicket dans lib/actionsTicket, G8).
- Une entrée dont la déclaration a déjà été renommée par une autre ressort « introuvable » : sans gravité.
- G5 : conflits avec les propriétaires des déclarations → on garde le nom du propriétaire :
  seule onlyHere→unique (G4) ; ou location→origin (G4) ; premier/dernier first/last→firstCommitAt/lastCommitAt (G4) ;
  fenetre contextWindow→windowSize (G3) ; qui who→author (G7) ; livres shippedTickets→shipped (G7) ; rang rank→queueRank (G7, démo).
  socle base→baseline (G3).
- G5 : les étapes passées à l'outil MCP `demo_plan` gardent la clé `etapes` (paramètre de l'outil).

# Lot 3 — noms partagés à faire ensuite (passe des valeurs)
- entities Turn.kind : 'humain'/'pensee'/'outil' → 'human'/'thinking'/'tool' (Onglets, TicketCapture).
- entities Ask.questions[].contexte → context : paramètre de l'outil `ask` → passe des outils.
- outils FigmaChoice.source 'projet' → 'project', préfixe de clé `projet:` (FigmaVue).
- types Server.scope 'locale' → 'local' ; Server.secret 'aucun'/'en-dur' → 'none'/'inline' (cf. SecretKind, mcp.ts) — attention : survey_server.secret est STOCKÉ en base (vieille table).
- Valeurs internes encore françaises : états de gestion ('a_faire'…), états de démo du ticket ('en_file'…), étapes de progression ('entretien'…), NomEtat ('en_attente', 'actif'…).
- Lot 3 G7 : bug corrigé par l'agent (Tableau : lignes « Échange »/« Libre » sans libellé, clés quoi/aide restées). Corrigé par moi : FicheProjet `m.field === 'voir'` → 'view' (historique).
- Partagé : prop `fermer` de DialoguePR → onClose (passé par TicketCapture l.2122).
- Valeurs internes : 'liste'/'tableau', 'racine'/'editeurs', 'branche'/'travail'.
- Lot 3 G8 : ids de sections et onglets renommés (Settings 'projets'→'projects'…, page 'connexions'→'connections', ProjectPage 'perimetres'/'fiche'→'scopes'/'sheet', filtres Connections) — À VÉRIFIER : sont-ils gardés en localStorage ? Si oui, un choix retenu se perd une fois.
- Partagé : TicketCapture prop `panneauDroit` → rightPanel (App.tsx) ; TicketAction.icon valeurs 'lancer'… → 'launch'… (actionsTicket, TicketCapture, Palette) ; shared/mcp CATALOGUE → CATALOG (option).
- Lot 3 G6 : bug de MON correcteur de clés corrigé (`vue:${id}` devenu `view:${id}` dans un gabarit, TicketCapture l.1570/1584 : point « ouvert » du dock). Seules occurrences.
- Lot 3 G2 : valeurs internes à traduire (passe des valeurs) : TicketDemoState (aucune, a_venir, en_file, en_cours, au_repos, retour_code, passee, t_attend), nextAfterDemo (a_verifier, retour_code, t_attend), feedback (envoye, repris — STOCKÉ en base : demo.feedback), EventKind (lance, fini, ecrit, texte, repere, reponse), Role (relecture, autre), highlight 'carte', Neighbors/side (autres, droite, gauche).
- Passe des outils : fil.ts + lisible.test.ts reconnaissent `__demo_etape`, `__demander` et leurs paramètres `etapes`, `statut` (lus dans les transcriptions) : à changer AVEC les noms d'outils — attention, les anciennes transcriptions gardent les anciens noms : reconnaître les deux.
- Lot 3 G3 : valeurs : ProjectIcon.source 'depot'→'repo' ; DocumentKind 'autre'→'other' (STOCKÉ : document.type). Texte des rôles d'agents (demoRole, releaseRole) laissé en français (consigne aux agents = contenu).
- Lot 3 G5 : passe des outils : drapeau `--dossier` → `--folder` (server.mjs, tests, draft.mcpConfig). Canaux IPC ('ficheProjet:lire', 'ticket:sale'…) encore français.
