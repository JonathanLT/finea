# Feature Specification: Filtre par membre

**Feature Branch**: `035-member-filter`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Filtre par membre : voir les transactions et les analyses d'une seule
personne." Chaque ligne dit déjà qui l'a enregistrée, mais on ne peut ni chercher ni additionner par
membre.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Retrouver les transactions d'un membre (Priority: P1)

**Independent Test**: Avec deux membres, filtrer sur l'un et comparer la liste, le nombre et les totaux à
un calcul à la main.

**Acceptance Scenarios**:

1. **Given** plusieurs membres, **When** je choisis l'un d'eux, **Then** seules ses transactions
   s'affichent, et le nombre et les totaux ne comptent qu'elles.
2. **Given** ce filtre, **Then** il se combine avec les autres et s'efface avec eux.
3. **Given** un foyer d'un seul membre, **Then** le filtre n'apparaît pas.

### User Story 2 - Analyser les dépenses d'un membre (Priority: P2)

**Acceptance Scenarios**:

1. **Given** la page des analyses, **When** je choisis un membre, **Then** la répartition, l'évolution et
   le graphique mensuel ne portent que sur ce qu'il a enregistré, et la page le dit.
2. **Given** ce choix, **When** j'ouvre une catégorie, **Then** la liste garde le même membre.

## Requirements *(mandatory)*

- **FR-001**: Le filtre DOIT porter sur la personne qui a enregistré la transaction ; pour une
  récurrence, celle qui l'a créée.
- **FR-002**: Le filtre DOIT rester dans l'adresse de la page, comme les autres.
- **FR-003**: Il NE DOIT jamais donner accès à ce qui est hors du foyer.
- **FR-004**: Soldes, budgets et projections restent ceux du foyer entier.

## Success Criteria *(mandatory)*

- **SC-001**: La somme des totaux de chaque membre est égale au total du foyer.

## Assumptions

- Les transactions d'un ancien membre restent dans « Tous », sans choix à son nom.
- Pas de comparaison entre membres : la page aide à comprendre, pas à désigner quelqu'un (docs/DESIGN.md).
