# 01: Les filets — captures comparées et test gardien

**What to build:** deux filets qui prouvent qu'une étape du chantier ne casse rien et qu'on ne revient pas en arrière.
- Une commande photographie une quinzaine d'écrans fixes du Jarvis d'essai, animations coupées, et les compare à une référence enregistrée : Accueil, aperçu d'un projet, une discussion, une mission avec son tableau déplié et replié, la popup d'un ticket (Ticket, Plan, Démo, Livraison), le panneau de droite, les réglages, la fenêtre de question, un menu ouvert. Elle s'appuie sur l'outil de capture existant et rend la liste des écrans changés, avec le nombre de pixels et une image des différences.
- Un test gardien lit les sources et compte : boutons faits main, couleurs en dur et valeurs arbitraires (couleur, px), calques plein écran faits main, fichiers inatteignables depuis le point d'entrée, fichiers de plus de 400 lignes, identifiants en français, textes d'écran hors `t()`, variables de couleur qui ne sont pas des rôles. Chaque compteur part de sa valeur d'aujourd'hui et ne peut que baisser. Les scripts de mesure de l'audit servent de base.

**Blocked by:** None (can start immediately).

**Status:** done

- [x] La commande de captures enregistre une référence, puis compare et rend 0 pixel changé sur deux passages de suite sans modification (pas de faux positifs : heures, animations et curseur figés).
- [x] Une modification volontaire d'une couleur est détectée et l'écran touché est nommé.
- [x] Le test gardien passe aujourd'hui, et casse si l'on ajoute un bouton fait main, une couleur en dur ou un nom en français (vérifié puis retiré).
- [x] Les deux filets sont décrits en quelques lignes pour les agents des tickets suivants (comment les lancer, comment baisser un compteur).

## Comment s'en servir (pour les agents des tickets suivants)

**Les captures** (`apps/atelier/scripts/screens/`), sur le Jarvis d'essai lancé (CDP 9341) :
- `pnpm --filter jarvis-app screens compare` photographie les 13 écrans et rend ceux qui ont changé (pixels, cadre, `.diff.png`) ; sort en 1 s'il y en a. `--only home,settings` pour quelques écrans.
- `pnpm --filter jarvis-app screens record` réenregistre la référence — seulement après un changement voulu et validé.
- Captures dans `apps/atelier/.screens/` (ignoré par git) : `reference/` et `last/`. Environ 40 s le passage. Heures figées, animations et curseur coupés, chanson et quota du forfait masqués, quelques pixels isolés du GPU ignorés (tolérance 4/255).
- Jarvis est remis là où il était trouvé ; le brouillon du composer n'est jamais touché.

**Le gardien** (`apps/atelier/src/guard/`) : `pnpm --filter jarvis-app guard`.
- Les chiffres sont dans `baseline.json` (un total par compteur, détaillé par fichier). Un compteur qui monte casse le test et nomme le fichier ; un compteur qui baisse le casse aussi, pour verrouiller le gain : `GUARD_LOWER=1 pnpm vitest run src/guard` (dans `apps/atelier`) réécrit la référence, jamais à la hausse.
- Ce que chaque compteur compte : `measure.ts` ; ses exemples : `measure.test.ts`. Le français est repéré par un petit lexique et des mots-outils (`french.ts`) : assez bon, pas parfait.
- Les rôles de couleur (`roles.ts`) sont vides jusqu'au ticket 03.

Référence du 2026-10-27 : boutons faits main 132, couleurs en dur 92, couleurs arbitraires 1 075, tailles arbitraires 240, calques plein écran 5, fichiers inatteignables 9, exports morts 23, fichiers > 400 lignes 13, noms français 1 969, texte JSX hors `t()` 25, phrases françaises hors catalogue 61, variables de couleur hors rôles 325, et leurs usages 1 131.

## Manques connus

- La fenêtre de question n'est pas photographiée (décision de Theo : à rajouter plus tard). Poser une question à la main dans les données d'essai s'est montré fragile.
- La détection d'un changement de couleur est prouvée par les tests de `pixels.test.mjs` et par les passages de mise au point, pas par un test rejoué à chaque fois.
- Le contrôle « un rôle manque dans Cendre, Sombre ou Onyx » viendra avec les rôles (ticket 03).
- Le français dans les noms est compté par lexique : un mot absent du lexique passe.
- Après un rechargement de la fenêtre, la durée de la mission d'exemple (en bas à droite des écrans de mission, 113 × 19 px) change : l'exemple date ses tickets au chargement, avant que l'horloge ne soit figée. Réenregistrer la référence après un rechargement, ou lire cette zone comme du bruit.
- Le renderer du Jarvis d'essai ne prend pas toujours un changement à chaud : recharger la fenêtre avant de comparer.
