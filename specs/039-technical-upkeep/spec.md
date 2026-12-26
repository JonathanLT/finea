# Feature Specification: Entretien technique

**Feature Branch**: `039-technical-upkeep`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Entretien technique : mettre à jour Prisma, Express et ESLint ; regrouper
les 12 requêtes de la vue annuelle."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Une vue annuelle en une demande (Priority: P1)

En tant que membre avec un réseau lent, je veux que le tableau de bord sur 12 mois arrive d'un coup.

**Independent Test**: Ouvrir le tableau de bord et les projections sur 12 mois et compter les demandes.

**Acceptance Scenarios**:

1. **Given** une période de 12 mois, **Then** une seule demande donne les 12 mois.
2. **Given** la même période, **Then** chaque montant est celui d'avant, au centime près.

### User Story 2 - Des outils encore suivis (Priority: P1)

En tant que responsable du foyer, je veux que l'application repose sur des versions qui reçoivent encore
des corrections de sécurité.

**Acceptance Scenarios**:

1. **Given** les nouvelles versions, **Then** toutes les vérifications passent et les données sont lues
   comme avant.
2. **Given** une installation existante, **Then** la mettre à jour ne demande rien de plus que d'habitude.

## Requirements *(mandatory)*

- **FR-001**: Le tableau de bord et les projections DOIVENT obtenir leur période en une demande.
- **FR-002**: Aucun montant NE DOIT changer.
- **FR-003**: Prisma, Express et ESLint DOIVENT passer à une version majeure maintenue.
- **FR-004**: Aucune règle de contrôle du code NE DOIT être assouplie.

## Success Criteria *(mandatory)*

- **SC-001**: 1 demande au lieu de 12 pour une période de 12 mois.
- **SC-002**: Aucune alerte de sécurité connue dans les dépendances.

## Assumptions

- Hors périmètre : Prisma 8 (une réécriture de tous les accès à la base, pas une mise à jour), TypeScript 7
  (pas encore accepté par `typescript-eslint`), Tailwind 4 (tout le thème à reprendre).
