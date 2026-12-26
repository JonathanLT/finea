# Feature Specification: PWA et usage hors-ligne

**Feature Branch**: `016-pwa-offline`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "PWA et usage hors-ligne : permettre d'installer l'application sur l'écran d'accueil du téléphone, et de consulter les données déjà chargées ainsi que de saisir une nouvelle transaction même sans connexion internet, celle-ci étant synchronisée dès le retour de la connexion."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Installer l'application sur l'écran d'accueil (Priority: P1)

En tant qu'utilisateur, je veux installer l'application sur l'écran d'accueil de mon
téléphone, afin d'y accéder comme à une application native, sans passer par un
navigateur ni un magasin d'applications.

**Why this priority**: C'est la partie la plus simple et la plus immédiatement utile des
trois volets de la demande ; elle ne dépend d'aucune autre capacité hors-ligne pour
apporter de la valeur (accès rapide, icône dédiée).

**Independent Test**: Peut être testée en ouvrant l'application dans un navigateur mobile
compatible, en suivant la procédure d'installation proposée, et en vérifiant qu'une icône
dédiée apparaît sur l'écran d'accueil et ouvre l'application dans une fenêtre dédiée, sans
barre d'adresse de navigateur.

**Acceptance Scenarios**:

1. **Given** un utilisateur sur un navigateur et un appareil compatibles, **When** il
   choisit d'installer l'application, **Then** une icône est ajoutée à son écran d'accueil.
2. **Given** l'application installée sur l'écran d'accueil, **When** l'utilisateur la
   lance depuis cette icône, **Then** elle s'ouvre dans sa propre fenêtre, sans éléments de
   navigateur superflus.

---

### User Story 2 - Consulter les données déjà chargées sans connexion (Priority: P2)

En tant qu'utilisateur, je veux pouvoir continuer à consulter les pages déjà ouvertes
pendant ma session même si ma connexion internet est interrompue, afin de ne pas perdre
l'accès à mes données en cas de coupure temporaire (tunnel, zone blanche, etc.).

**Why this priority**: Apporte de la résilience sans nécessiter la complexité d'une
écriture hors-ligne ; vient avant la saisie hors-ligne car elle est plus simple et pose
moins de risques pour l'exactitude des données financières.

**Independent Test**: Peut être testée en consultant plusieurs pages de l'application
(tableau de bord, transactions, récurrences) pendant que la connexion est active, puis en
coupant la connexion et en vérifiant que ces mêmes pages restent consultables avec les
données déjà affichées.

**Acceptance Scenarios**:

1. **Given** une page déjà consultée pendant la session en cours, **When** la connexion
   internet est interrompue, **Then** cette page reste consultable avec les données déjà
   chargées.
2. **Given** une page jamais consultée pendant la session en cours, **When** l'utilisateur
   tente d'y accéder sans connexion, **Then** un message clair indique que ces données ne
   sont pas disponibles hors-ligne, plutôt qu'une page vide ou une erreur technique.

---

### User Story 3 - Saisir une transaction hors-ligne et la synchroniser au retour de la connexion (Priority: P3)

En tant qu'utilisateur, je veux pouvoir saisir une nouvelle transaction même sans
connexion internet, afin de ne pas oublier une dépense ou un revenu survenu au moment où
je n'ai pas de réseau, cette transaction étant automatiquement envoyée au foyer dès que la
connexion revient.

