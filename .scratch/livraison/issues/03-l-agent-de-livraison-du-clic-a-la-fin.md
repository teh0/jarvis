# L'agent de livraison, du clic à la fin

Type: grilling
Status: resolved
Blocked by:

## Question

Une fois « Mettre en prod » cliqué sur plusieurs tickets : que fait l'agent, dans quel ordre, et
quand une livraison est-elle FINIE (tag poussé, build réussi, en ligne sur les stores) ? Quels
états traverse-t-elle, que devient-elle quand l'agent s'arrête pour demander ou échoue, et
peut-il fusionner lui-même une PR encore ouverte ?

## Answer

Résolu avec Theo le 2026-10-11.

- **Une session neuve** suit NOTRE méthode de livraison (comme la démo suit la sienne) et lit le
  champ « Livraison » de la fiche projet.
- **Elle travaille dans un dossier à part** : un worktree sur la branche principale, créé pour la
  livraison et supprimé à la fin. Ton dossier du projet n'est jamais touché.
- **Les PR restent ouvertes jusqu'à la livraison** : c'est l'agent qui fusionne les PR cochées, puis
  déroule le process du projet. Fusionner, c'est déjà livrer.
- **Ce qu'elle fait seule, ce qui demande ta confirmation, et quand c'est « en prod »** : écrit dans
  le champ Livraison de chaque projet. Aucune règle commune dans l'atelier.
- **Ses états, comme les autres étapes** : en cours, t'attend, échouée, faite. Elle pose ses
  questions en cartes, y compris quand quelque chose rate en route ; elle ne décide pas seule de ce
  que deviennent les tickets d'une livraison à moitié partie.
- **Une livraison à la fois par projet** ; deux projets peuvent livrer en même temps. Pendant ce
  temps, « Mettre en prod » est grisé et dit pourquoi.
- **Une PR fusionnée à la main**, hors livraison : son ticket reste dans « À livrer », marqué
  « fusionnée à la main ». On peut le cocher dans la livraison suivante ; l'agent ne la refusionne
  pas. Une fusion ne vaut pas mise en prod.
