# Feature Specification: Budgets plus souples

**Feature Branch**: `037-flexible-budgets`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Budgets plus souples : reporter ce qui reste d'un mois sur l'autre, et garder
l'historique des montants." Aujourd'hui changer un budget réécrit aussi tous les mois passés, et ce qui
n'est pas dépensé en vêtements en novembre est perdu pour décembre.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Changer un budget sans réécrire le passé (Priority: P1)

**Independent Test**: Fixer un budget en novembre, le changer en décembre, puis relire novembre.

**Acceptance Scenarios**:

1. **Given** un budget de 100 €, **When** je le passe à 120 €, **Then** ce mois-ci et les suivants valent
   120 €, et les mois passés gardent 100 €.
2. **Given** un budget supprimé, **Then** les mois passés gardent le leur.
3. **Given** un mois passé à l'écran, **Then** ses budgets se lisent mais ne se changent pas.
4. **Given** le choix d'un montant, **Then** les trois derniers mois montrent ce qui a été dépensé et le
   budget d'alors.

### User Story 2 - Reporter ce qui reste (Priority: P1)

En tant que membre, je veux que ce qui n'a pas été dépensé s'ajoute au mois suivant, pour les dépenses qui
tombent par à-coups : vêtements, cadeaux, santé.

**Independent Test**: Avec 100 € par mois et le report, dépenser 30 € puis 150 € et lire les deux mois
suivants.

**Acceptance Scenarios**:

1. **Given** un budget de 100 € avec report et 30 € dépensés, **Then** le mois suivant dispose de 170 €, et
   la page dit que 70 € viennent des mois précédents.
2. **Given** un dépassement, **Then** le mois suivant repart de son montant normal, jamais de moins.
3. **Given** un budget sans report, **Then** rien ne change pour lui.
4. **Given** un montant reporté, **Then** les alertes et les totaux en tiennent compte.

### Edge Cases

- Le report commence avec le mois où il est choisi : le mois suivant est le premier à en profiter.
- L'arrêter remet le compteur à zéro tout de suite.
- Un mois à venir ne montre aucun report : le mois en cours n'est pas fini.

## Requirements *(mandatory)*

- **FR-001**: Un montant DOIT valoir du mois où il est choisi jusqu'au changement suivant.
- **FR-002**: Le report DOIT se choisir catégorie par catégorie, et être coupé au départ.
- **FR-003**: Le report DOIT être ce qui restait du mois précédent, report compris, et jamais négatif.
- **FR-004**: Le montant reporté DOIT toujours être montré à part du budget du mois.
- **FR-005**: La projection DOIT garder le montant mensuel comme référence (026) : un reste est une
  marge, pas une dépense attendue.
- **FR-006**: Les budgets d'avant cette version DOIVENT rester les mêmes pour tous les mois.

## Success Criteria *(mandatory)*

- **SC-001**: Relire un mois passé donne toujours le même budget, quoi qu'on change ensuite.
- **SC-002**: Sans report choisi, aucun montant affiché ne change avec cette version.

## Assumptions

- Une transaction ajoutée après coup dans un mois passé change le report des mois suivants : il est
  recalculé, jamais figé.
- Hors périmètre : budgets hebdomadaires ou annuels, transfert entre budgets.
