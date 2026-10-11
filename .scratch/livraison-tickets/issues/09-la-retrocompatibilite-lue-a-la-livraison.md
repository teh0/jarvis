# 09: La rétrocompatibilité lue avant de déployer

**What to build:** avant de déployer, la session de livraison relit la ligne
« Rétrocompatibilité » de chaque PR qui part. Elle fait partir le backend avant l'app, et si une
PR dit que quelque chose casse, elle s'arrête et demande en carte avant la prod.

**Blocked by:** 03, 06.

**Status:** ready-for-agent

**Décisions :** [Vérifier la rétrocompatibilité](../../livraison/issues/10-verifier-la-retrocompatibilite.md).

- [ ] Une PR « rien ne casse » ne déclenche aucun arrêt.
- [ ] Une PR qui annonce une casse met la livraison en « t'attend » avec la phrase de la PR.
- [ ] Quand backend et app partent ensemble, les étapes montrent le backend d'abord.
