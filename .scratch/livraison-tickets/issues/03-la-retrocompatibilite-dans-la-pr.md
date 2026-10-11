# 03: La ligne « Rétrocompatibilité » dans chaque PR

**What to build:** l'agent qui code écrit, dans le corps de chaque PR, une ligne
« Rétrocompatibilité » : « rien ne casse », ou ce qui casserait pour une version déjà installée
et comment c'est évité. Le dialogue « Valider et ouvrir la PR » la montre, et refuse d'ouvrir
une PR sans elle.

**Blocked by:** None (can start immediately).

**Status:** done

**Décisions :** [Vérifier la rétrocompatibilité](../../livraison/issues/10-verifier-la-retrocompatibilite.md),
[Garde-fous](../../livraison/issues/02-ne-jamais-toucher-sans-contradiction.md).

- [x] Les consignes du workflow demandent la ligne, à côté de la règle de l'atelier.
- [x] Le corps de PR proposé la contient ; sans elle, le dialogue le dit et n'ouvre pas.
