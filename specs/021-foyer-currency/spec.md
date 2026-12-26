# Feature Specification: Devise du foyer

**Feature Branch**: `021-foyer-currency`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Ajouter des devises."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tenir son budget dans sa devise (Priority: P1)

En tant qu'administrateur d'un foyer, je veux choisir la devise du foyer, afin de tenir un budget
en francs suisses, en dollars ou en francs CFA.

**Independent Test**: Créer un foyer en francs suisses, y enregistrer une dépense, et vérifier que
tous les montants (pages, e-mails, exports) sont en francs suisses.

**Acceptance Scenarios**:

1. **Given** la création d'un foyer, **When** l'administrateur choisit une devise, **Then** tous
   les montants du foyer l'utilisent. Sans choix, c'est l'euro.
2. **Given** un foyer qui a déjà des transactions, **When** l'administrateur change la devise,
   **Then** l'application prévient que les montants ne seront pas convertis, et attend sa
   confirmation.
3. **Given** une devise sans centimes (yen, franc CFA), **When** un membre saisit un montant,
   **Then** seuls les montants entiers sont proposés.
4. **Given** un membre qui n'est pas administrateur, **When** il ouvre les paramètres, **Then** il
   voit la devise sans pouvoir la changer.

### Edge Cases

- Une personne membre de deux foyers voit chacun dans sa devise.
- Une devise divisée en millièmes (dinar tunisien ou koweïtien) est refusée, plutôt qu'arrondie.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Chaque foyer DOIT avoir une seule devise, l'euro par défaut.
- **FR-002**: Seul un administrateur DOIT pouvoir la changer, après confirmation.
- **FR-003**: Changer de devise NE DOIT modifier aucun montant enregistré.
- **FR-004**: Tout montant affiché, envoyé ou exporté DOIT porter la devise du foyer, écrite selon
  la langue du membre (020).
- **FR-005**: Le changement DOIT figurer dans le journal d'activité (014).

## Success Criteria *(mandatory)*

- **SC-001**: Aucun montant affiché dans une autre devise que celle du foyer.
- **SC-002**: Les foyers existants restent en euros, sans aucune action.

## Assumptions

- Hors périmètre : conversion et taux de change, plusieurs devises dans un même foyer.
- Là où les specs 002, 003, 011, 012 et 013 parlent d'euros, il faut lire « la devise du foyer ».
- 25 devises sont proposées ; le serveur accepte toute devise ISO 4217 divisée en cent parties au
  plus.