**Why this priority**: La plus complexe et la plus sensible des trois (elle touche
directement l'exactitude des données financières, Principe I de la constitution) ; elle
vient en dernier pour permettre de livrer l'installation et la consultation hors-ligne
d'abord, de façon indépendante.

**Independent Test**: Peut être testée en coupant la connexion internet, en saisissant une
nouvelle transaction, en vérifiant qu'elle apparaît comme en attente d'envoi, puis en
rétablissant la connexion et en vérifiant qu'elle est automatiquement envoyée et apparaît
ensuite comme une transaction normale du foyer.

**Acceptance Scenarios**:

1. **Given** l'utilisateur sans connexion internet, **When** il saisit une nouvelle
   transaction, **Then** elle est enregistrée localement et affichée comme en attente
   d'envoi.
2. **Given** une transaction enregistrée localement en attente d'envoi, **When** la
   connexion internet revient, **Then** elle est automatiquement envoyée au foyer sans
   action supplémentaire de l'utilisateur, et cesse d'apparaître comme en attente.
3. **Given** une transaction en attente d'envoi, **When** l'application est fermée puis
   rouverte avant le retour de la connexion, **Then** la transaction reste en attente et
   n'est pas perdue.

### Edge Cases

- Que se passe-t-il si la connexion est coupée puis rétablie plusieurs fois avant qu'une
  transaction en attente ait pu être envoyée avec succès ? La transaction ne doit être
  envoyée qu'une seule fois au total, sans duplication, une fois la connexion stable.
- Que se passe-t-il si deux membres du même foyer saisissent chacun une transaction
  hors-ligne au même moment, sur des appareils différents ? Chaque transaction est un
  nouvel enregistrement indépendant ; aucune des deux n'écrase ni n'entre en conflit avec
  l'autre lors de l'envoi.
- Que se passe-t-il si l'utilisateur modifie ou supprime une transaction, une règle
  récurrente ou un objectif d'épargne pendant qu'il est hors-ligne ? Ces actions restent
  hors périmètre de cette itération et doivent rester indisponibles tant que la connexion
  n'est pas rétablie, avec un message clair plutôt qu'un échec silencieux.
- Que se passe-t-il si l'appareil ou le navigateur ne prend pas en charge l'installation
  sur écran d'accueil ? L'application continue de fonctionner normalement dans le
  navigateur, sans proposer l'option d'installation.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT permettre à l'utilisateur d'installer l'application sur
  l'écran d'accueil de son appareil, sur les navigateurs et appareils qui prennent en
  charge cette fonctionnalité.
- **FR-002**: Une fois installée, l'application DOIT s'ouvrir dans une fenêtre dédiée,
  sans éléments de navigation de navigateur superflus.
- **FR-003**: Les pages déjà consultées pendant la session en cours DOIVENT rester
  consultables, avec les données déjà chargées, en l'absence de connexion internet.
- **FR-004**: Le système DOIT afficher un message clair, plutôt qu'une page vide ou une
  erreur technique, quand des données demandées hors-ligne n'ont jamais été chargées
  pendant la session en cours.
- **FR-005**: Le système DOIT permettre de saisir une nouvelle transaction en l'absence de
  connexion internet, et de l'enregistrer localement comme en attente d'envoi.
- **FR-006**: Une transaction enregistrée localement en attente d'envoi DOIT persister en
  cas de fermeture de l'application ou de l'appareil, jusqu'à son envoi réussi.
- **FR-007**: Le système DOIT envoyer automatiquement toute transaction en attente dès que
  la connexion internet est rétablie, sans action supplémentaire de l'utilisateur.
- **FR-008**: Chaque transaction saisie hors-ligne NE DOIT être envoyée qu'une seule fois,
  même si l'envoi est interrompu et retenté plusieurs fois.
- **FR-009**: Une transaction en attente d'envoi DOIT être visuellement distinguée des
  transactions déjà confirmées, par un libellé textuel ou une icône, et non par la seule
  couleur (Constitution, Principe IV).
- **FR-010**: Le système DOIT indiquer, par un libellé visible, quand l'application
  fonctionne actuellement sans connexion internet.
- **FR-011**: Une fois envoyée avec succès, une transaction saisie hors-ligne DOIT
  apparaître de façon identique à une transaction saisie en ligne, sans distinction
  persistante.

### Key Entities *(include if feature involves data)*

- **Transaction en attente d'envoi** : transaction saisie hors-ligne, enregistrée
  localement sur l'appareil jusqu'à son envoi réussi au foyer ; devient une transaction
  normale du foyer une fois synchronisée, sans conserver de distinction propre.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un utilisateur peut ajouter l'application à l'écran d'accueil de son
  téléphone directement depuis l'application, sans passer par un magasin d'applications.
- **SC-002**: 100 % des pages déjà consultées pendant la session en cours restent
  pleinement lisibles en l'absence de connexion internet.
- **SC-003**: Une transaction saisie hors-ligne apparaît dans l'historique du foyer en
  moins de 10 secondes après le retour de la connexion, sans action de l'utilisateur.
- **SC-004**: Sur 100 tentatives d'envoi interrompues puis retentées, 0 transaction n'est
  perdue et 0 n'est dupliquée.

## Assumptions

- La capacité hors-ligne couvre uniquement la consultation des données déjà chargées
  pendant la session en cours et la saisie de nouvelles transactions ; la modification ou
  la suppression de transactions, ainsi que toute action sur les règles récurrentes, les
  objectifs d'épargne, les imports ou les membres du foyer, restent hors périmètre de
  cette itération et nécessitent une connexion active.
- « Les données déjà chargées » désigne les données effectivement affichées pendant la
  session en cours, et non une synchronisation complète et permanente de tout
  l'historique du foyer sur l'appareil.
- Comme chaque transaction hors-ligne est un nouvel enregistrement indépendant (et non la
  modification d'un enregistrement existant), deux transactions saisies hors-ligne par des
  membres différents ne peuvent jamais entrer en conflit entre elles lors de l'envoi.
- L'installation sur écran d'accueil suit le comportement standard des navigateurs qui la
  prennent en charge ; aucun mécanisme de remplacement n'est prévu pour les navigateurs ou
  appareils qui ne la prennent pas en charge.
