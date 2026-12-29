# Feature Specification: Commit déployé dans le menu

**Feature Branch**: `042-deployed-commit`

**Created**: 2026-12-29

**Status**: Implemented

**Input**: User description: "Afficher le SHA du commit déployé dans le menu à gauche, dans l'encadré rouge
exactement, en blanc forcé indépendamment du thème. Cela permettra de le masquer légèrement." L'encadré de la
capture est en bas à gauche du menu, sur la vague claire : à 8 px des bords, 111 px de large et 23 px de haut.

## Clarifications

### Session 2026-12-29

- Q: SHA complet ou abrégé ? → A: Abrégé à 7 caractères, la forme de Git et de GitHub : les 40 caractères ne
  tiennent pas dans l'encadré. (Choix par défaut.)
- Q: Le blanc sur la vague claire est presque illisible. → A: C'est voulu par l'utilisateur.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Savoir quelle version est en ligne (Priority: P1)

En tant que responsable de l'installation, je veux lire dans le menu le commit déployé, afin de vérifier qu'une
mise à jour est bien en ligne, sans que cela attire l'œil des autres membres.

**Independent Test**: Déployer un commit connu et comparer le texte du menu à son SHA.

**Acceptance Scenarios**:

1. **Given** une version construite depuis un commit, **When** j'ouvre le menu, **Then** les 7 premiers
   caractères de son SHA sont en bas à gauche, sur la vague claire, dans l'encadré.
2. **Given** n'importe quel thème, **Then** le texte est blanc.
3. **Given** un petit écran, **When** j'ouvre le menu, **Then** le SHA est au même endroit.

### Edge Cases

- Commit inconnu à la construction (code envoyé sans son historique Git) : rien ne s'affiche, et la
  construction réussit.

## Requirements *(mandatory)*

- **FR-001**: Le menu DOIT afficher les 7 premiers caractères du SHA du commit dont la version est issue.
- **FR-002**: Le texte DOIT tenir dans l'encadré de la capture, sur ordinateur comme sur petit écran.
- **FR-003**: Le texte DOIT être blanc dans tous les thèmes.
- **FR-004**: Le SHA DOIT suivre chaque déploiement sans réglage ni saisie.
- **FR-005**: Sans commit connu, le menu NE DOIT rien afficher et la construction NE DOIT PAS échouer.

## Success Criteria *(mandatory)*

- **SC-001**: Après chaque déploiement, le texte du menu correspond au commit déployé.
- **SC-002**: La position et la couleur du texte sont les mêmes dans les quatre thèmes.

## Assumptions

- Tous les membres connectés le voient ; le dépôt est public, le SHA ne révèle donc rien.
- Ni lien vers GitHub, ni date, ni numéro de version : non demandés.
