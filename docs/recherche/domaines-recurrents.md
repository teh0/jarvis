# Les domaines récurrents d'un projet d'app

Ce sont les sujets que presque chaque app doit trancher, quel que soit l'outil. À la création d'un projet, on pose la même question pour chacun. La réponse peut être « non, pas pour l'instant » : l'important est que ce soit un choix et pas un oubli.

Recherche du 2026-11-02. **41 domaines en 8 familles.**

## D'où viennent les preuves

**1. Les projets du studio.** On a lu les dossiers d'écrans et de fonctionnalités, les routes et les dépendances, sans rien modifier.
- Le compte « Studio » porte sur les **8 apps mobiles** : basta, pol, echo, fitness-camp, artisans-et-vous (craftsman-app), parkeur, doz, sheech.
- Les back-offices et sites web sont comptés à part, sur les 12 dépôts.
- fusion, goal_tracker et debatium n'ont pas d'app mobile dans le dépôt : un back-end, des fonctions ou un back-office seulement.
- appwin-v2 est la plateforme maison du studio (SDK d'analytics, d'attribution, de support, de notifications et de communauté).

**2. Les règles des stores**, avec leur numéro :
- Apple : App Store Review Guidelines (« AG »), https://developer.apple.com/app-store/review/guidelines/
- Google Play : pages d'aide « answer/… » sur https://support.google.com/googleplay/android-developer/answer/…
- La loi française et européenne : RGPD, CNIL, LCEN, Code de la consommation, European Accessibility Act.

**3. Sept kits de démarrage**, avec la fréquence de chaque fonction sur 7 (« Kits ») :
- ShipFast, Makerkit, Supastarter (Next.js) ;
- ApparenceKit, ShipFlutter (Flutter) ;
- Shipnative, Ignite (React Native).
- On a aussi lu deux listes de vérification de lancement : RevenueCat et Adapty.

**Comment lire les colonnes**
- « Où » : mobile, web, ou les deux.
- « Obligatoire ? » : oui ou non, avec la source quand un store ou la loi l'impose.
- « Outil actuel » : ce que le studio utilise aujourd'hui, pour information. La question à poser, elle, ne nomme jamais d'outil.

---

