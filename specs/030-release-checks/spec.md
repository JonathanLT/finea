# Feature Specification: Contrôles automatiques

**Feature Branch**: `030-release-checks`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Contrôles automatiques : tous les tests et vérifications en une commande avant
chaque mise en ligne." Il faut aujourd'hui sept commandes dans deux dossiers ; en oublier une suffit.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Une seule commande (Priority: P1)

**Independent Test**: Lancer la commande sur un projet sain, puis introduire une erreur de chaque sorte.

**Acceptance Scenarios**:

1. **Given** un projet sain, **When** on lance la commande, **Then** elle dit que tout est bon.
2. **Given** une erreur, **Then** elle nomme le contrôle, montre son message, et échoue.
3. **Given** plusieurs erreurs, **Then** elles apparaissent toutes en une fois.

## Requirements *(mandatory)*

- **FR-001**: Une commande DOIT lancer, des deux côtés, la relecture du code, les types, les tests, la
  construction, et la recherche de failles connues dans les dépendances.
- **FR-002**: Elle DOIT échouer dès qu'un contrôle échoue, après les avoir tous lancés.
- **FR-003**: Seuls les messages des contrôles en échec DOIVENT s'afficher.

## Success Criteria *(mandatory)*

- **SC-001**: Moins d'une minute.

## Assumptions

- Hors périmètre : un service d'intégration continue, qui demanderait un dépôt en ligne.
