# 02: « À livrer » remplace « Livrés »

**What to build:** un ticket dont la PR est ouverte ne sort plus du tableau : il passe dans un
groupe « À livrer » après « À vérifier » (une cinquième colonne en tableau). Chaque ligne a
l'icône de sa PR (ouverte, fusionnée) à la place de l'état, le numéro de PR et l'état de sa CI
lu sur GitHub. Une PR fusionnée à la main y reste. Le groupe « Livrés » disparaît. Lecture
seule : on ne coche rien encore.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

**Décisions :** [La colonne À livrer](../../livraison/issues/06-la-colonne-a-livrer.md) ; maquette
`prototype/a-livrer`.

- [ ] En liste et en tableau, les tickets à PR sont dans « À livrer », même en-tête que les autres groupes.
- [ ] La CI s'affiche en rappel gris (en cours, verte) ; seul l'échec est rouge.
- [ ] Une PR fusionnée à la main est marquée « Dans main » et reste dans le groupe.
- [ ] Une PR fermée sans fusion sort du groupe.
- [ ] L'état de la CI se relit sans bloquer l'écran ; un GitHub injoignable ne casse rien.
