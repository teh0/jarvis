# La détection des sous-projets tient-elle sur nos vrais dépôts ?

Type: research
Status: open
Blocked by:

## Question

Lancer la détection actuelle (`scopes()` de `apps/atelier/src/main/projects.ts`) sur les dépôts réels
du studio — Basta, pol (le monorepo `pol/pol`), appwin-v2, et les autres trouvés sous
`~/Sites/les-ignobles/clients/` — sans rien modifier. Pour chacun : ce qu'elle trouve, ce qu'elle
rate ou trouve à tort (stacks absentes du catalogue : Expo, React Native, Laravel, Python… ;
sous-projets trop profonds ; librairies prises pour des apps), et ce qu'il faudrait pour que
l'étape 2 du tunnel arrive juste. Lecture seule ; ne jamais toucher `~/orca/`.
