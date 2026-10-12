# Le skill setup, sur l'import de Basta

Type: prototype
Status: open
Assignee: Theo
Blocked by:

## Question

Écrire le skill `setup` décidé dans « Le parcours de mise en place d'un projet » et l'essayer seul,
dans un terminal Claude, sur l'import de Basta (`~/Sites/les-ignobles/clients/basta/basta`, sur une
branche). D'abord le benchmark lu en entier, avec le tableau « ce qu'il fait, ce qu'on reprend, ce
qu'on laisse » : `setup-matt-pocock-skills` (et `wizard` pour ce que seul l'humain fait),
`methods/creation.md`, Superpowers `brainstorming`.

À juger sur le transcript : les pièces proposées dans l'ordre, le facultatif qu'on passe, un
`jarvis.yaml` au format de « Les champs de jarvis.yaml » dont les commandes tournent vraiment
(`install`, `verify`, `run`, à la main pendant l'essai puisque Jarvis ne les lance pas encore),
ce qui est lu dans `CONTEXT.md` et `MANDAT.md`, la relance qui reprend une pièce manquante ou en
réécrit une. Le format de `jarvis.yaml` y est essayé pour la première fois : ce qui manque ou gêne
revient comme une correction.

Theo, 2026-10-12 : le skill s'appuie sur des **fichiers modèles** rangés à côté de son `SKILL.md`
(un `jarvis.yaml` d'exemple commenté, un squelette par texte de `.jarvis/`), comme les fichiers
annexes des skills de Matt et de Superpowers. Le skill les suit pour la forme ; ils ne sont jamais
copiés tels quels. Le format de `jarvis.yaml` vit alors à un seul endroit, que Jarvis peut aussi
lire pour valider un fichier.
