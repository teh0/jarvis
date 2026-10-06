# Mandat — <nom du projet>

Ce fichier porte l'autorité produit du studio sur ce dépôt. Le répondeur s'en sert pour
trancher à ta place les questions du flow, et n'escalade que là où il est muet.

**Comment le remplir.** Une section vide n'est pas neutre : elle produit une escalade,
donc un aller-retour avec toi. Une section remplie à la légère est pire, elle produit une
mauvaise décision silencieuse. Écris ce que tu sais, et laisse `À COMPLÉTER` sur le reste :
le répondeur traite ce marqueur comme « demande-moi ».

Tiens-le court. Ce qui compte, c'est ce qu'un bon développeur extérieur ne devinerait pas.

---

## Le produit

**Pour qui** : <l'utilisateur réel, en une phrase. Pas « les utilisateurs ».>

**Ce qu'il vient faire** : <le travail que l'app fait pour lui.>

**À quoi on mesure que ça marche** : <la métrique ou le signal qui compte.>

**Le ton** : <comment le produit parle. Tutoiement, registre, ce qu'on ne dit jamais.>

## Les défauts techniques

Ce qu'on prend sans discuter, pour ne pas reposer la question à chaque ticket.

| Sujet | Le défaut | Quand on en sort |
|---|---|---|
| État | <ex. Riverpod, pas de singleton> | <ex. jamais sans ADR> |
| Navigation | <ex. go_router, routes nommées> | |
| Données | <ex. Supabase, RLS obligatoire> | |
| Erreurs | <ex. Result typé, jamais d'exception de contrôle> | |
| Style | <ex. ce que le linter dit ; à défaut, le code voisin> | |

## La barre de qualité

- **Tests** : <ce qui doit être couvert pour qu'un ticket soit fini. Au seam le plus haut.>
- **Ce qui ne passe jamais en revue** : <ex. un test qui vérifie l'implémentation, un TODO, un `print`.>
- **Performance** : <les budgets qui existent vraiment, sinon « pas de budget établi ».>
- **Accessibilité** : <le niveau tenu.>

## Ce qu'on ne fait jamais

<Une liste courte et ferme. C'est ce qui sauve le plus de temps au répondeur.>

- <ex. ajouter une dépendance pour une fonction de trente lignes>
- <ex. toucher au schéma de données dans le même ticket qu'une feature>
- <ex. écrire en base de production depuis un test>

## Les arbitrages par défaut

Quand deux bonnes réponses s'opposent, laquelle gagne ici.

- **Vitesse ou justesse** : <laquelle, et dans quel contexte l'autre gagne.>
- **Ajouter ou refuser** : <le biais du studio face à une demande de périmètre.>
- **Réparer ou reconstruire** : <le seuil.>
- **Abstraction** : <ex. deux usages avant d'abstraire, jamais un.>

## Ce qui remonte toujours à un humain

Les portes à sens unique. Le répondeur s'arrête ici, même s'il a un avis.

- une migration de données, ou tout changement de schéma non réversible
- un contrat d'API publique, ou une rupture pour un client existant
- une dépense : nouveau service payant, palier de facturation franchi
- une décision de prix, de nommage produit, ou qui s'affiche à l'utilisateur final
- <les tiennes>

## Décisions déjà prises

Ce que les retros ont figé. Une ligne par décision ; au-delà de deux lignes, ça devient
un ADR dans `docs/adr/` et ça sort d'ici.

| Date | Décision | Pourquoi |
|---|---|---|
| | | |
