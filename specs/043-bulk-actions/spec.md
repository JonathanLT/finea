# Feature Specification: Actions en masse sur les transactions

**Feature Branch**: `043-bulk-actions`

**Created**: 2026-12-29

**Status**: Implemented

**Input**: User description: "Dans les listings "Transactions", "Revenus" et "Dépenses", un moyen de
sélectionner en masse et d'appliquer les actions propres à chaque ligne."

## Clarifications

### Session 2026-12-29

Choix par défaut, faute de précision dans la demande :

- Q: Quelles actions de la ligne valent pour plusieurs transactions ? → A: Marquer comme vérifié, retirer la
  vérification, modifier, dupliquer, supprimer. Pas le justificatif : un fichier appartient à une transaction,
  et le joindre à toutes remplacerait ceux qui existent.
- Q: Que peut-on modifier en masse ? → A: Libellé, catégorie, compte et date. Ni le montant ni le type : les
  rendre identiques partout fausserait le solde.
- Q: « Tout sélectionner » porte-t-il sur les lignes affichées ou sur toute la liste filtrée ? → A: Sur toute la
  liste filtrée, qui s'affiche alors en entier : on voit tout ce que l'on s'apprête à changer.
- Q: Des cases toujours visibles ? → A: Non, seulement après « Sélectionner » : la liste reste sobre et lisible
  sur un téléphone.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Vérifier ou supprimer plusieurs transactions (Priority: P1)

En tant que membre du foyer, je veux cocher plusieurs lignes et les vérifier ou les supprimer d'un coup, afin de
ne pas ouvrir le menu de chacune.

**Independent Test**: Cocher deux transactions sur trois, les marquer comme vérifiées, et constater que la
troisième n'a pas changé.

**Acceptance Scenarios**:

1. **Given** une des trois listes, **When** je choisis « Sélectionner », **Then** chaque ligne a une case à cocher
   et une barre indique combien sont sélectionnées.
2. **Given** une sélection, **When** je la marque comme vérifiée, **Then** seules ses lignes non vérifiées
   changent, et la liste et ses totaux se mettent à jour.
3. **Given** une sélection, **When** je choisis « Supprimer », **Then** une confirmation donne le nombre de
   transactions avant toute suppression.
4. **Given** une liste filtrée plus longue que la partie affichée, **When** je coche « Tout sélectionner »,
   **Then** toutes les transactions du filtre s'affichent et sont sélectionnées, et aucune autre.

### User Story 2 - Modifier plusieurs transactions (Priority: P2)

En tant que membre, je veux donner la même catégorie, le même compte, le même libellé ou la même date à plusieurs
transactions, afin de reclasser un import.

**Independent Test**: Changer la catégorie de deux dépenses et constater que leur date, leur libellé et leur
montant sont intacts.

**Acceptance Scenarios**:

1. **Given** une sélection, **When** je ne remplis qu'un champ, **Then** seul ce champ change.
2. **Given** une sélection qui mêle dépenses, revenus ou virements, **When** j'ouvre « Modifier », **Then** la
   catégorie n'est pas proposée et une phrase dit pourquoi.

### User Story 3 - Dupliquer plusieurs transactions (Priority: P3)

En tant que membre, je veux copier plusieurs transactions à une date, afin de ressaisir vite des dépenses
semblables.

**Independent Test**: Dupliquer deux transactions et trouver deux copies à la date choisie, aujourd'hui par défaut.

**Acceptance Scenarios**:

1. **Given** une sélection, **When** je la duplique, **Then** chaque copie garde type, catégorie, compte, montant
   et libellé, et prend la date choisie.

### Edge Cases

- Une partie échoue (transaction modifiée par un autre membre, connexion perdue) : les autres sont traitées, la
  barre dit combien ont échoué et pourquoi, et celles-là restent sélectionnées pour réessayer.
- Le filtre ou la recherche change : la sélection se vide, rien d'invisible ne peut être modifié.
- Une ligne sélectionnée quitte la liste (supprimée, ou vérifiée sous « À vérifier seulement ») : elle quitte la
  sélection.
- Copie faite hors connexion : gardée sur l'appareil, comme une saisie simple (016).
- Les saisies en attente d'envoi ne sont pas sélectionnables : le foyer ne les a pas encore.

## Requirements *(mandatory)*

- **FR-001**: Les listes Transactions, Revenus et Dépenses DOIVENT permettre de sélectionner une à une plusieurs
  transactions, et toutes celles du filtre en une fois.
- **FR-002**: Le nombre de transactions sélectionnées DOIT rester visible pendant le défilement.
- **FR-003**: Les actions sur la sélection DOIVENT être : marquer comme vérifié, retirer la vérification,
  modifier, dupliquer, supprimer.
- **FR-004**: Une modification en masse NE DOIT changer que les champs remplis.
- **FR-005**: La suppression DOIT être confirmée, avec le nombre de transactions et l'effet sur les objectifs
  d'épargne.
- **FR-006**: Chaque transaction DOIT suivre les mêmes règles que seule : droits du foyer, refus d'une version
  périmée, objectif d'épargne lié, journal d'activité.
- **FR-007**: Un échec partiel DOIT être annoncé avec sa raison et laisser sélectionné ce qui n'est pas traité.
- **FR-008**: Un changement de filtre DOIT vider la sélection.
- **FR-009**: Tout DOIT se faire au clavier, avec des cases nommées pour les lecteurs d'écran.

## Success Criteria *(mandatory)*

- **SC-001**: Vérifier 20 transactions demande moins de 5 gestes après l'affichage de la liste.
- **SC-002**: Aucune transaction hors de la sélection n'est jamais modifiée.
- **SC-003**: Après une action, la liste et ses totaux sont justes sans recharger la page.

## Assumptions

- Tout membre peut déjà agir sur chaque transaction du foyer : la sélection n'ajoute aucun droit.
- Non demandés : l'annulation d'une action en masse, la sélection par plage ou par mois.
