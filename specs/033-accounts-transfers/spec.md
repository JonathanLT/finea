# Feature Specification: Plusieurs comptes et virements

**Feature Branch**: `033-accounts-transfers`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Plusieurs comptes + virements : compte courant, compte joint, livret." Aujourd'hui
le foyer n'a qu'un solde. Un virement vers un livret passe pour une dépense, et le relevé d'un second
compte ne peut pas être importé sans tout mélanger.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Suivre plusieurs comptes (Priority: P1)

En tant que membre, je veux ajouter nos autres comptes, afin de voir ce que contient chacun.

**Independent Test**: Ajouter un compte joint et un livret, y enregistrer des mouvements, et comparer le
solde de chacun à un calcul à la main.

**Acceptance Scenarios**:

1. **Given** un foyer sans autre compte, **Then** aucun écran ne change pour lui.
2. **Given** un membre, **When** il ajoute un compte avec son solde du jour, **Then** le tableau de bord
   montre le solde de chaque compte.
3. **Given** un compte du quotidien, **Then** son solde compte dans le solde et la projection du foyer ;
   **given** un compte d'épargne, **Then** il est montré à part et n'y compte pas.
4. **Given** une transaction ou une récurrence, **Then** elle peut être rangée dans un compte du
   quotidien.

### User Story 2 - Virer d'un compte à l'autre (Priority: P1)

**Independent Test**: Virer 200 € vers le livret et vérifier que ni les dépenses, ni les revenus, ni les
budgets ne bougent.

**Acceptance Scenarios**:

1. **Given** deux comptes, **When** un virement est enregistré, **Then** l'un baisse, l'autre monte
   d'autant, et le total de tous les comptes ne change pas.
2. **Given** un virement, **Then** il n'est ni une dépense ni un revenu, nulle part.
3. **Given** un virement mensuel vers le livret, **Then** la projection de fin de mois en tient compte.

### User Story 3 - Importer le relevé de chaque compte (Priority: P2)

**Acceptance Scenarios**:

1. **Given** plusieurs comptes, **When** un relevé est importé, **Then** le membre dit de quel compte il
   vient, et seules les transactions de ce compte y sont comparées.
2. **Given** un virement déjà noté, **Then** la ligne qui lui correspond est reconnue sur le relevé de
   l'un comme de l'autre compte.

### Edge Cases

- Supprimer un compte vide de tout mouvement l'efface ; sinon son solde doit être à zéro, et il est
  seulement retiré des choix. Le compte principal ne se supprime pas.
- Une transaction notée hors connexion sur un compte supprimé entre-temps est acceptée, et le compte
  réapparaît dans les soldes tant qu'il n'est pas vide.
- Transformer un virement en dépense, ou l'inverse, est possible.

## Requirements *(mandatory)*

- **FR-001**: Tout membre DOIT pouvoir ajouter, renommer, supprimer un compte et corriger son solde.
- **FR-002**: Un compte DOIT être du quotidien ou d'épargne, sans pouvoir en changer.
- **FR-003**: Dépenses et revenus DOIVENT être rangés dans un compte du quotidien ; un compte d'épargne
  ne reçoit que des virements.
- **FR-004**: Un virement NE DOIT compter ni comme dépense ni comme revenu.
- **FR-005**: Le solde du foyer DOIT être la somme des comptes du quotidien.
- **FR-006**: Tout ce qui existait avant DOIT rester dans le compte principal, sans changer aucun solde.
- **FR-007**: Export et import DOIVENT conserver les comptes.
- **FR-008**: Un compte NE DOIT être visible ni utilisable hors de son foyer ; chaque changement figure
  dans l'activité.

## Success Criteria *(mandatory)*

- **SC-001**: Le solde du foyer est identique avant et après la mise à jour.
- **SC-002**: La somme de tous les comptes ne change jamais à cause d'un virement.

## Assumptions

- Tous les comptes sont dans la devise du foyer, et visibles de tous ses membres.
- Un versement noté à la main dans un objectif d'épargne sort du compte principal, comme avant : il ne
  faut pas le noter aussi comme virement.
- Les intérêts d'un livret se notent en corrigeant son solde.
- Hors périmètre : connexion à la banque ; reconnaître tout seul un virement encore inconnu dans un
  relevé (il s'importe comme dépense ou revenu, et se corrige en « Virement »).
