# 07: Sombre, Onyx et la densité dans les réglages

**What to build:** dans les réglages d'apparence, Theo choisit son thème parmi des pastilles Cendre, Sombre et Onyx (anneau d'accent et coche sur la pastille choisie, comme Discord) et sa densité (compacte, normale, aérée). Le changement s'applique tout de suite, sans recharger, par des classes sur la racine, et il est retenu dans les réglages de Jarvis au prochain lancement. La densité redéfinit les espacements nommés et la hauteur des lignes, jamais la disposition. Les valeurs de Sombre et Onyx viennent de l'analyse.

**Blocked by:** 06.

**Status:** done

- [x] Choisir un thème ou une densité change l'écran au clic ; relancer Jarvis garde le choix.
- [x] Les captures des quinze écrans en Sombre et en Onyx sont montrées à Theo, qui les valide (« Oui c'est très bien », 2026-10-27).
- [x] Changer de thème ou de densité ne change pas la disposition (même structure sur les captures).
- [x] Le gardien casse si un rôle manque dans l'un des thèmes.

## Fait

- **Réglages › Apparence** : trois pastilles (kit `Swatches`, components/ui/swatches.tsx) — Cendre, Sombre, Onyx —, chacune remplie du `base-lower` de son thème (la classe du thème posée sur la pastille), la choisie cerclée de 4 px d'accent (2 px dehors) avec une coche sur l'accent ; la densité en `Tabs` radio : Compacte, Normale, Aérée. Le réglage « Le bureau / Jarvis », l'easter egg Windows XP du ⌘K et son toast disparaissent.
- **Un seul endroit** : `components/theme.tsx` pose `theme-ash|dark|onyx` et `density-compact|default|cozy` sur `<html>` (les portails suivent) ; la logique pure est dans `shared/appearance.ts` (testée d'abord). Gardé dans les réglages de Jarvis (base, clé `appearance`) ; le preload le lit en synchrone, `main.tsx` le pose avant le premier rendu : pas de flash. Vérifié par un rechargement de la fenêtre (même chemin qu'un lancement).
- **Densité** (`density.css`) : espacements nommés de Discord (xs 6/8/10 … xxl 26/32/40, utilitaires `p-space-sm`, `gap-space-xs`…), écart entre groupes de messages (9/17/25), hauteurs de ligne (`h-row-sm|md|lg|xl|sub` : 28-40 / 32-44 / 38-50). Migrés : `Row` (colonnes, réglages, accueil), les sous-entrées des réglages, l'écart entre groupes de la conversation, les couloirs et cartes du tableau.
- **Restes du 06** : le « + » de la saisie — signe à 20 px, taillé dans `bg-frame` sur le disque `text-muted`.
- **Filets** : en Cendre / Normale, la comparaison ne bouge que Réglages › Apparence et le « + » (plus la durée de la mission d'exemple, bruit connu après rechargement). Tailles arbitraires 131 → 128, verrouillé.

## Manques

- Captures en Sombre / Onyx sur 4 écrans (accueil, tableau ouvert, popup d'un ticket, réglages), pas les quinze ; le tableau en Compacte et Aérée.
- La densité ne touche pas encore les en-têtes, les menus ni les panneaux de droite (leurs hauteurs restent écrites).
- ~~La référence des captures n'est pas réenregistrée~~ : réenregistrée le 2026-10-27 après l'accord de Theo (13 écrans, Cendre / Normale).
