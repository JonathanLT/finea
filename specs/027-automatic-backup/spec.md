# Feature Specification: Sauvegarde automatique

**Feature Branch**: `027-automatic-backup`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Sauvegarde automatique : les seules copies sont sur le même Mac." Tout ce que
le foyer a saisi, justificatifs compris, tient dans une base : une panne de disque efface tout.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Une copie chaque jour, sans y penser (Priority: P1)

En tant que responsable de l'installation, je veux qu'une copie de la base soit faite chaque jour dans
le dossier de mon choix, afin de ne perdre au pire qu'une journée.

**Independent Test**: Choisir un dossier, démarrer le serveur, et trouver la copie du jour.

**Acceptance Scenarios**:

1. **Given** un dossier choisi, **When** le serveur tourne, **Then** il contient une copie par jour.
2. **Given** la copie du jour déjà faite, **When** le serveur redémarre, **Then** il n'en refait pas.
3. **Given** plus de 30 copies, **When** une nouvelle réussit, **Then** les plus anciennes disparaissent.
4. **Given** le code source présent, **When** la copie se fait, **Then** il est copié aussi, sans les
   mots de passe.

### User Story 2 - Savoir quand elle échoue (Priority: P2)

**Independent Test**: Rendre le dossier inaccessible, et trouver l'incident enregistré.

**Acceptance Scenarios**:

1. **Given** une copie qui échoue, **Then** l'incident est enregistré (017), aucun fichier incomplet ne
   reste, aucune ancienne copie n'est supprimée, et l'essai suivant a lieu une heure plus tard.
2. **Given** aucun dossier choisi en production, **Then** le serveur le signale à son démarrage.

### User Story 3 - Restaurer (Priority: P1)

**Independent Test**: Restaurer une copie dans une base vide, et compter les mêmes lignes.

**Acceptance Scenarios**:

1. **Given** une copie, **When** on suit la documentation, **Then** la base restaurée est identique.

## Clarifications

### Session 2026-12-25

- Q: Où vont les copies une fois l'application en ligne ? → A: Sur le serveur, où un outil de sauvegarde
  comme Plakar les prend : Finéa dépose sa copie du jour dans un dossier, l'outil l'emporte, chiffrée, avec les
  réglages (`.env`).

### Session 2026-12-30

- Q: Que change la spec 046 ? → A: Les copies peuvent être chiffrées avec une clé. Chacune est accompagnée de ce
  qu'elle doit contenir, et la plus récente est restaurée à l'essai chaque semaine. Les 5 dernières copies faites
  avant une mise à jour s'ajoutent aux 30 quotidiennes (FR-003).

## Requirements *(mandatory)*

- **FR-001**: Le serveur DOIT copier la base entière une fois par jour dans le dossier configuré.
- **FR-002**: Une copie DOIT être complète ou absente, jamais partielle.
- **FR-003**: Le système DOIT garder les 30 dernières copies, et n'en supprimer qu'après une réussite.
- **FR-004**: Un échec DOIT être enregistré comme un incident.
- **FR-005**: Une copie DOIT pouvoir être lancée à la main, et n'être lisible que par son propriétaire.
- **FR-006**: Le mot de passe de la base NE DOIT PAS figurer dans la commande lancée.

## Success Criteria *(mandatory)*

- **SC-001**: Une restauration réelle rend le même nombre de lignes dans chaque table.
- **SC-002**: Au plus 24 heures de saisie perdues, si le dossier est sur une autre machine ou un autre
  disque.

## Assumptions

- Le choix du dossier revient au responsable : c'est lui qui le place hors de la machine (disque externe,
  dossier synchronisé, partage réseau). Des finances familiales partent alors avec lui.
- Hors périmètre : chiffrement des copies, copie continue, restauration depuis l'application.
