# 01: Les filets — captures comparées et test gardien

**What to build:** deux filets qui prouvent qu'une étape du chantier ne casse rien et qu'on ne revient pas en arrière.
- Une commande photographie une quinzaine d'écrans fixes du Jarvis d'essai, animations coupées, et les compare à une référence enregistrée : Accueil, aperçu d'un projet, une discussion, une mission avec son tableau déplié et replié, la popup d'un ticket (Ticket, Plan, Démo, Livraison), le panneau de droite, les réglages, la fenêtre de question, un menu ouvert. Elle s'appuie sur l'outil de capture existant et rend la liste des écrans changés, avec le nombre de pixels et une image des différences.
- Un test gardien lit les sources et compte : boutons faits main, couleurs en dur et valeurs arbitraires (couleur, px), calques plein écran faits main, fichiers inatteignables depuis le point d'entrée, fichiers de plus de 400 lignes, identifiants en français, textes d'écran hors `t()`, variables de couleur qui ne sont pas des rôles. Chaque compteur part de sa valeur d'aujourd'hui et ne peut que baisser. Les scripts de mesure de l'audit servent de base.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] La commande de captures enregistre une référence, puis compare et rend 0 pixel changé sur deux passages de suite sans modification (pas de faux positifs : heures, animations et curseur figés).
- [ ] Une modification volontaire d'une couleur est détectée et l'écran touché est nommé.
- [ ] Le test gardien passe aujourd'hui, et casse si l'on ajoute un bouton fait main, une couleur en dur ou un nom en français (vérifié puis retiré).
- [ ] Les deux filets sont décrits en quelques lignes pour les agents des tickets suivants (comment les lancer, comment baisser un compteur).
