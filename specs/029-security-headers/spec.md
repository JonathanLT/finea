# Feature Specification: Protection du navigateur

**Feature Branch**: `029-security-headers`

**Created**: 2026-12-25

**Status**: Implemented

**Input**: User description: "Protection du navigateur : en-têtes de sécurité." Rien n'empêche aujourd'hui
un autre site d'afficher Finéa dans une fenêtre cachée, ni un script étranger de s'exécuter dans la page.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Des pages qui n'obéissent qu'à Finéa (Priority: P1)

**Independent Test**: Parcourir toutes les pages de la version de production sans qu'aucun blocage
n'apparaisse dans la console, puis vérifier qu'un script étranger est refusé.

**Acceptance Scenarios**:

1. **Given** la version de production, **When** on parcourt l'application, **Then** rien n'est bloqué :
   thèmes, graphiques, justificatifs, mode hors connexion.
2. **Given** un script qui n'est pas de Finéa, **Then** le navigateur refuse de l'exécuter.
3. **Given** un autre site, **When** il affiche Finéa dans un cadre, **Then** le navigateur refuse.
4. **Given** un lien d'invitation ouvert, **When** on suit un lien externe, **Then** l'adresse de
   l'invitation n'est pas transmise.

## Requirements *(mandatory)*

- **FR-001**: Les pages NE DOIVENT exécuter que les scripts de Finéa.
- **FR-002**: Aucun autre site NE DOIT pouvoir les afficher dans un cadre.
- **FR-003**: En production, le navigateur DOIT retenir de n'utiliser que HTTPS.
- **FR-004**: Le type d'un fichier DOIT être celui que le serveur annonce, jamais deviné.
- **FR-005**: L'adresse d'une page NE DOIT PAS être transmise aux autres sites.

## Success Criteria *(mandatory)*

- **SC-001**: Aucune page ne perd de fonction ; aucun message de blocage dans la console.
