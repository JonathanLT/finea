# Feature Specification: Photo de profil Google

**Feature Branch**: `040-google-profile-photo`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Récupère les photos de profils Google des comptes." Aujourd'hui, un membre
n'est représenté que par ses initiales.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Reconnaître les membres à leur photo (Priority: P1)

En tant que membre, je veux voir la photo Google de chacun, afin de reconnaître les membres du foyer.

**Independent Test**: Se connecter avec un compte Google qui a une photo, et la voir dans la barre du haut,
les paramètres et la liste des membres.

**Acceptance Scenarios**:

1. **Given** un compte Google avec une photo, **When** je me connecte, **Then** elle remplace mes initiales.
2. **Given** une photo changée chez Google, **When** je me reconnecte, **Then** la nouvelle s'affiche.

### Edge Cases

- Pas encore de photo connue, photo introuvable ou appareil hors ligne : les initiales s'affichent.
- Compte supprimé : l'adresse de la photo est effacée avec le reste.

## Requirements *(mandatory)*

- **FR-001**: À chaque connexion, le système DOIT retenir l'adresse de la photo que Google donne.
- **FR-002**: La photo DOIT s'afficher partout où les initiales s'affichaient, et celles-ci la remplacer
  quand elle manque.
- **FR-003**: La photo d'un membre NE DOIT être donnée qu'à lui-même et aux membres de ses foyers.
- **FR-004**: Supprimer son compte DOIT effacer l'adresse de la photo.

## Success Criteria *(mandatory)*

- **SC-001**: Après une connexion, aucun geste n'est nécessaire pour voir sa photo.

## Assumptions

- Google ne donne la photo qu'à la connexion : celle d'un membre apparaît à sa prochaine connexion.
- Choisir une autre photo dans Finéa n'est pas demandé.