## 1. Entrer dans l'app

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 1 | **Onboarding** | Que vit la personne entre l'ouverture et la première vraie valeur, et pourquoi ? | carrousel de présentation ; questionnaire de personnalisation avec récap (« ton plan est prêt ») ; preuve sociale (avis) ; demande d'autorisations amorcée ; engagement (« je m'engage à… ») ; essai avant inscription ; choix du rôle (client / pro) ; tutoriel dans l'app ; aucun | les deux | non. AG 5.1.1(iv) interdit de forcer ou piéger un consentement pendant l'onboarding | 8/8 (questionnaire long : basta, doz, fitness-camp, parkeur ; carrousel : sheech ; choix du rôle : artisans) | 2/7 | maison |
| 2 | **Connexion et création de compte** | Faut-il un compte ? Quand le demander, et par quels moyens ? | sans compte ; invité puis compte plus tard ; e-mail + mot de passe ; lien magique ou code par e-mail ; téléphone + code SMS ; Apple ; Google ; double authentification | les deux | sans compte si l'app n'a pas de vraie fonction liée au compte (AG 5.1.1(v)) ; connexion Google ou autre réseau ⇒ proposer aussi un équivalent qui protège la vie privée, en pratique Apple (AG 4.8) ; compte de démo pour la revue (AG 2.1) | 8/8 (Apple et Google : 7/8 ; invité ou anonyme : 4/8 ; code par e-mail ou SMS : echo, doz, sheech) | 7/7 | Supabase Auth |
| 3 | **Compte et profil** | Que contient le profil, que peut-on y modifier, et comment supprime-t-on son compte ? | prénom, avatar, objectifs ; changer d'e-mail ou de mot de passe ; suppression immédiate ou différée ; que deviennent les données et l'abonnement en cours | les deux | **oui** : suppression dans l'app (AG 5.1.1(v)) ; suppression dans l'app **et** par un lien web (Google answer/13327111, depuis le 31/05/2024) ; droit à l'effacement (RGPD art. 17) | 8/8 | 2/7 pour la suppression | maison |
| 4 | **Autorisations du téléphone** | De quelles autorisations l'app a besoin, à quel moment les demander, et que se passe-t-il en cas de refus ? | demande au moment de l'usage ; écran d'explication avant la fenêtre système ; regroupées dans l'onboarding ; repli si refus (saisie manuelle, renvoi vers les réglages) | mobile | **oui** : texte de justification clair, respect du refus, pas de piège (AG 5.1.1(ii) à (iv)) ; demande en contexte, explication visible avant la fenêtre, déclaration pour les autorisations sensibles (Google answer/9888170 et answer/9888076) | 8/8 (notifications, photos, caméra, localisation, santé…) | 1/7 (ApparenceKit) | demandes système, amorcées dans l'onboarding |
| 5 | **Âge et public mineur** | L'app vise-t-elle des mineurs, ou peut-elle en attirer ? Demande-t-on l'âge, et qu'est-ce que ça change ? | réservée aux adultes ; tout public ; catégorie enfants ; date de naissance demandée ; tranche d'âge déclarée par le téléphone | mobile | **oui** : questionnaire d'âge du store (AG 2.3.6, IARC sur Google) ; public cible déclaré (Google Familles answer/9893335) ; contrôle parental en catégorie enfants (AG 1.3) ; consentement des parents sous 15 ans en France (RGPD art. 8) ; vérification d'âge par le store au Texas (SB2420, appliquée depuis juin 2026) | 6/8 demandent la date de naissance | 0/7 | maison |
| 6 | **Équipes, organisations et rôles** | Un compte appartient-il à une personne seule ou à une équipe ? Qui peut faire quoi ? | individuel ; équipe avec invitations ; rôles (admin, membre) ; facturation par siège | web surtout | non | 1/12 (appwin : organisations) | 2/7 | maison |

## 2. Gagner de l'argent

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 7 | **Modèle économique et paywall** | Comment l'app gagne-t-elle de l'argent, et où montre-t-on l'offre ? | gratuit ; abonnement (mensuel, annuel, essai gratuit) ; achat unique ; crédits ; publicité ; paywall en fin d'onboarding, sur une fonction premium, ou fermé (« hard ») / ouvert (« soft ») ; plusieurs paywalls testés | les deux | **oui** : achat intégré du store pour tout contenu numérique (AG 3.1.1 ; Google Payments answer/9858738) ; sur le paywall, titre, durée, prix et liens vers les CGU et la confidentialité (AG 3.1.2(c) et contrat Apple, annexe 2 §3.8(b)) ; prix, fréquence, fin de l'essai, résiliation (Google answer/9900533) | 7/8 (+ echo en préparation) | 6/7 | RevenueCat ; Superwall (parkeur) |
| 8 | **Paiement hors store** | Vend-on aussi hors des stores : sur le web, des biens physiques, des services réels ? | paiement web qui débloque l'app ; boutique de biens physiques ; réservation ou service réel ; aucun | les deux | biens et services consommés hors de l'app ⇒ hors achat intégré (AG 3.1.3(e)) ; pas de lien vers un paiement externe dans l'app, sauf sur le store américain (AG 3.1.1) ; abonnement web : résiliation « en 3 clics » (C. consom. L215-1-1) et droit de rétractation de 14 jours (L221-18, L221-28) | 3/8 (echo, parkeur, sheech) + plateforme appwin | 6/7 (côté web) | Stripe |
| 9 | **Gestion de l'abonnement** | Où l'utilisateur voit-il son offre, la restaure-t-il, la change-t-il ou la résilie-t-il ? | bouton « Restaurer » ; écran « Mon abonnement » ; renvoi vers le store ; passage de mensuel à annuel | les deux | **oui** : moyen de restaurer les achats (AG 3.1.1) ; résiliation simple (Google answer/9900533) ; résiliation en ligne pour un abonnement web (L215-1-1) | 8/8 restaurent les achats | listes RevenueCat et Adapty | RevenueCat |
| 10 | **Désabonnement et reconquête** | Que se passe-t-il quand quelqu'un veut partir ? | rien ; questionnaire de départ ; offre de dernière minute ; relance après le départ | mobile | la résiliation doit rester simple : la reconquête ne doit pas la bloquer (L215-1-1, Google answer/9900533) | 3/8 (basta, doz, parkeur, avec retours lus dans le back-office) | 0/7 | maison |
| 11 | **Codes promo et offres** | Fait-on des réductions, des offres de bienvenue, des codes partenaires ? | codes de réduction du store ; offre de lancement ; prix de reconquête ; codes pour partenaires ou influenceurs | les deux | pas de clé ou de code maison pour débloquer du contenu, seulement les codes d'offre du store (AG 3.1.1) ; conditions d'éligibilité affichées (Google, annonce du 29/10/2026) | 3/8 (basta, doz, pol) | 0/7 | store + back-office |
| 12 | **Parrainage** | Récompense-t-on ceux qui font venir d'autres personnes ? | lien ou code de parrainage ; récompense des deux côtés ; défi entre amis ; aucun | mobile | pas de récompense contre un avis ou une note (Google answer/9898684, AG 3.2.2) | 2/8 (fitness-camp, sheech) | 0/7 | maison |

## 3. Garder le lien

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 13 | **Notifications push** | Quels messages envoie-t-on, qui les déclenche, et peut-on les régler ? | transactionnelles (action d'un autre, fin d'une tâche) ; relances d'usage ; marketing ; préférences par type ; historique dans l'app | mobile (+ web) | **oui** : l'app doit marcher sans les notifications ; marketing seulement après un accord explicite, avec un moyen de refuser dans l'app (AG 4.5.4) | 7/8 | 3/7 (les 3 kits mobiles payants) | Firebase Messaging ; appwin notifications |
| 14 | **Rappels programmés** | L'app rappelle-t-elle des choses à heure fixe, sans serveur ? | rappel quotidien ; rappel lié à un plan ou une séance ; heure choisie par l'utilisateur | mobile | non | 4/8 (basta, fitness-camp, parkeur, doz) | 1/7 | notifications locales |
| 15 | **E-mails** | Quels e-mails part-on envoyer, et lesquels sont du marketing ? | connexion et code ; bienvenue ; reçu ; relance d'inactivité ; newsletter | les deux | marketing par e-mail : accord préalable (CPCE L34-5) et lien de désinscription | 5/12 avec un service d'envoi dédié (pol, fitness-camp, parkeur, doz, appwin) ; les autres s'en tiennent aux e-mails de connexion | 3/7 | Brevo, Resend, Loops |
| 16 | **Messages dans l'app** | Comment annonce-t-on une nouveauté, une offre ou une info sans mise à jour ? | bannière pilotée du back-office ; fenêtre « Nouveautés » ; annonce ciblée | les deux | non | 5/8 ont un module de bannières (basta, doz, fitness-camp, parkeur, artisans) ; fenêtre de nouveautés : basta, parkeur | 0/7 | maison + back-office |
| 17 | **Demande de note** | Quand et à qui demande-t-on une note sur le store ? | après un moment réussi ; après N usages ; jamais avant le paywall ; bouton « Noter » dans les réglages | mobile | **oui** : fenêtre système seulement, pas de fenêtre maison (AG 5.6.1, selon des sources secondaires) ; pas de question avant la fenêtre et pas de déclenchement par un bouton (règles de l'API d'avis Google) ; pas de récompense (Google answer/9898684) | 7/8 | 2/7 | in_app_review / expo-store-review |
| 18 | **Partage** | Que peut-on partager hors de l'app, et à quoi ressemble ce qui est partagé ? | lien vers un contenu ; image générée (résultat, carte) ; invitation d'un ami | mobile | non | 8/8 | 0/7 | share_plus |
| 19 | **Liens profonds** | Un lien reçu ouvre-t-il le bon écran, que l'app soit installée ou non ? | lien vers un contenu ; lien d'invitation ou de parrainage ; lien de connexion ; lien depuis un e-mail ou une notification ; repli vers le store ou le web | les deux | non | 5/8 (echo, artisans, parkeur, doz, sheech) + app de liens chez sheech | 0/7 | app_links / expo-linking |
| 20 | **Widgets et activités en direct** | L'app a-t-elle une présence hors d'elle-même : écran d'accueil, écran verrouillé ? | widget d'écran d'accueil ; activité en direct (séance, minuteur) ; aucun | mobile | non | 2/8 (doz, parkeur) | 2/7 | live_activities |

## 4. Comprendre l'usage

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 21 | **Mesure d'usage** | Quelles questions veut-on pouvoir se poser sur l'usage, et donc quels événements suivre ? | entonnoir d'onboarding ; conversion au paywall ; rétention ; usage par fonction ; revoir des sessions | les deux | consentement préalable, sauf mesure d'audience anonyme exemptée (CNIL) ; accord pour toute collecte, même anonyme (AG 5.1.1(ii)) ; à déclarer dans la fiche de confidentialité | 7/8 | 6/7 | PostHog, Amplitude, Firebase, appwin analytics |
| 22 | **Origine des installations** | Fait-on de la pub, et faut-il savoir de quelle campagne vient chaque installation ? | aucune ; réseaux sociaux (TikTok, Meta) ; partenaire de mesure ; liens suivis | mobile | **oui** si on suit les gens d'une app à l'autre : fenêtre ATT (AG 5.1.2(i)) ; consentement CNIL | 5/8 (basta, fitness-camp, artisans, parkeur, doz) | 1/7 | Adjust, AppsFlyer, SDK TikTok et Meta, appwin attribution |
| 23 | **Plantages et erreurs** | Comment sait-on qu'une erreur touche des utilisateurs, et qui est prévenu ? | remontée des plantages ; alertes ; lien avec la version | les deux | à déclarer dans la fiche de confidentialité | 7/8 | 5/7 | Crashlytics |
| 24 | **Tests A/B** | Veut-on comparer des variantes (onboarding, paywall, prix) ? | aucun ; paywall testé ; onboarding testé ; prix testés | les deux | pas de fonction cachée qui échappe à la revue (AG 2.3.1) | 5/8 (basta, fitness-camp, artisans, parkeur, doz) | 0/7 | maison, PostHog, outil du paywall |
| 25 | **Retours et idées des utilisateurs** | Comment recueille-t-on l'avis et les envies des utilisateurs ? | formulaire de retour ; vote sur les prochaines fonctions ; sondage ; motifs de départ | les deux | non | 4/8 (basta et doz : motifs de départ ; parkeur : vote sur les fonctions ; fitness-camp) | 3/7 | maison |

## 5. Exploiter l'app

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 26 | **Support client** | Comment un utilisateur nous joint-il, et qui répond ? | e-mail pré-rempli ; chat dans l'app ; FAQ ou centre d'aide ; formulaire ; réponse par IA | les deux | **oui** : moyen simple de contact dans l'app et sur l'URL de support (AG 1.5) ; contact publié si contenus d'utilisateurs (AG 1.2) ; coordonnées de commerçant en Europe (DSA) | 8/8 (chat : 5/8 ; e-mail : 7/8) ; FAQ éditée dans le back-office de basta | 3/7 | Intercom, appwin support, e-mail |
| 27 | **Réglages à distance** | Que veut-on pouvoir changer sans publier de version ? | textes et visuels ; activer ou couper une fonction ; paramètres (prix affichés, ordre) ; ciblage par version ou par pays | les deux | pas de nouvelle fonction téléchargée qui échappe à la revue (AG 2.3.1, 2.5.2) | 7/8 ; table de réglages éditée dans le back-office de fitness-camp | 0/7 | table maison (Supabase) + back-office |
| 28 | **Pages utilitaires** | Que voit l'utilisateur quand on doit l'arrêter : version trop vieille, maintenance, panne ? | mise à jour obligatoire ou conseillée ; maintenance ; écran d'erreur avec action ; app bloquée | les deux | non (l'app doit rester complète et stable, AG 2.1) | mise à jour forcée : 6/8 ; maintenance : 5/8 ; écran d'erreur : 8/8 | 1/7 | maison, piloté par les réglages à distance |
| 29 | **Hors connexion** | Que fait l'app sans réseau ? | écran « pas de connexion » ; lecture du cache ; actions mises en attente puis envoyées | mobile | non | 6/8 | 2/7 | connectivity_plus + cache |
| 30 | **Back-office** | Qui gère quoi en dehors de l'app, et avec quel outil ? | contenus (recettes, programmes, questions) ; utilisateurs ; abonnements et revenus ; réglages, bannières et notifications ; modération ; statistiques | web | non | 8/12 dépôts ont un back-office (basta, doz, fitness-camp, echo, debatium, pol, sheech, appwin) | 2/7 (super-admin) | Next.js (+ Nuxt, Vite) |
| 31 | **Sécurité et anti-abus** | Que risque-t-on (faux comptes, triche, fraude à l'achat, robots), et comment s'en protège-t-on ? | limite de débit ; captcha ; vérification que l'app est authentique ; double authentification ; droits par ligne en base | les deux | sécurité adaptée des données personnelles (RGPD art. 32) | partout (droits par ligne en base Supabase) ; récupération de session chez parkeur | 3/7 | Supabase RLS |
| 32 | **Publication sur les stores** | Qui publie, sous quel compte, avec quelle fiche, et comment tester avant ? | nom, icône, écran de lancement ; captures et texte de la fiche ; compte de démo pour la revue ; bêta testeurs ; déploiement progressif | mobile | **oui** : compte de démo (AG 2.1(a)) ; fiche fidèle (AG 2.3) ; statut de commerçant DSA (Apple depuis 2025, Google avant le 01/02/2027, answer/17594752) ; version Android cible à jour (answer/11926878) ; pas un simple site emballé (AG 4.2, Google answer/9899034) | 8/8 (icône et écran de lancement générés dans 6/8 ; build automatisé chez echo et sheech) | listes RevenueCat et Adapty | Codemagic, EAS |

## 6. Être en règle

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 33 | **Textes légaux** | Quels textes faut-il, qui les rédige, et où sont-ils accessibles ? | CGU ; CGV ou conditions d'abonnement ; politique de confidentialité ; mentions légales ; liens dans l'app, sur le paywall, sur le site | les deux | **oui** : politique de confidentialité dans la fiche **et** dans l'app (AG 5.1.1(i) ; Google answer/9888076) ; CGU et confidentialité sur le paywall (contrat Apple, annexe 2) ; lien vers les CGU pour les commerçants (Google DSA) ; mentions légales sur le site (LCEN art. 1-1) | 8/8 | 0/7 | pages web (parkeur : CGU, cookies, confidentialité, conditions d'abonnement par langue) |
| 34 | **Consentement au suivi** | Quels traceurs utilise-t-on, et comment recueille-t-on l'accord ? | fenêtre de suivi d'Apple (ATT) amorcée dans l'onboarding ; bandeau cookies sur le web ; « tout refuser » aussi simple que « tout accepter » ; réglage pour retirer son accord | les deux | **oui** : ATT (AG 5.1.2(i)) ; recommandations CNIL du 01/10/2020 (refuser aussi simple qu'accepter, retrait possible) | ATT : 5/8, avec un écran dans l'onboarding (basta, doz) ; bandeau cookies : 3/12 (appwin, parkeur, pol) | 0/7 | app_tracking_transparency |
| 35 | **Données personnelles** | Quelles données collecte-t-on, combien de temps les garde-t-on, et comment l'utilisateur les récupère-t-il ? | fiche de confidentialité du store ; durée de conservation ; export sur demande ; données de santé à part | les deux | **oui** : étiquettes de confidentialité Apple et section « Sécurité des données » Google (answer/9888076), justes (AG 2.3) ; données de santé jamais pour la pub (AG 5.1.3) ; droits d'accès et de portabilité (RGPD art. 15 et 20) | 8/8 sont concernées | listes RevenueCat et Adapty | — |
| 36 | **Modération des contenus** | Les utilisateurs publient-ils quelque chose que d'autres voient ? Si oui, comment signale-t-on, bloque-t-on, retire-t-on ? | pas de contenu public ; signaler un contenu ; bloquer une personne ; filtre automatique ; file de modération dans le back-office | les deux | **oui** dès qu'il y a des contenus d'utilisateurs : filtre, signalement, blocage, contact (AG 1.2) ; CGU acceptées, signalement et blocage, modération continue (Google answer/9876937) ; DSA pour les hébergeurs | 3/8 avec signalement ou blocage (echo, artisans, sheech) + file « reports » dans le back-office de sheech ; communauté sous-traitée chez fitness-camp | 0/7 | maison ; Octopus (fitness-camp) |
| 37 | **Accessibilité** | Quel niveau d'accessibilité vise-t-on (texte agrandi, lecteur d'écran, contrastes) ? | minimum (tailles, contrastes) ; libellés pour lecteur d'écran ; conformité WCAG / EN 301 549 | les deux | **oui** pour le commerce en ligne et certains services depuis le 28/06/2025 (European Accessibility Act, loi 2023-171), sauf micro-entreprises | 3/8 en ont des traces (parkeur, sheech, basta) | 0/7 | — |

