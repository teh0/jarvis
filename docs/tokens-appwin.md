# Les tokens d'AppWin

Extraits du fichier Figma `Jh9XCv6nWMVzFsGO0PthmI`, page « ❖ Design System », par l'API REST
sur six composants (Button, Input, Cards, Badges/tags/toggles, Alert, Headers). Octobre 2026.

Le système n'a **aucun style nommé publié** : tout passe par des variables Figma, que l'API
refuse sans le scope `file_variables:read`. Les valeurs ci-dessous sont donc les valeurs
**résolues** lues dans les nœuds, classées par fréquence d'usage. Elles sont justes, mais elles
n'ont pas les noms que le fichier leur donne.

C'est **l'échelle Slate de Tailwind avec Indigo en primaire.** Reconnaître ça permet de
compléter un trou sans inventer : les valeurs manquantes se prennent dans la même échelle.

## Couleurs

| Rôle | Valeur | Tailwind | Usage observé |
|---|---|---|---|
| Fond de page | `#F9FAFC` | slate-50 | fond des planches de composants |
| Surface | `#FFFFFF` | white | cartes, champs, menus (×146) |
| Surface creuse | `#F1F5F9` | slate-100 | zones secondaires, états désactivés (×30) |
| Bordure | `#E2E8F0` | slate-200 | bordure par défaut (×73 en contour) |
| Bordure forte, icônes | `#94A3B8` | slate-400 | contours marqués, icônes (×191) |
| Texte principal | `#0E172A` | slate-900 | titres et corps (×89) |
| Texte secondaire | `#334156` | slate-700 | libellés (×38) |
| **Primaire** | `#4F46E5` | indigo-600 | boutons primaires, liens (×41) |
| Primaire clair | `#6366F1` | indigo-500 | survol, accents (×57) |
| Primaire très clair | `#E0E7FF` | indigo-100 | fonds d'état sélectionné (×16) |
| Succès | `#0D9488` | teal-600 | validé (×25) · fond `#CCFBF1` teal-100 |
| Danger | `#BE123C` | rose-700 | erreur (×23) · fond `#FFE4E6` rose-100 |
| Attention | `#D97706` | amber-600 | alerte (×16) · fond `#FEF3C7` amber-100 |
| Attention, texte | `#854D0E` | yellow-800 | texte sur fond d'attention (×14) |
| Noir d'ombre | `#020617` | slate-950 | base des ombres, à 3 % en survol |

Décoratifs, pour les sélecteurs de couleur et les bannières, pas pour l'interface :
`#9333EA` purple-600, `#C026D3` fuchsia-600, `#DB2777` pink-600, `#EA580B` orange-600.

**Contraste.** `#94A3B8` sur blanc ne fait que 2,6:1 : c'est une couleur d'**icône et de
bordure**, jamais de texte. Pour du texte discret, `#64748B` (slate-500, 4,8:1) comble le trou
dans la même échelle. Même logique pour les couleurs sémantiques : `#D97706` en texte tombe à
3,3:1, d'où le `#854D0E` du système ; `#0D9488` en texte demande `#0F766E` (teal-700).

## Typographie

**Inter Tight** partout, en 400, 500 et 600 (une 800 marginale en 8 px).
**Google Sans Code** pour le monospace (et `Geist Mono` résiduel).

| Taille | Interligne | Graisses | Usage |
|---|---|---|---|
| 32 px | 38,4 (1,2) | 500 | titre de page |
| 22 px | 26,4 (1,2) | 500 | titre de section |
| 16 px | 19,2 (1,2) | 500 · 600 | sous-titre |
| 14 px | 16,8 (1,2) | 400 · 500 · 600 | corps, la taille la plus utilisée (×127) |
| 12 px | 12 (1,0) | 400 · 500 · 600 | libellés, méta (×103) |
| 10 px | 10 (1,0) | 500 · 600 | micro-libellés, badges (×56) |

L'interlettrage est **nul partout**. Inter Tight est déjà resserrée : ne pas en remettre.
Le rapport d'interligne est 1,2 au-dessus de 12 px, et 1,0 à 12 px et en dessous.

## Rayons

`5 · 8 · 12 · 16 · 24 · 32`, et `9999` pour les pilules.
Les dominants sont **12 px** (×114) et **8 px** (×103), puis 5 px (×90) et 16 px (×77).

## Espacements

Échelle de 4, où **8 est le pas de base** (×233 en gap, ×479 en padding) :
`2 · 4 · 6 · 8 · 10 · 12 · 16 · 20 · 24 · 40 · 64`.

## Ombres

| Token | Valeur | Usage |
|---|---|---|
| Carte | `0 4px 8px rgba(2,6,23,0.05)` | ×15 |
| Élevée | `0 4px 8px rgba(2,6,23,0.10)` | ×47, la plus fréquente |
| Surcouche | `0 16px 40px rgba(2,6,23,0.05)` | ×9, menus et dialogues |

## Ce que ça change pour le cockpit

Ma maquette avait pris l'ambre comme couleur d'action, faute de système. C'est corrigé par les
tokens, et le résultat est meilleur :

- les **actions primaires** passent en indigo `#4F46E5` ;
- l'**ambre devient ce qu'il est chez toi** : la couleur d'attention. Elle garde donc son rôle
  unique dans le cockpit — ce qui attend une décision — mais avec les vrais tokens
  (`#D97706` pour la pastille, `#FEF3C7` en fond, `#854D0E` en texte).

Deux rôles distincts au lieu d'un seul surchargé.
