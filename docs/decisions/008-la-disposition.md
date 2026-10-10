# 008 — La disposition de l'atelier

**Date** : 2026-10-08
**Statut** : remplacée par [010](010-deux-etats-par-ticket.md) — la vue d'un ticket est à repenser

## Le problème

Trois reproches, le 2026-10-08 : passer un ticket d'une phase à l'autre est
laborieux, accéder au plan ou au contenu du ticket l'est aussi, et le thème
sombre marine ne plaît pas. Et surtout : « il faut prendre le temps de poser la
base ».

Les deux premiers reproches ont la même racine, et elle est dans le code :

- **la phase n'existe que dans la feuille du ticket.** Le tableau affiche des
  colonnes DÉRIVÉES (à faire / en cours / à relire / fait) par `boardColumn()`,
  pas la phase. Pour savoir où en est un ticket il faut l'ouvrir ; pour l'avancer
  aussi ; et le bouton change de nom selon la phase, donc il ne dit jamais où on
  en est ni ce qui reste.
- **deux modèles d'état cohabitent** — la phase IA et la colonne de gestion — et
  aucun des deux n'est manipulable directement. Deux vocabulaires pour une même
  réalité, c'est ce qui donne la sensation d'être laborieux.
- **tout est enfoui d'un cran** : le ticket, le plan, les questions et la session
  vivent derrière deux petits onglets en bas à gauche d'un panneau.

## La référence

Theo a montré **Planner**, leur outil de gestion interne. Ce qu'on en retient :

1. **Un rail d'icônes à l'extrême gauche**, puis une barre latérale de contenu,
   puis l'espace de travail. Trois niveaux de navigation, du plus stable au plus
   volatil.
2. **Le détail d'un ticket est un grand panneau qui recouvre**, pas une boîte de
   dialogue — ce qu'on a déjà avec la feuille qui monte.
3. **Une colonne de conversation à droite du contenu.** Chez eux, les
   commentaires. Chez nous, l'échange avec l'agent.
4. **Une pastille flottante en bas du contenu** (« Support client lié (1) → Voir
   les conversations ») : elle ANNONCE sans occuper, et elle ouvre.

## Les décisions

### Le rail dans le ticket — gardé, pas encore fait

Une colonne d'icônes le long du bord gauche de la feuille : ticket, plan,
questions, session. Chaque entrée porte sa pastille — le plan s'allume quand il
existe, les questions passent en ambre quand on t'attend. Tout est à un clic, et
on voit d'un coup d'œil ce qui existe.

C'est la réponse au « tout est enfoui d'un cran ». Noté, à faire.

### Les questions : une pastille qui annonce, un panneau qui répond

La pastille flottante de Planner est la bonne forme pour les questions. Une
colonne fixe de 420 px occupe la place en permanence pour quelque chose
d'intermittent ; une pastille ne coûte rien tant qu'il n'y a rien à dire, et
devient voyante quand on t'attend.

Elle annonce (« 2 questions en attente »), elle ouvre le panneau de réponse.

### La conversation à droite — avec une réserve que Theo a posée lui-même

« Ce n'est pas très large. » C'est le point dur : à 320 px, la TUI de Claude Code
est illisible. Deux choses se cachent sous le mot « terminal » :

- **l'échange** — ce que l'agent dit, ce qu'on lui répond. Ça tient dans une
  colonne étroite, et c'est ce que Planner met là ;
- **le terminal brut** — la TUI complète, les commandes slash, shift+tab. Ça
  demande de la largeur.

La colonne de droite porte l'échange. Le terminal brut reste accessible, en
pleine largeur, quand on le demande. Non tranché : par quel geste.

### Le tableau et les phases — non tranché

La question reste ouverte : les colonnes du tableau doivent-elles DEVENIR les
phases (un seul modèle d'état, où est la carte EST où en est le ticket), ou
garder le vocabulaire de gestion avec la phase écrite sur la carte ?

C'est la décision la plus structurante des trois. Elle attend.

### Le panneau de droite de l'atelier : retiré

Il affichait ce qui tourne. Retiré le 2026-10-08, avant d'avoir servi.

Ce qu'il portait n'est pas perdu : **les colonnes du tableau sont devenues les
phases**, donc la vue d'ensemble est le tableau lui-même, et la carte dit ce qui
se passe — rouet quand la session travaille, ambre quand on t'attend. Un panneau
qui répétait ça en plus petit, à côté, ne servait plus qu'à prendre de la place.

Son code est dans l'historique (`LiveDrawer.tsx`, retiré après le commit
`feb827b`) si l'idée revient sous la forme d'Orca — des onglets en icônes, dont
un pour l'état du dépôt.

### Le thème sombre : zinc, plus slate

Le marine venait des jetons AppWin relevés dans Figma. Il teintait tout l'écran
en bleu : l'indigo de l'accent s'y fondait au lieu de ressortir, et l'ambre — la
seule couleur qui doit dire « on t'attend » — se battait contre un fond froid.

Fond `#09090b`, carte `#18181b`, bordure `#27272a`, texte `#fafafa`. Le survol
passe de l'indigo-900 au neutre : chaque passage de souris repeignait une zone en
bleu, l'indigo est désormais réservé à ce qui est choisi.

Le mode clair ne bouge pas : le reproche portait sur le sombre.