## 7. Contenus et expérience

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 38 | **Langues** | En quelles langues sort l'app, et qui traduit ? | français seul mais textes extraits ; français + anglais ; langue du téléphone ; choix dans les réglages ; contenus traduits ou non | les deux | interface et CGU en français pour un public français (loi Toubon 94-665, à confirmer) | textes extraits : 7/8 ; plusieurs langues : 3/8 (basta, doz : fr et en ; parkeur : 6 langues) | 6/7 | easy_localization |
| 39 | **Thème clair et sombre** | L'app suit-elle le mode sombre du téléphone ? | clair seul ; sombre seul ; suit le téléphone ; choix dans les réglages | les deux | non | 7/8 | 6/7 | maison |
| 40 | **Photos et fichiers envoyés** | L'utilisateur envoie-t-il des photos, vidéos ou documents ? Où vont-ils et qui les voit ? | photo de profil ; photo prise dans l'app ; vidéo ; document ; compression ; stockage privé ou public | les deux | sélecteur système plutôt qu'un accès à toute la galerie (AG 5.1.1(iii) ; politique Google sur les photos et vidéos, à vérifier) | 7/8 | 1/7 | image_picker, caméra, Supabase Storage |

## 8. Se faire connaître

| # | Domaine | Question à poser | Options habituelles | Où | Obligatoire ? | Studio | Kits | Outil actuel |
|---|---|---|---|---|---|---|---|---|
| 41 | **Site vitrine et référencement** | Faut-il un site, et à quoi sert-il : présenter, recueillir des inscrits, être trouvé sur Google, porter les pages légales ? | page unique avec liens vers les stores ; pages par fonction et par langue ; blog ; liste d'attente avant le lancement ; tarifs | web | **oui** de fait : une URL de support et une URL de confidentialité sont exigées dans la fiche (AG 1.5, 5.1.1(i)) ; mentions légales et bandeau cookies sur le site (LCEN, CNIL) | 5/12 (parkeur : site et marketing ; sheech : landing ; appwin : web et liste d'attente ; doz ; pol) ; carrousels générés chez debatium | 5 à 6/7 | Next.js |

