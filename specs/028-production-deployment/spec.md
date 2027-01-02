# Feature Specification: Mise en ligne

**Feature Branch**: `028-production-deployment`

**Created**: 2026-12-25

**Status**: Implemented (hébergement et domaine choisis ; e-mails par Gmail, compte à renseigner)

**Input**: User description: "Mise en ligne : hébergement, HTTPS, vrai serveur d'e-mails." L'application ne
tourne que sur le Mac de son auteur ; le reste du foyer ne peut pas l'ouvrir.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mettre en ligne en une commande (Priority: P1)

En tant que responsable de l'installation, je veux démarrer Finéa sur un serveur loué en remplissant un
seul fichier de réglages, afin que le foyer l'ouvre de partout, en HTTPS.

**Independent Test**: Sur une machine vierge munie de Docker, remplir le fichier, lancer la commande,
et ouvrir l'application en HTTPS.

**Acceptance Scenarios**:

1. **Given** le fichier rempli, **When** on lance la commande, **Then** la base est créée, à jour, et
   l'application répond en HTTPS.
2. **Given** un réglage obligatoire absent, **When** on lance la commande, **Then** elle s'arrête en le
   nommant.
3. **Given** une nouvelle version, **When** on relance la même commande, **Then** les données restent et
   les requêtes en cours se terminent.
4. **Given** un redémarrage de la machine, **Then** tout repart seul.

### User Story 2 - De vrais e-mails (Priority: P1)

**Independent Test**: Avec les réglages d'un fournisseur, s'envoyer l'e-mail de test des paramètres.

**Acceptance Scenarios**:

1. **Given** un serveur d'e-mails en ligne, **When** un e-mail part, **Then** la connexion est chiffrée,
   ou l'envoi échoue : le mot de passe ne circule jamais en clair.

### User Story 3 - Savoir si l'application répond (Priority: P2)

**Acceptance Scenarios**:

1. **Given** la base injoignable, **When** on interroge l'état de l'application, **Then** elle répond
   qu'elle ne va pas bien, sans détail technique.

## Clarifications

### Session 2026-12-25

- Q: Quel hébergement ? → A: Un serveur avec Docker, que le responsable possède déjà.
- Q: Le serveur est-il réservé à Finéa ? → A: Non, un autre site y tient déjà les ports du web. Finéa se
  place derrière son serveur web, sans rien changer à l'autre site ; seul un serveur réservé à Finéa
  utilise le HTTPS fourni avec l'application.
- Q: À quelle adresse ? → A: Un sous-domaine, choisi dans `DOMAIN`. Le domaine peut ne pas envoyer d'e-mails : Finéa
  écrit alors depuis l'adresse d'un fournisseur.
- Q: Depuis quelle adresse partent les e-mails ? → A: Une adresse Gmail, avec un mot de passe
  d'application. Le domaine ne change pas.

### Session 2026-12-30

- Q: Que change la spec 046 ? → A: Une copie de la base précède les migrations (FR-005) ; sans elle, la nouvelle
  version ne démarre pas. Une seconde adresse dit si les copies sont fiables (FR-007).

## Requirements *(mandatory)*

- **FR-001**: L'ensemble (application, base, HTTPS) DOIT se lancer et se mettre à jour en une commande.
- **FR-002**: Le certificat HTTPS DOIT être obtenu et renouvelé sans intervention, par l'application ou par
  le serveur web déjà en place.
- **FR-003**: Seuls les ports du web DOIVENT être ouverts : la base n'est pas joignable de l'extérieur.
- **FR-004**: Les données et les certificats DOIVENT survivre à une mise à jour.
- **FR-005**: Les migrations DOIVENT s'appliquer avant que la nouvelle version ne réponde.
- **FR-006**: Aucun mot de passe NE DOIT figurer dans l'image ni dans un fichier versionné.
- **FR-007**: Une adresse DOIT dire si l'application et sa base répondent.
- **FR-008**: En production, l'envoi d'e-mails avec un mot de passe DOIT être chiffré.
- **FR-009**: `index.html` et `sw.js` NE DOIVENT PAS être gardés en cache ; les fichiers nommés d'après
  leur contenu DOIVENT l'être.
- **FR-010**: L'installation NE DOIT PAS prendre les ports du web si on ne le demande pas, et l'application NE
  DOIT être joignable que depuis le serveur lui-même.

## Success Criteria *(mandatory)*

- **SC-001**: Moins de 15 minutes entre un serveur vierge et la page de connexion.
- **SC-002**: Une mise à jour ne perd aucune donnée.

## Assumptions

- Un seul serveur, pour un petit nombre de foyers.
- Louer le serveur, acheter le nom de domaine, déclarer l'adresse chez Google et choisir le fournisseur
  d'e-mails restent à la charge du responsable.
