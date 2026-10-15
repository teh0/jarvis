# Les tests des skills

Un skill qui change peut casser sans que personne ne le voie. Chaque skill testé a ici son dossier :

- `cases.md` : la mise en situation commune (« Setup »), puis 5 à 7 cas, chacun avec sa situation,
  ce qui est attendu (« Expected ») et ce qui le fait échouer (« Fails if »). En anglais : c'est
  l'IA qui les lit.
- `fixture/` : un petit projet d'exemple, copié à neuf pour chaque cas.

```
node scripts/eval-skill.mjs memory              # les cas, avec les skills de Jarvis
node scripts/eval-skill.mjs memory --baseline   # les mêmes, sans : ce que le skill change
node scripts/eval-skill.mjs memory --case 3     # un seul cas
```

Chaque cas fait agir une vraie session Claude Code dans sa copie du projet, puis une session neuve
juge ce qu'elle a réellement changé (commits, fichiers, dernier message) contre l'attendu. Le
rapport complet (dernier message, commits, diff) est écrit dans un fichier dont le chemin s'affiche.

On les relance chaque fois qu'un skill change. Un cas qui échoue alors que le skill a raison, c'est
le cas qui est mal écrit : on le précise, on ne l'efface pas.

| Skill | Avec | Sans | Le |
|---|---|---|---|
| `memory` | 7/7 | 0/7 | 2026-10-15 |
