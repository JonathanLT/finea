# Feature Specification: Notifications sur téléphone

**Feature Branch**: `038-push-notifications`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Notifications sur téléphone (push) : être prévenu sur son téléphone, pas
seulement par e-mail." Aujourd'hui une alerte de découvert attend qu'on lise ses e-mails.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Être prévenu sur son appareil (Priority: P1)

**Independent Test**: Activer les notifications sur un téléphone, provoquer une alerte, et voir la
notification arriver application fermée.

**Acceptance Scenarios**:

1. **Given** les alertes cochées, **When** j'active « Sur cet appareil », **Then** une première
   notification confirme qu'elles arrivent.
2. **Given** un appareil activé, **When** un e-mail de notification part, **Then** l'appareil reçoit une
   notification avec le même objet, dans ma langue.
3. **Given** une notification, **When** je la touche, **Then** Finéa s'ouvre sur la page concernée.

### User Story 2 - Ne plus l'être (Priority: P1)

**Acceptance Scenarios**:

1. **Given** un appareil activé, **When** je désactive ou je me déconnecte, **Then** il ne reçoit plus rien.
2. **Given** un téléphone perdu, **When** je déconnecte mes autres appareils, **Then** il ne reçoit plus
   rien non plus.

### Edge Cases

- Notifications bloquées dans le navigateur, ou navigateur qui n'en reçoit pas (iPhone sans
  l'application installée) : la page l'explique au lieu de proposer un bouton sans effet.
- Un autre membre se connecte sur le même navigateur et l'active : l'appareil est désormais le sien.
- Une session expirée ne coupe pas les notifications ; une déconnexion, si.
- Serveur sans clés : rien n'est proposé.

## Requirements *(mandatory)*

- **FR-001**: Les notifications sur l'appareil DOIVENT être coupées au départ et s'activer appareil par
  appareil.
- **FR-002**: Elles DOIVENT suivre les choix déjà faits pour les e-mails, une seule fois chacune.
- **FR-003**: Elles NE DOIVENT contenir aucun montant : un écran verrouillé est lisible par tous.
- **FR-004**: Un envoi impossible NE DOIT empêcher ni l'e-mail ni les autres appareils, et DOIT être
  consigné.
- **FR-005**: Le serveur NE DOIT écrire qu'aux services de notification des navigateurs.

## Success Criteria *(mandatory)*

- **SC-001**: Activer un appareil prend deux gestes, dont l'autorisation du navigateur.
- **SC-002**: Aucun appareil déconnecté volontairement ne reçoit de notification.

## Assumptions

- La notification s'ajoute à l'e-mail, elle ne le remplace pas : elle ne dit pas tout (FR-003).
- Hors périmètre : choisir des sujets différents par appareil, heures de silence (rien ne part avant 8 h).
