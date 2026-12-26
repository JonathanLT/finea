# Feature Specification: Tests des écrans

**Feature Branch**: `034-page-tests`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Tests des écrans : plusieurs pages n'ont aucun test (tableau de bord,
budgets, épargne, membres, paramètres...)." Une erreur dans l'une d'elles ne se voit aujourd'hui qu'en
l'ouvrant.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Savoir qu'un écran marche encore (Priority: P1)

En tant que personne qui fait évoluer Finéa, je veux qu'un contrôle échoue dès qu'un écran ne s'affiche
plus ou n'enregistre plus, afin de ne pas l'apprendre d'un membre du foyer.

**Independent Test**: Casser l'enregistrement d'un budget et vérifier que `npm run check` le dit.

**Acceptance Scenarios**:

1. **Given** chaque page de l'application, **When** ses données arrivent, **Then** un test vérifie
   qu'elle montre les bons montants et les bons noms.
2. **Given** chaque page qui enregistre quelque chose, **Then** un test vérifie ce qu'elle envoie.
3. **Given** des données qui n'arrivent pas, **Then** un test vérifie que la page le dit au lieu de
   rester vide.

## Requirements *(mandatory)*

- **FR-001**: Chaque page DOIT avoir au moins un test de son affichage.
- **FR-002**: Chaque page qui charge des données DOIT avoir un test de l'échec de ce chargement.
- **FR-003**: Les actions sans retour (supprimer, quitter, changer de devise) DOIVENT être testées comme
  demandant une confirmation.
- **FR-004**: Ces tests DOIVENT faire partie du contrôle existant (030), sans outil de plus.

## Success Criteria *(mandatory)*

- **SC-001**: Aucune page de `frontend/src/pages/` n'est sans test.
- **SC-002**: Le contrôle complet reste sous une minute.

## Assumptions

- Les tests simulent le serveur, déjà couvert par ses propres tests.
- Hors périmètre : parcours complets dans un vrai navigateur, comparaison d'images.
