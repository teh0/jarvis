# L'answerer : ce qu'il lit, quand il remonte

Type: grilling
Status: resolved
Assignee: Theo
Blocked by:

## Question

L'agent qui reçoit les questions des skills avant Theo : que lit-il (la fondation, les décisions du
ticket, le journal, les tickets passés ?), sur quelle autorité répond-il, et quelle règle décide
qu'une question remonte à Theo (l'irréversible, l'inédit, le produit) ? Comment Theo voit-il après
coup ce qu'il a répondu à sa place ? L'ancien répondeur (`MANDAT.md`) a existé puis a été supprimé
(commit `0e6b06f`) ; lire pourquoi avant de trancher.

## Answer

2026-10-12. Theo a demandé de tout construire de bout en bout ; les six recommandations posées en
séance sont prises telles quelles (il peut revenir sur chacune).

- **Un agent, pas un skill** : une session neuve, en lecture seule, des yeux neutres (`agents/answerer.md`).
- **Qui l'appelle** : `plan`, `implement`, `review`, avant toute question à Theo. Son `Answer:`
  devient un `Choice: … (answerer)` ; son `Up:` va à Theo (verdict « il manque une info », tâche
  arrêtée, ou « À trancher »).
- **Ce qu'il lit** : le ticket et ses `Choice:`, la fondation, `docs/adr/`, le glossaire,
  `MANDAT.md`, le code en lecture. Pas les tickets passés.
- **Quand il répond** : une source écrite tranche (citée), ou un détail réversible de réalisation
  avec ce que coûte l'erreur. Jamais « je pense ».
- **Quand il remonte** : l'irréversible, ce que voit l'utilisateur sans source, un garde-fou, un
  désaccord ticket/fondation, le doute.
- **Ce que Theo voit** : les `Choice: … (answerer)` du journal, vérifiés par `review`, listés dans la PR.
- **Modèle** : Sonnet.
