# Feature Specification: Thèmes d'affichage

**Feature Branch**: `022-display-themes`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Ajouter des thèmes."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choisir un affichage confortable (Priority: P1)

En tant que membre, je veux choisir un thème, afin de lire mon budget confortablement le soir, en
plein soleil ou avec une vue fatiguée.

**Independent Test**: Choisir « Sombre » dans les paramètres, recharger, et parcourir toutes les
pages.

**Acceptance Scenarios**:

1. **Given** les paramètres, **When** un membre choisit Clair, Sombre, Forêt ou Contraste élevé,
   **Then** toute l'application change aussitôt, graphiques compris.
2. **Given** « Comme l'appareil », **When** l'appareil passe en mode sombre, **Then** Finéa aussi.
3. **Given** un thème choisi, **When** le membre rouvre l'application, **Then** elle s'affiche
   directement dans ce thème, sans éclair d'un autre.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: L'application DOIT proposer les thèmes Clair, Sombre, Forêt et Contraste élevé, et
  « Comme l'appareil ». Clair reste le thème par défaut.
- **FR-002**: Chaque thème DOIT respecter les contrastes WCAG 2.2 AA (Constitution, Principe IV).
- **FR-003**: Dans chaque thème, les couleurs d'un graphique DOIVENT rester distinctes pour une
  personne daltonienne.
- **FR-004**: Le choix DOIT être montré par un aperçu avant d'être appliqué.
- **FR-005**: Une page imprimée DOIT rester lisible sur papier blanc quel que soit le thème, sans la
  navigation ni les boutons.

## Success Criteria *(mandatory)*

- **SC-001**: 100 % des couples texte/fond utilisés atteignent 4,5:1 dans chaque thème.
- **SC-002**: Aucune différence de contenu ou de fonctionnement entre les thèmes.

## Assumptions

- Le thème est propre à l'appareil, pas au membre : on peut vouloir le mode sombre sur le
  téléphone et le mode clair sur l'ordinateur.
- Les e-mails gardent les couleurs du thème clair.
- Hors périmètre : couleurs personnalisées.
