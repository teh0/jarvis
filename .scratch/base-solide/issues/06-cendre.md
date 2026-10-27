# 06: Cendre, l'accent de Jarvis et la page du kit

**What to build:** Jarvis prend la teinte Cendre de Discord par défaut : seules les valeurs des rôles changent (fonds #2c2d32 / #323339 / #36373e, surfaces #393a41…, calques 12 / 16 / 20 %, bordures 4 / 12 / 20 / 44 %, textes de l'analyse). L'accent est propre à Jarvis, tiré de l'icône de l'app (pas le bleu-violet de Discord). Une petite page de développement montre toutes les pièces du kit et tous les rôles, dans chaque thème, côte à côte.

**Blocked by:** 03, 05.

**Status:** done — awaiting Theo's OK

- [ ] Theo voit l'avant/après sur les quinze écrans des captures et donne son accord ; les nouvelles captures deviennent la référence.
- [x] Le texte secondaire reste bien lisible (contraste vérifié sur les captures).
- [x] La page du kit s'ouvre en développement seulement et montre Cendre, Sombre et Onyx.
- [x] Aucun composant n'a été modifié pour ce changement de teinte, seulement les valeurs des rôles.

## Fait

- **Cendre** : seules les valeurs des rôles de Cendre changent (tokens.css) — cadre #25262a, fonds #2c2d32 / #323339 / #36373e, surfaces #393a41 / #3c3d45 / #3f4048, calques #97979f à 12 / 16 / 20 %, bordures à 4 / 12 / 20 / 44 %, textes #fff / #f3f3f4 / #c5c6ca / #abacb2 / #999aa1 (le gris des salons, en « faint »), danger #d22d39 / #ffa09b, succès #3d9e60 / #7ecb94, attention #fdb833, focus #6aa8f4, voile noir 72 %, ombres de Discord ; les gris d'avant quittent la palette.
- **Régions comme Discord** (rôle échangé dans le composant, jamais une valeur) : la conversation et le panneau de droite passent de base-low à base-lower ; la barre de l'utilisateur sur base-low avec un filet muted, sans ombre ; les en-têtes transparents sur un filet subtle ; la saisie sur surface-high ; le voile des popups = scrim. Ce qui était « un cran sous la page » en base-lower (champs, cases, touches, blocs de code, cartes enfoncées, tuiles de l'accueil) prend le voile `bg-input` (noir 8 %), qui marche sur tout fond.
- **Accent de Jarvis** : le cyan de la lueur de sa mascotte (build/logo.png), la seule teinte de ses icônes (le J de l'app est blanc sur noir) ; loin du bleu-violet de Discord et des couleurs d'état. Remplissage cyan à encre sombre (bouton principal, survol / appui en `accent-hover` / `accent-pressed`), texte cyan clair sur fond sombre. Le compteur rouge et le bouton « C'est bon » écrivent désormais en `text-strong`.
- **Tailles de Discord** : small 12, body 14 (caption et row fondus dedans), reading / salon / heading 16, title 20, display 24 ; les 24 `text-[Npx]` rangés dessus ; Martian Mono retiré du grand chiffre de l'accueil.
- **Toast** : plus de rail de 2 px, une carte surface-high avec un signe (attention, fait) devant le titre.
- **Page du kit** : ⌘K « Kit (développement) » en dev seulement — chaque pièce et chaque rôle, en Cendre, Sombre et Onyx côte à côte ; la liste des rôles passe dans shared/roles.ts.
