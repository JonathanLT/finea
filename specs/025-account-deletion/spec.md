# Feature Specification: Suppression de son compte

**Feature Branch**: `025-account-deletion`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Travaille en autonomie pour améliorer l'application (ajouter des
fonctionnalités, améliorer l'UX)." Un membre peut quitter ou supprimer un foyer, mais son nom, son
adresse et son lien avec Google restent enregistrés sans limite de durée : il doit pouvoir les faire
effacer lui-même.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Supprimer son compte (Priority: P1)

En tant que membre, je veux supprimer mon compte depuis les paramètres, afin que Finéa ne garde plus
rien sur moi.

**Independent Test**: Avec un compte seul dans un foyer et membre d'un autre, supprimer le compte, et
vérifier que le premier foyer a disparu, que le second garde ses chiffres, et qu'aucun nom ni aucune
adresse de la personne ne reste dans la table des utilisateurs.

**Acceptance Scenarios**:

1. **Given** un membre, **When** il demande la suppression, **Then** l'application explique ce qui
   sera supprimé et ce qui restera, rappelle l'export (013), et demande une confirmation.
2. **Given** un foyer dont il est le seul membre, **When** il confirme, **Then** ce foyer et tout son
   historique sont supprimés.
3. **Given** un foyer partagé, **When** il confirme, **Then** il le quitte, et les transactions qu'il
   y a enregistrées restent, sans son nom.
4. **Given** un compte supprimé, **When** la suppression aboutit, **Then** tous ses appareils sont
   déconnectés, et la page de connexion le confirme.
5. **Given** un compte supprimé, **When** la même personne se connecte à nouveau avec Google, **Then**
   elle obtient un compte neuf et vide.

### Edge Cases

- Le seul administrateur d'un foyer partagé doit d'abord en nommer un autre : le refus cite le foyer,
  et rien n'a changé, pas même dans ses autres foyers.
- Un membre qui n'a plus de foyer n'a plus de paramètres : la page « Vos foyers » lui propose alors la
  suppression.
- Les invitations qu'il a envoyées, et celles qu'il a acceptées, sont supprimées. Une invitation en
  attente à son adresse appartient au foyer qui l'a envoyée : elle expire d'elle-même.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Tout membre DOIT pouvoir supprimer son compte seul, sans écrire à personne.
- **FR-002**: La suppression DOIT effacer son nom, son adresse, son lien avec Google, ses préférences
  et ses sessions.
- **FR-003**: Les chiffres d'un foyer partagé NE DOIVENT PAS changer.
- **FR-004**: Un foyer partagé NE DOIT PAS se retrouver sans administrateur (001).

## Success Criteria *(mandatory)*

- **SC-001**: Après la suppression, aucune donnée ne relie plus les transactions restantes à la
  personne, hormis l'activité du foyer.

## Assumptions

- L'activité du foyer (014) garde les noms tels qu'ils étaient : c'est l'historique commun des
  membres qui restent. La confirmation le dit.
- Hors périmètre : délai de rétractation, suppression par un administrateur, effacement dans les
  sauvegardes de la base.
