# Feature Specification: Alerte en cas de panne

**Feature Branch**: `031-failure-alerts`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Alerte en cas de panne : être prévenu quand une erreur est enregistrée."
L'application enregistre ses erreurs (017), mais personne ne lit cette liste.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Être prévenu (Priority: P1)

En tant que responsable de l'installation, je veux recevoir un e-mail quand une erreur est enregistrée,
afin de la corriger avant que le foyer ne s'en plaigne.

**Independent Test**: Provoquer une erreur, et recevoir un e-mail ; la provoquer dix fois, et n'en
recevoir qu'un.

**Acceptance Scenarios**:

1. **Given** une adresse configurée, **When** une erreur nouvelle survient, **Then** un e-mail part.
2. **Given** la même erreur répétée, **Then** au plus un e-mail par jour, avec le nombre de fois.
3. **Given** un serveur d'e-mails en panne, **Then** l'application répond comme avant, et l'alerte
   repart à l'erreur suivante.
4. **Given** une simple lenteur, **Then** elle est enregistrée, sans e-mail.

## Requirements *(mandatory)*

- **FR-001**: Une erreur de calcul ou une panne DOIT déclencher un e-mail à l'adresse configurée.
- **FR-002**: Une même erreur NE DOIT PAS déclencher plus d'un e-mail par 24 heures.
- **FR-003**: L'e-mail NE DOIT contenir ni montant, ni nom, ni message technique : une référence suffit
  pour retrouver l'incident.
- **FR-004**: L'envoi NE DOIT NI retarder la réponse au membre, NI créer un nouvel incident s'il échoue.
- **FR-005**: Une sauvegarde manquée (027) DOIT prévenir de la même façon.

## Success Criteria *(mandatory)*

- **SC-001**: Une erreur est connue en moins de cinq minutes.

## Assumptions

- L'application ne peut pas prévenir de son propre arrêt : `GET /api/health` (028) sert à un service de
  surveillance extérieur.
