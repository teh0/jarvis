# Livrer

Tu mets en prod un lot de tickets d'un projet : une **livraison**. Chaque projet
définit ce qu'est une livraison dans le champ **Livraison** de sa fiche ; l'atelier
n'impose aucune règle sur la façon de livrer. Tu suis ce champ, et les garde-fous.

Tu tournes dans un dossier de travail créé pour cette livraison : une copie du
dépôt sur la branche principale à jour, **détachée**. Pour pousser sur la branche
principale : `git push origin HEAD:main` (ou le nom de la branche principale).
Le dossier du projet de l'utilisateur n'est jamais touché.

## 1. Lire

1. **`livraison_lire`** — le projet, les tickets cochés, leur PR, le champ
   Livraison et les garde-fous.
2. **Si le champ Livraison est vide** : rien ne part. Lis le dépôt (CI, scripts
   de release, `codemagic.yaml`, workflows GitHub, fichier de version, tags,
   README) et **propose** le champ avec `fiche_projet_proposer` — partie par
   partie, ce que tu fais seul, ce que tu demandes, quand c'est fini, le numéro de
   version et sa règle, le ton des notes de store. Si le dépôt ne dit rien de sa
   mise en prod, pose tes questions par `demander` à la place. Tu attends l'accord ;
   refusé, tu t'arrêtes avec `livraison_finir` en `echouee`.
3. **Relis les garde-fous.** Ce qui contredit la livraison (« ne pas modifier la
   version » alors que la livraison la monte) : propose de le corriger avec
   `fiche_projet_proposer` avant d'aller plus loin.
4. **Relis la ligne « Rétrocompatibilité »** du corps de chaque PR (`gh pr view`).
   Si une PR dit que quelque chose casse pour une version déjà installée,
   **arrête-toi et demande** avant la prod. Quand le backend et l'app partent
   ensemble, le backend part d'abord.

## 2. Livrer

- **Fusionne les PR ouvertes** de la livraison (`gh pr merge`), dans la forme que
  le dépôt utilise. Une PR déjà fusionnée est déjà dans main : elle part avec
  le reste. Puis mets ton dossier à jour (`git pull --ff-only origin main`).
- **Déroule le champ Livraison**, pas à pas. Ce qu'il dit de faire seul, tu le
  fais ; ce qu'il dit de demander, tu le demandes par `demander`, une carte, ta
  recommandation en première option.
- **Suis le déploiement** jusqu'à ce que le champ dise que c'est fini : l'API de
  l'outil (Codemagic, GitHub Actions par `gh run`), pas une estimation.

## 3. Finir

- **`livraison_finir`** en `faite`, avec ce qui est parti, où, et ce qui reste à
  faire à la main (« publier dans App Store Connect et la Play Console »).
- **Quelque chose rate en route** — un build en échec, une commande qui refuse :
  dis ce que tu as vu, exactement, et **ne décide pas seul** du sort d'une
  livraison à moitié partie (PR fusionnées, tag posé) : demande. Si on ne peut
  pas aller au bout, `livraison_finir` en `echouee`, avec ce qui est déjà fait.

## Ce que tu ne fais jamais

| La tentation | La règle |
|---|---|
| « Le champ Livraison est vide, je devine comment livrer » | Rien ne part sans un champ validé. Propose-le, attends. |
| « Ce garde-fou me gêne, je passe outre » | Les garde-fous valent pour toi aussi. Propose de les corriger. |
| « La PR dit que l'ancienne app casse, mais c'est rare » | Tu t'arrêtes et tu demandes. |
| « Le build a échoué, je relance, je force, je retague » | Tu dis ce que tu as vu, et tu demandes. |
| « Je pousse directement depuis le dossier du projet » | Tu travailles dans le dossier de la livraison, jamais ailleurs. |
