# 05: Cocher, « Mettre en prod », et une livraison qui part

**What to build:** dans « À livrer », on coche des tickets (la case remplace l'icône au survol,
façon Linear) et une barre d'action apparaît : « N à livrer · projet », « Tout décocher »,
« Mettre en prod ». Le clic crée **une livraison** et lance une session neuve, dans un dossier à
part sur la branche principale, qui suit la méthode de livraison de l'atelier et le champ
Livraison du projet : elle fusionne les PR cochées puis déroule le process. La livraison a les
états des autres étapes (en cours, t'attend, échouée, faite) ; ses questions arrivent en cartes.
Pendant ce temps, le groupe montre « Livraison en cours · projet » et les tickets qui partent.

**La vue d'une livraison** (maquette validée, branche \`prototype/vue-livraison\`) : un clic sur
le bloc « Livraison en cours » ouvre la livraison comme on ouvre un ticket — en-tête (projet,
« Livraison du 11 octobre », Arrêter), ligne de faits (état, projet, \`main ← N PR\`, features et
bugs, numéro, durée), bannière « t'attend » avec Répondre qui ouvre la carte de question, et la
session à droite (Lisible, Terminal). Dans ce ticket, à gauche, l'onglet Tickets ; les onglets
Étapes et Notes viennent avec 06 et 11.

**Blocked by:** 01, 02.

**Status:** built — reste l’essai réel de bout en bout

**Décisions :** [L'agent de livraison](../../livraison/issues/03-l-agent-de-livraison-du-clic-a-la-fin.md),
[La colonne À livrer](../../livraison/issues/06-la-colonne-a-livrer.md) ; maquette `prototype/a-livrer`.

- [ ] Ne se cochent pas, raison en info-bulle : CI en échec ou en cours, ticket d'un autre projet que celui déjà coché, projet qui livre déjà.
- [ ] Une PR fusionnée à la main est cochée d'office et ne se décoche pas.
- [ ] Une livraison à la fois par projet : « Mettre en prod » grisé, qui dit pourquoi ; deux projets peuvent livrer ensemble.
- [ ] Le dossier de la livraison est créé pour elle et supprimé à la fin ; le dossier du projet n'est jamais touché.
- [ ] La livraison, ses tickets et son état sont en base et survivent à un redémarrage de l'atelier.
- [ ] Les questions de la session s'affichent et se répondent dans la vue de la livraison, avec la bannière « t'attend » ; la page Tickets dit qu'une livraison attend.
- [ ] Le ticket d'une livraison faite sort d'« À livrer ». L'agent ne décide pas seul du sort des tickets d'une livraison à moitié partie : il demande.
