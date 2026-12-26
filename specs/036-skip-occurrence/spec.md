# Feature Specification: Sauter une échéance

**Feature Branch**: `036-skip-occurrence`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Sauter une échéance sans mettre toute la règle en pause : un mois sans
cantine, un abonnement offert." Aujourd'hui il faut désactiver la récurrence, puis penser à la réactiver.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Sauter la prochaine échéance (Priority: P1)

En tant que membre, je veux dire que la prochaine échéance n'aura pas lieu, afin que rien ne soit
enregistré ce jour-là et que la suite continue seule.

**Independent Test**: Sauter l'échéance de janvier d'une règle mensuelle, passer la date, et vérifier que
rien n'est créé en janvier et que février l'est.

**Acceptance Scenarios**:

1. **Given** une récurrence active, **When** je saute la prochaine échéance, **Then** la suivante devient
   la prochaine, et la récurrence dit laquelle est sautée.
2. **Given** une échéance sautée, **Then** elle ne compte plus dans le solde prévu, les alertes, les
   échéances de la semaine ni les e-mails.
3. **Given** une échéance sautée, **When** je saute encore, **Then** la suivante l'est aussi.

### User Story 2 - Revenir en arrière (Priority: P1)

**Acceptance Scenarios**:

1. **Given** des échéances sautées à venir, **When** je les rétablis, **Then** la récurrence est comme
   avant.

### Edge Cases

- Une échéance déjà enregistrée ne se saute pas : la transaction se supprime.
- Deux membres sautent la même en même temps : une seule est sautée, l'autre est prévenu.
- Changer la fréquence rétablit les échéances sautées, qui n'ont plus de sens.
- Mettre en pause puis réactiver garde les échéances sautées.

## Requirements *(mandatory)*

- **FR-001**: Tout membre DOIT pouvoir sauter la prochaine échéance d'une récurrence active.
- **FR-002**: Une échéance sautée NE DOIT créer aucune transaction ni compter dans aucune projection.
- **FR-003**: Les échéances sautées à venir DOIVENT être visibles et pouvoir être rétablies.
- **FR-004**: Chaque saut et chaque rétablissement DOIT figurer dans l'activité du foyer.

## Success Criteria *(mandatory)*

- **SC-001**: Sauter une échéance prend deux gestes depuis la page des récurrences.
- **SC-002**: Sauter puis rétablir redonne exactement le même solde prévu.

## Assumptions

- On saute la prochaine, puis la suivante : choisir une date lointaine n'est pas demandé.