---

## Ce que les projets du studio ont en plus

Ces sujets reviennent souvent chez le studio, alors qu'ils sont rares dans les kits du marché.

- **Une plateforme maison : appwin.** Analytics, attribution, support, notifications et communauté passent par le même SDK (basta, fitness-camp, doz). La question « quel outil ? » a souvent déjà sa réponse.
- **Un onboarding long qui vend.** Questionnaire, récap, faux chargement du plan, avis d'utilisateurs, amorce des notifications et de l'ATT, puis paywall. On le voit dans basta, doz, fitness-camp et parkeur : c'est la façon maison de faire l'onboarding.
- **Un parcours de désabonnement avec offre.** Motif de départ, retour écrit, offre, et les réponses relues dans le back-office (basta, doz, parkeur).
- **Des bannières et nouveautés pilotées du back-office.** 5/8, plus les fenêtres « nouvelles recettes » et « nouveautés » de basta et parkeur.
- **Une console de développeur cachée** dans l'app, pour tester les offres, l'onboarding et les réglages (fitness-camp, parkeur, pol).
- **Des retours haptiques partout** (8/8) : c'est une signature de finition.
- **Des défis, séries, badges et missions** (doz, fitness-camp, sheech, parkeur, debatium) : la mécanique de motivation revient presque toujours.
- **Du social léger** : amis, groupes, fil d'activité (echo, doz, sheech, fitness-camp, parkeur).
- **Des données santé** lues sur le téléphone : pas, poids, séances (doz, fitness-camp).
- **Du web vers l'app.** On paie ou on s'inscrit sur le web, puis on retrouve son compte dans l'app (parkeur « w2a »).

