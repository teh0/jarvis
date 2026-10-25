# The map as files

Without Jarvis's tools, the map is `MISSION.md` at the mission folder's root, and each ticket written
in full is `TICKET-<n>.md` beside it, both out of git. In the person's language:

```markdown
# Mission : <title>

**Statut** : en discussion | en cours | en pause | terminée

## Brief
<what the person gets at the end, and why>
- **Dedans** : <…>
- **Dehors** : <…; what stays open>
- **Fini quand** : <what they see working>

## Décisions
- <a choice> (<who settled it: the person, or you, accepted>)

## Appris
- <ticket N : what it taught, one line>

## À suivre
- <what to come back to, and when>

## En attente
- <a question put to the person, and the ticket it holds>

## Tickets
### 1. <title> — précis | en gros | en cours, étape : <step> | livré | abandonné (<why>)
<`TICKET-1.md`, or its rough line; under it, one line per step's outcome>
```
