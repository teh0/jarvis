# 09: L'harmonie — tailles et espacements globaux, plus de pièces à part

**What to build:** toute l'interface réutilise les mêmes espacements et les mêmes tailles. Les 128 valeurs écrites sur place (`size-[18px]`, `pl-[42px]`, `h-[240px]`, `max-w-[820px]`…) passent sur l'échelle commune (espacements nommés qui suivent la densité, tailles d'icône, hauteurs de ligne, largeurs de lecture et de panneau nommées) ou sur une pièce du kit quand c'est toujours le même besoin (une icône de ligne, un retrait sous une marque). Les lignes, en-têtes et cartes laissés à part au ticket 05 (listés dans sa section « Reste ») passent sur la ligne, l'en-tête et la carte du kit, en ajoutant au kit la variante qui manque plutôt qu'en gardant un dessin à part. Theo : « Ce qui crée une harmonie visuelle, c'est justement la réutilisation d'espacements et de tailles globaux. »

**Blocked by:** le relief (branche feat/relief) — même fichiers du kit.

**Status:** ready-for-agent

- [ ] Le compteur `arbitrarySizeValues` tombe à 0 (exceptions justifiées listées : une géométrie unique comme un graphique) et est verrouillé ; l'échelle d'espacement est la seule source (règle du gardien : une taille hors échelle casse).
- [ ] Plus aucun dessin de ligne, d'en-tête ou de carte hors du kit ; `PANE_ROW`, `RowIcon`, `.list-row` sont absorbés.
- [ ] Les changements visibles (quelques pixels) sont montrés à Theo en avant/après et validés.
- [ ] La densité agit sur tous les écrans (vérifié en Compacte et Aérée sur l'accueil, une mission, les réglages).
