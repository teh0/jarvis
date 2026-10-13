# Benchmark : le skill debug

Lus en entier : Superpowers `systematic-debugging` (SKILL.md, root-cause-tracing.md,
defense-in-depth.md, condition-based-waiting.md et son exemple .ts, find-polluter.sh,
CREATION-LOG.md, test-academic.md, test-pressure-1/2/3.md), Superpowers
`verification-before-completion`, Matt Pocock `diagnosing-bugs` (SKILL.md,
scripts/hitl-loop.template.sh, agents/openai.yaml).

Contexte : `debug` n'est pas une étape, c'est une méthode que `plan` (prouver la cause d'un bug)
et `implement` (un test qui casse sans qu'on s'y attende) appellent. Personne ne regarde, personne
ne répond en cours de route.

| Ce qu'ils font | Repris | Laissé, et pourquoi |
|---|---|---|
| SP : loi d'airain, aucune correction avant la cause | Oui, « pas de correction sans test rouge sur la cause » | |
| Matt : la boucle de retour est le skill ; une commande, déjà lancée, rouge sur *ce* bug, rapide, déterministe | Oui, c'est l'étape 1 | La liste de dix façons de construire une boucle : réduite à quatre (test, script/curl, CLI, navigateur sans tête) |
| Matt : minimiser, retirer un élément à la fois jusqu'à ce que chaque reste soit porteur | Oui | |
| Matt : 3 à 5 hypothèses classées avant de tester, chacune falsifiable (« si X, alors changer Y fait disparaître le bug ») | La forme falsifiable, et la liste classée | « Montrer la liste à l'utilisateur » : personne ne regarde, on teste dans l'ordre |
| SP : une seule hypothèse testée à la fois, un seul changement, pas de correctif empilé | Oui | |
| SP : après 3 correctifs ratés, remettre l'architecture en question avec l'humain | L'arrêt après 3 hypothèses tombées : écrire ce qu'on sait, s'arrêter ; l'appelant en fait un verdict | La discussion d'architecture : pas d'humain dans la boucle |
| SP : lire l'erreur en entier, vérifier les changements récents (git log, diff) | Oui, dans « lire » | |
| SP : instrumenter chaque frontière d'un système à plusieurs couches | Oui, une ligne | L'exemple de signature de code macOS : trop particulier |
| SP `root-cause-tracing` : remonter la pile jusqu'au déclencheur, corriger à la source | Oui, « ne jamais corriger un symptôme » | Le schéma dot et l'exemple Lace |
| SP `defense-in-depth` : valider à chaque couche | Non | Élargit le correctif au-delà de la cause prouvée ; `plan` fixe le hors périmètre |
| SP `condition-based-waiting` : attendre une condition, pas une durée | Une ligne sur les tests instables | Le code `waitFor` : chaque projet a le sien |
| SP `find-polluter.sh` : bissection du test qui pollue | L'idée de bissection (git bisect run, un test à la fois) | Le script npm-only |
| Matt : logs balisés `[DEBUG-xxxx]`, supprimés d'un grep à la fin | Oui | |
| Matt : branche perf, mesurer d'abord (base, profileur), puis bissecter | Oui, une section | |
| Matt : bugs non déterministes, monter le taux de reproduction | Oui | |
| Matt : pas de bon point d'appui pour le test, c'est en soi le constat | Oui, écrit comme constat pour l'appelant | |
| Matt : masquer les secrets dans ce qu'on montre | Oui, une ligne | |
| Matt : script HITL, l'humain guidé pas à pas | Non | Pas d'humain dans le parcours ; sans boucle, c'est un verdict |
| Matt : nettoyer et écrire l'hypothèse juste dans le commit | Le nettoyage ; la cause dans le compte rendu | Le commit appartient à `implement` |
| SP `verification-before-completion` : aucune affirmation sans sortie fraîche | Oui, dans le tableau final | |
| SP : tests de pression et journal de création | Non | Outils d'écriture de skill, pas de méthode |

**Conclusion** : Matt pour la forme (la boucle d'abord, minimiser, hypothèses falsifiables, perf),
Superpowers pour la discipline (une hypothèse à la fois, jamais le symptôme, arrêt après trois) ;
on laisse tout ce qui suppose un humain qui répond.
