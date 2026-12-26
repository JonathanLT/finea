# Feature Specification: Catégories personnalisées

**Feature Branch**: `032-custom-categories`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Catégories personnalisées : chaque foyer crée les siennes." Les onze catégories
sont les mêmes pour tous : les frais des enfants, d'un animal ou de travaux finissent dans « Autres »,
qui ne répond plus à « Où va mon argent ? ».

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Créer une catégorie et s'en servir (Priority: P1)

En tant que membre, je veux créer « Enfants » et y classer nos dépenses, afin de savoir ce qu'ils coûtent.

**Independent Test**: Créer une catégorie, y enregistrer une dépense, et la retrouver partout où les
catégories apparaissent : tableau de bord, analyses, budgets, projections, e-mails, export, import.

**Acceptance Scenarios**:

1. **Given** un membre dans les paramètres, **When** il ajoute une catégorie de dépense ou de revenu,
   **Then** elle est proposée aussitôt, pour tous les membres, à côté de celles de l'application.
2. **Given** une catégorie du foyer, **Then** elle peut avoir un budget, et ses alertes la nomment.
3. **Given** un nom déjà pris, même avec d'autres accents ou majuscules, **Then** il est refusé.
4. **Given** un export contenant une catégorie du foyer, **When** on le réimporte, **Then** elle est
   reconnue.

### User Story 2 - Renommer et supprimer (Priority: P2)

**Independent Test**: Renommer puis supprimer une catégorie qui a déjà servi, et vérifier les chiffres
passés.

**Acceptance Scenarios**:

1. **Given** une catégorie renommée, **Then** le nouveau nom vaut aussi pour les transactions passées.
2. **Given** une catégorie supprimée, **Then** elle n'est plus proposée et son budget disparaît, mais
   les transactions passées la gardent : aucun total ne change.
3. **Given** une catégorie supprimée puis recréée sous le même nom, **Then** elle retrouve son passé.

### Edge Cases

- Une transaction notée hors connexion dans une catégorie supprimée entre-temps est acceptée.
- Une récurrence classée dans une catégorie supprimée continue.
- Une catégorie d'un autre foyer est refusée comme si elle n'existait pas.

## Requirements *(mandatory)*

- **FR-001**: Tout membre DOIT pouvoir créer, renommer et supprimer les catégories de son foyer.
- **FR-002**: Une catégorie DOIT valoir pour les dépenses ou pour les revenus, sans pouvoir en changer.
- **FR-003**: Elle DOIT servir partout où une catégorie de l'application sert.
- **FR-004**: Supprimer une catégorie NE DOIT modifier aucune transaction.
- **FR-005**: Chaque changement DOIT figurer dans l'activité du foyer (014).
- **FR-006**: Une catégorie NE DOIT être visible ni utilisable hors de son foyer.
- **FR-007**: Dans les graphiques, sa couleur DOIT se distinguer des autres, et son nom l'accompagner.

## Success Criteria *(mandatory)*

- **SC-001**: Aucun total passé ne change lors de la mise à jour, d'un renommage ou d'une suppression.
- **SC-002**: Une catégorie est créée et utilisée en moins d'une minute.

## Assumptions

- Les catégories de l'application restent : elles sont traduites, et « Épargne » alimente les objectifs.
- Hors périmètre : choix de l'icône ou de la couleur, sous-catégories, masquage des catégories de
  l'application.
