# Questionnaire « Sécurité des données » — ClipizeMe

Réponses à saisir dans la Play Console (Règles et programmes › Contenu de l'application › Sécurité des données).
Elles décrivent l'app telle qu'elle est dans le code (vérifié le 23 décembre 2026) et doivent rester cohérentes
avec la page `/confidentialite`. Si l'app change (statistiques, publicité, connexion Google…), refaire ce questionnaire.

Rappel des définitions de Google :
- **collectée** = envoyée hors du téléphone (ici : vers le serveur ClipizeMe). Ce qui reste sur le téléphone
  (jeton de session, réglage des rappels, rappels programmés, vidéo filmée en attente d'envoi) n'est **pas** collecté ;
- **partagée** = transmise à un tiers. L'hébergeur du serveur est un prestataire qui agit pour le compte de ClipizeMe :
  ce n'est **pas** un partage.

## 1. Collecte et sécurité des données

| Question | Réponse |
|---|---|
| Votre application collecte-t-elle ou partage-t-elle certains des types de données utilisateur requis ? | **Oui** |
| Toutes les données utilisateur collectées par votre application sont-elles chiffrées en transit ? | **Oui** ⚠️ seulement une fois l'API en ligne en HTTPS (la version de test en `http://` ne doit jamais être publiée) |
| Proposez-vous aux utilisateurs un moyen de demander la suppression de leurs données ? | **Oui** : dans l'app (Mon compte › Supprimer mon compte) et sur le web |
| Adresse web de suppression du compte (demandée ensuite) | `https://<ton domaine>/confidentialite#supprimer` |

## 2. Types de données

Pour chaque type : collecté **oui**, partagé **non**, traité de façon éphémère **non** (les données sont enregistrées).

| Catégorie › type | Ce que c'est dans ClipizeMe | Obligatoire ou facultatif | Finalités |
|---|---|---|---|
| Informations personnelles › **Nom** | Le nom choisi pour le compte | Obligatoire | Fonctionnalité de l'application, Gestion de compte |
| Informations personnelles › **ID utilisateur** | Le nom du compte sert d'identifiant de connexion (et un identifiant interne lui est associé) | Obligatoire | Fonctionnalité de l'application, Gestion de compte |
| Informations financières › **Autres informations financières** | Montants des collabs, tarifs, cadeaux reçus, paiements attendus | Facultatif (l'utilisateur choisit d'en saisir) | Fonctionnalité de l'application |
| Photos et vidéos › **Photos** | Photos ajoutées à un contenu (galerie ou appareil photo) | Facultatif | Fonctionnalité de l'application |
| Photos et vidéos › **Vidéos** | Vidéos ajoutées à un contenu (galerie ou filmées depuis l'app) | Facultatif | Fonctionnalité de l'application |
| Activité dans les applications › **Autre contenu généré par l'utilisateur** | Collabs, livrables, droits d'usage, contenus et légendes, idées, relevés d'abonnés, conditions, message d'une marque collé dans l'app | Facultatif | Fonctionnalité de l'application |

## 3. Types à NE PAS cocher

- **Adresse e-mail, numéro de téléphone, adresse postale** : jamais demandés.
- **Position** (précise ou approximative) : non.
- **Contacts, agenda de l'appareil** : non (le calendrier de ClipizeMe est le sien, il ne lit pas celui du téléphone).
- **Messages** (e-mails, SMS) : non. Le message d'une marque est collé par l'utilisateur lui-même : il est déclaré dans « Autre contenu généré par l'utilisateur ».
- **Enregistrements audio** : non (le son des vidéos est compris dans « Vidéos »).
- **Fichiers et documents** : non (l'export est créé sur le téléphone et partagé par l'utilisateur ; un import devient des données déjà déclarées ci-dessus).
- **Activité dans les applications** (interactions, historique de recherche, applis installées) : non, il n'y a aucune mesure d'audience.
- **Infos et performances de l'application** (plantages, diagnostics) : non, aucun outil de suivi des plantages.
- **ID d'appareil ou autres ID** : non (le jeton de session est tiré au hasard, ce n'est pas un identifiant d'appareil).
- **Navigation Web, Santé et remise en forme, Informations de paiement, Historique d'achats** : non.

## 4. À savoir avant d'envoyer

- **Polices Google Fonts** : l'app charge ses polices depuis les serveurs de Google, qui voient l'adresse IP du téléphone.
  Ce n'est pas une donnée que ClipizeMe collecte (rien n'est à cocher), mais c'est dit dans `/confidentialite`.
  Pour supprimer complètement cet échange, on peut embarquer les polices dans l'app (à faire avant la publication si tu le souhaites).
- **Public cible** (autre questionnaire, « Public cible et contenu ») : la page de confidentialité indique 15 ans et plus.
  Choisis des tranches d'âge à partir de 16 ans (16-17 ans, 18 ans et plus) pour rester hors du programme « Familles » ;
  si tu choisis ces tranches, passe aussi la page à « 16 ans et plus » pour que les deux disent la même chose.
- **Examen de sécurité indépendant** (MASA) : non.