## Écartés

Ces sujets ont été envisagés puis laissés de côté.

| Sujet | Pourquoi |
|---|---|
| Recherche | dépend entièrement des contenus du projet, pas une décision transverse |
| Favoris | fonction de contenu propre à certaines apps (5/8), pas un cadre commun |
| Messagerie, chat | métier d'echo et d'artisans ; c'est un produit, pas un domaine |
| Carte et localisation | seulement quand le métier l'exige ; sinon c'est une simple autorisation (domaine 4) |
| Santé, calendrier, lecteur vidéo ou audio, scan de QR, Chromecast | briques liées au métier d'un projet |
| Chatbot IA | à la mode dans les kits (3/7) mais c'est une fonction, pas un domaine que chaque app doit trancher |
| Écran de réglages | il rassemble les réponses des autres domaines (langue, thème, notifications, compte) |
| Publicité comme domaine à part | rare chez le studio (une trace chez sheech) ; c'est une option du modèle économique (domaine 7) |
| Tâches planifiées, webhooks | de la technique au service d'autres domaines (relances, abonnements) |
| Tests automatiques, intégration continue | méthode de travail du studio, pas une question produit au client |
| Gamification, social | récurrents chez le studio, mais propres au type d'app : gardés dans « en plus » |

## Points non vérifiés

- AG 5.6.1 : la page officielle a été coupée avant cette section, le texte vient de sources secondaires.
- Les numéros d'articles de la loi Toubon et du CPCE L34-5 sont cités de mémoire.
- La politique Google sur les photos et vidéos n'a pas été relue.
- Les comptes « Studio » viennent d'une lecture des noms de dossiers, des dépendances et de mots du code : ce sont des ordres de grandeur, à ±1.
