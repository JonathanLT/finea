# Feature Specification: Langue de l'application

**Feature Branch**: `020-member-language`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Ajouter des langues."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Utiliser Finéa dans sa langue (Priority: P1)

En tant que membre d'un foyer, je veux choisir la langue de l'application, afin que chacun suive
le budget commun dans la langue qu'il lit le mieux.

**Independent Test**: Deux membres d'un même foyer choisissent deux langues ; chacun voit les
mêmes montants, avec ses propres textes et formats.

**Acceptance Scenarios**:

1. **Given** une première visite, **When** la page de connexion s'affiche, **Then** elle est dans
   la langue du navigateur si Finéa la parle, en français sinon.
2. **Given** un membre qui choisit une langue, **When** il se connecte sur un autre appareil,
   **Then** il y retrouve cette langue.
3. **Given** un membre qui lit l'allemand, **When** il reçoit un e-mail, un message d'erreur ou un
   export, **Then** tous sont en allemand.
4. **Given** un fichier exporté par un membre anglophone, **When** un membre francophone
   l'importe, **Then** les colonnes, les types et les catégories sont reconnus.

### Edge Cases

- Ce que les membres écrivent (libellés, noms d'objectifs, nom du foyer) n'est pas traduit.
- La langue d'une personne invitée est inconnue : l'invitation part dans celle de la personne qui
  invite.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'application DOIT être disponible en français, anglais, allemand, espagnol, italien
  et portugais, y compris les messages du serveur, les e-mails et les exports.
- **FR-002**: La langue DOIT être propre à chaque membre et le suivre sur tous ses appareils.
- **FR-003**: Les dates, les nombres, les montants et les pluriels DOIVENT suivre les usages de la
  langue choisie.
- **FR-004**: La langue DOIT pouvoir être choisie avant de se connecter.
- **FR-005**: L'import DOIT accepter les noms de colonnes, de types et de catégories dans les six
  langues.

## Success Criteria *(mandatory)*

- **SC-001**: Aucun texte manquant : l'application ne se compile pas s'il manque une traduction.
- **SC-002**: Un changement de langue ne modifie aucun montant ni aucune donnée enregistrée.

## Assumptions

- Les traductions ont été écrites sans relecture par des personnes de langue maternelle.
- Hors périmètre : variantes régionales, langues écrites de droite à gauche.
