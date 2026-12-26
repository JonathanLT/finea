# Feature Specification: Notifications par e-mail

**Feature Branch**: `018-email-notifications`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Mettre en place le système de notification par email."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Être prévenu sans ouvrir l'application (Priority: P1)

En tant que membre d'un foyer, je veux recevoir par e-mail les alertes, les échéances de la
semaine et le bilan du mois, afin de suivre mon budget même quand je n'ouvre pas Finéa.

**Why this priority**: Les alertes (012) n'aident que la personne qui ouvre l'application au
bon moment.

**Independent Test**: Cocher « Les alertes » dans les paramètres, dépasser un budget, et
vérifier qu'un seul e-mail arrive.

**Acceptance Scenarios**:

1. **Given** un membre qui n'a rien coché, **When** une alerte apparaît, **Then** il ne reçoit
   aucun e-mail de notification.
2. **Given** un membre qui a coché « Les alertes », **When** un budget atteint 90 %, est
   dépassé, ou que le solde risque de passer sous zéro, **Then** il reçoit un e-mail, une seule
   fois pour chaque situation.
3. **Given** un membre qui a coché « Les échéances de la semaine », **When** la semaine
   commence, **Then** il reçoit la liste des mouvements récurrents des 7 jours à venir.
4. **Given** un membre qui a coché « Le bilan du mois », **When** le mois commence, **Then** il
   reçoit les revenus, les dépenses, le solde et les plus grosses dépenses du mois précédent, avec un
   lien vers le tableau de bord de ce mois.

---

### User Story 2 - Vérifier que les e-mails arrivent (Priority: P2)

En tant que membre, je veux m'envoyer un e-mail de test, afin de savoir si les notifications
me parviendront.

**Acceptance Scenarios**:

1. **Given** un envoi qui fonctionne, **When** le membre demande un test, **Then** l'e-mail
   arrive et l'application le confirme.
2. **Given** un serveur d'e-mails injoignable, **When** le membre demande un test, **Then**
   l'application l'explique et propose de réessayer.

### Edge Cases

- Un membre de deux foyers reçoit un e-mail par foyer, avec la devise de chacun.
- Aucune échéance dans la semaine, ou un mois sans mouvement : aucun e-mail.
- Le serveur était arrêté le lundi ou le 1er : l'e-mail part jusqu'au mercredi, ou jusqu'au 5.
- Le serveur redémarre, ou tourne en plusieurs exemplaires : aucun e-mail en double.
- L'envoi échoue : il est retenté à l'heure suivante, et l'équipe est prévenue (017).
- Une alerte disparaît puis revient dans le même mois : elle n'est pas envoyée une seconde fois.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Chaque membre DOIT choisir lui-même ses e-mails parmi trois : les alertes, les
  échéances de la semaine, le bilan du mois. Aucun n'est activé par défaut.
- **FR-002**: Le système DOIT envoyer chaque notification une seule fois à chaque membre.
- **FR-003**: Une notification dont l'envoi échoue DOIT être retentée.
- **FR-004**: Aucune notification NE DOIT partir avant 8 h, heure du serveur.
- **FR-005**: Un e-mail DOIT être écrit dans la langue du membre (020), avec les montants dans la
  devise du foyer (021), et porter les mêmes textes d'alerte que l'application.
- **FR-006**: Un e-mail de notification DOIT rappeler pourquoi il est reçu et mener au réglage qui
  l'arrête.
- **FR-007**: Chaque e-mail DOIT exister aussi en texte seul.
- **FR-008**: Un membre DOIT pouvoir s'envoyer un e-mail de test, au plus 10 fois par quart
  d'heure et par adresse IP.

### Key Entities

- **Préférences de notification** : trois choix, portés par le membre et valables pour tous ses
  foyers.
- **Notification envoyée** : trace d'un envoi à un membre, qui empêche le doublon.

## Success Criteria *(mandatory)*

- **SC-001**: Une alerte arrive par e-mail au plus une heure après son apparition, entre 8 h et
  minuit.
- **SC-002**: 0 e-mail en double, même si deux envois se chevauchent.
- **SC-003**: 0 e-mail de notification reçu sans l'avoir demandé.

## Assumptions

- Hors périmètre : notifications push et SMS, choix différent selon le foyer, désinscription en
  un clic sans se connecter.
- L'envoi passe par le serveur SMTP déjà configuré pour les invitations.
