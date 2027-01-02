# Feature Specification: Remise à zéro du foyer

**Feature Branch**: `041-foyer-reset`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Ajoute une fonctionnalité de reset du foyer pour repartir à zéro." Aujourd'hui,
il faut tout supprimer un par un, ou supprimer le foyer et réinviter chacun.

## Clarifications

### Session 2026-12-25

- Q: Que garde-t-on ? → A: Le foyer lui-même (nom, devise), ses membres, leurs rôles et les invitations.
  Tout ce qui décrit l'argent est effacé. (Choix par défaut, à confirmer par l'utilisateur.)
- Q: Et l'activité du foyer ? → A: Elle reste : une entrée du journal ne peut pas être supprimée
  (spec 014). La remise à zéro y est elle-même inscrite.

### Session 2026-12-30

- Q: Que devient le seuil d'alerte (047) ? → A: Il revient à 0, comme le solde de départ.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Repartir à zéro sans refaire le foyer (Priority: P1)

En tant qu'administrateur, je veux effacer toutes les données financières du foyer en une fois, afin de
recommencer, par exemple après une période d'essai, sans réinviter les membres.

**Independent Test**: Remplir un foyer à deux membres, le remettre à zéro, et retrouver les deux membres
devant un foyer vide.

**Acceptance Scenarios**:

1. **Given** un foyer rempli, **When** l'administrateur confirme la remise à zéro, **Then** il ne reste ni
   transaction, ni justificatif, ni récurrence, ni objectif d'épargne, ni budget, ni import, ni catégorie
   personnalisée, ni compte ajouté, et le solde est à 0.
2. **Given** la même remise à zéro, **Then** le nom, la devise, les membres, leurs rôles et les invitations
   sont inchangés, et l'activité du foyer dit qui l'a faite.
3. **Given** un membre qui n'est pas administrateur, **Then** l'action ne lui est pas proposée, et elle est
   refusée s'il la tente.

### Edge Cases

- Effacement interrompu par une erreur : rien n'est effacé.
- Un autre membre enregistre au même moment : sa saisie est effacée avec le reste ou arrive après, jamais
  à moitié.
- Une saisie faite hors connexion et pas encore envoyée arrive ensuite dans le foyer remis à zéro.
- Les autres foyers d'un membre ne changent pas.

## Requirements *(mandatory)*

- **FR-001**: Un administrateur DOIT pouvoir effacer en une fois toutes les données financières du foyer :
  transactions, justificatifs, récurrences, objectifs d'épargne et leurs mouvements, budgets, imports,
  catégories personnalisées, comptes ajoutés, solde de départ.
- **FR-002**: Le foyer, son nom, sa devise, ses membres, leurs rôles, ses invitations et son activité
  DOIVENT être conservés.
- **FR-003**: Seul un administrateur DOIT pouvoir le faire.
- **FR-004**: L'effacement DOIT être complet ou ne pas avoir lieu.
- **FR-005**: Avant d'agir, l'interface DOIT dire ce qui sera effacé et gardé, que c'est définitif et vaut
  pour tous les membres, conseiller l'export, et exiger une case cochée puis une confirmation.
- **FR-006**: L'activité DOIT indiquer qui a remis le foyer à zéro et quand.
- **FR-007**: Une alerte déjà envoyée avant la remise à zéro NE DOIT PAS empêcher d'en envoyer une nouvelle.

## Success Criteria *(mandatory)*

- **SC-001**: Repartir à zéro prend moins d'une minute, quel que soit le nombre de transactions.
- **SC-002**: Aucun membre n'a besoin d'être réinvité.

## Assumptions

- Pas d'annulation dans l'application : seule une sauvegarde (spec 027) permet de revenir en arrière.
- Choisir une partie des données à effacer n'est pas demandé.
