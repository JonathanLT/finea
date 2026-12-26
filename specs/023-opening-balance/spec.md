# Feature Specification: Solde de départ

**Feature Branch**: `023-opening-balance`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Travaille en autonomie pour améliorer l'application (ajouter des
fonctionnalités, améliorer l'UX)." Sans solde de départ, le « Solde actuel » d'un foyer qui commence
à zéro ne peut pas correspondre à celui de sa banque.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Partir du solde de sa banque (Priority: P1)

En tant que membre d'un foyer, je veux indiquer ce qu'il y a réellement sur notre compte
aujourd'hui, afin que le solde et la projection de Finéa soient les bons.

**Independent Test**: Dans un foyer vide, indiquer 1 520,35 €, et vérifier que le solde actuel et le
solde prévisionnel affichent ce montant, alors que les revenus du mois restent à zéro.

**Acceptance Scenarios**:

1. **Given** un foyer sans transaction, **When** un membre indique le solde de son compte, **Then**
   le solde actuel l'affiche, sans qu'aucun revenu ni aucune dépense n'apparaisse.
2. **Given** un foyer dont le solde ne correspond plus à celui de la banque, **When** un membre
   indique le solde réel, **Then** le solde actuel l'affiche, et les transactions n'ont pas changé.
3. **Given** un compte à découvert, **When** un membre indique un montant négatif, **Then** il est
   accepté, et l'alerte de solde négatif (012) s'affiche.

### User Story 2 - Être guidé au premier jour (Priority: P2)

En tant que membre d'un nouveau foyer, je veux savoir par où commencer.

**Independent Test**: Créer un foyer et vérifier que le tableau de bord propose d'importer
son relevé, d'indiquer son solde, d'ajouter ses récurrences et d'inviter les autres membres.

**Acceptance Scenarios**:

1. **Given** un foyer sans récurrence qui a moins de quatre transactions, **When** un membre ouvre le
   tableau de bord, **Then** ces étapes s'affichent, et celle du solde est cochée une fois faite.
2. **Given** un membre qui n'est pas administrateur, **When** il voit ces étapes, **Then** celles
   qu'il ne peut pas faire (inviter, importer) n'y sont pas.
3. **Given** un membre qui crée un foyer, **When** la création aboutit, **Then** il arrive sur ce
   tableau de bord.

### Edge Cases

- Deux membres indiquent le même solde en même temps : il n'est corrigé qu'une fois.
- Les transactions datées d'après aujourd'hui ne sont pas encore sur le compte : elles ne comptent
  pas dans le solde à corriger.
- Un historique importé après coup change le solde actuel : il suffit d'indiquer à nouveau le solde
  réel.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Tout membre DOIT pouvoir indiquer le solde réel du compte à ce jour, positif ou
  négatif.
- **FR-002**: Finéa DOIT en déduire un solde de départ, sans créer ni modifier de transaction.
- **FR-003**: Le solde de départ DOIT compter dans tous les soldes, réels et prévisionnels, et dans
  aucun total de revenus ou de dépenses.
- **FR-004**: Le solde calculé et le solde de départ DOIVENT être affichés avant toute correction.
- **FR-005**: La correction DOIT figurer dans le journal d'activité (014).

## Success Criteria *(mandatory)*

- **SC-001**: Après la correction, le solde affiché est exactement celui qui a été indiqué.
- **SC-002**: Les soldes des foyers existants ne changent pas tant que personne ne les corrige.

## Assumptions

- Un seul compte par foyer, comme dans le reste de l'application. L'argent des objectifs d'épargne
  n'est pas compris dans ce solde (005).
- Un membre qui n'est pas administrateur peut corriger le solde, puisqu'il peut déjà le changer en
  ajoutant une transaction.
