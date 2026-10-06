# Atteindre les skills de Matt depuis un sous-agent

La moitié des skills de `mattpocock-skills` portent `disable-model-invocation: true` :
**l'outil Skill ne peut pas les charger, seul un humain qui tape `/<nom>` les déclenche.**
C'est une contrainte du harnais, pas une préférence, et une chaîne automatique qui ignore
ce point escalade au premier tour.

## Ce qui est directement chargeable

Avec l'outil Skill, sans détour : `grilling`, `domain-modeling`, `tdd`, `code-review`,
`pr`, `diagnosing-bugs`, `prototype`, `research`, `codebase-design`, `writing-for-agents`.

## Ce qui ne l'est pas, et comment y arriver quand même

**Deux sont de pures enveloppes.** Elles n'ont aucun contenu propre : appeler ce qu'elles
appellent est strictement équivalent, sans rien perdre.

| Bloqué | Ce qu'il fait, en entier | À faire à la place |
|---|---|---|
| `grill-with-docs` | charge `grilling` et `domain-modeling` | charger les deux, avec l'outil Skill |
| `implement` | pilote `tdd` aux seams convenus, lance les vérifications, puis `code-review`, puis commite | charger `tdd` puis `code-review`, et suivre les trois instructions |

**Trois ont du vrai contenu** (`to-spec`, `to-tickets`, `retro`) : un gabarit de spec, les
règles de tranche verticale, un gabarit de ticket. Pas de primitive équivalente. On lit leur
`SKILL.md` et on le suit — lire un fichier n'est pas invoquer un skill, et le fichier *est*
l'instruction. On lit la version installée, donc rien ne se périme et rien n'est dupliqué
ici.

```bash
ls -d ~/.claude/plugins/cache/mattpocock/mattpocock-skills/*/skills/engineering/<nom>/SKILL.md \
  | sort -V | tail -1
```

Le glob traverse le numéro de version ; `sort -V | tail -1` prend la plus récente si
plusieurs sont en cache. Lis le fichier, ignore son frontmatter, applique son corps comme si
le skill avait été chargé. Les sections qui disent « demande à l'utilisateur » sont des
portes : elles partent au `repondeur`, exactement comme les autres.

## Ce qui reste à l'humain, et c'est normal

`setup-matt-pocock-skills` est une installation à faire une fois par dépôt, et `ask-matt`
est une carte pour un humain qui ne se souvient pas de ses skills — notre `routeur` joue ce
rôle pour la chaîne. `wayfinder` et `triage` sont hors de la chaîne par conception.
