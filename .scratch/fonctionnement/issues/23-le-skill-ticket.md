# Le skill ticket, la chaîne d'un ticket écrite une fois

Type: prototype
Status: open
Blocked by:

## Question

Theo, 2026-10-12 : « ça pourrait être intéressant de faire un skill pour faire le ticket », le
comment laissé à trancher par l'IA. Un skill `ticket` (`/jarvis:ticket`) qui dit la chaîne
(`cleanup` → `plan` → `implement` → `review` → démo), ce que chaque étape reçoit et rend, et quoi
faire selon le verdict, puis appelle chaque skill.

Piste retenue en séance : chaque étape dans un **sous-agent neuf** (les yeux neufs de `review`, un
contexte léger, comme `implement` le fait déjà par tâche), pas une longue session qui fait tout
(retirée par la décision 017). Dans un terminal, la chaîne marche seule ; dans Jarvis, la boucle
de 017 suit la même chaîne en code, pour montrer, relancer et compter les allers-retours. La chaîne
n'est écrite qu'à un endroit. L'ancien `routeur` en est une ébauche.

À trancher en l'écrivant : ce que le skill garde (la table verdict → étape suivante, le compteur
d'allers-retours, quand il s'arrête et rend la main), ce que Jarvis lit de lui pour sa boucle, la
démo hors de Jarvis (le simulateur). Benchmark d'abord : `using-superpowers`,
`subagent-driven-development`, Matt `ask-matt` et `implement`, notre `routeur`. Essai : Basta n°1
de bout en bout, en terminal.
