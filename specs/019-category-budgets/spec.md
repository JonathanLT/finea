# Feature Specification: Budgets par catégorie

**Feature Branch**: `019-category-budgets`

**Created**: 2026-12-25

**Status**: Draft

**Input**: Fonctionnalité dont dépend la user story 3 des alertes proactives (012) : fixer un
budget mensuel par catégorie de dépense.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Savoir ce qu'il reste à dépenser (Priority: P1)

En tant que membre d'un foyer, je veux fixer un montant mensuel par catégorie de dépense et voir
ce qu'il en reste, afin d'ajuster mes dépenses avant la fin du mois.

**Why this priority**: Répond à « Où en est mon budget ? », et débloque les alertes de
dépassement (012, user story 3).

**Independent Test**: Fixer 200 € pour « Loisirs », enregistrer 150 € de dépenses, et vérifier
que l'application indique 50 € restants.

**Acceptance Scenarios**:

1. **Given** une catégorie sans budget, **When** un membre lui fixe un montant, **Then** la page
   affiche ce qui est dépensé, ce qui reste, et une jauge.
2. **Given** un budget atteint à 90 % ou dépassé, **When** un membre ouvre l'application, **Then**
   il en est averti (012) avec le montant restant ou dépassé.
3. **Given** un budget existant, **When** un membre le supprime, **Then** la catégorie reste
   suivie, sans limite ni alerte.
4. **Given** un mois passé, **When** un membre l'affiche, **Then** il voit les dépenses de ce mois
   face aux budgets actuels.
5. **Given** une catégorie avec ou sans budget, **When** un membre choisit un montant, **Then** il voit
   ce qu'elle a coûté chacun des trois derniers mois.
6. **Given** une catégorie, **When** un membre suit son nom, **Then** il arrive sur ses dépenses du mois
   affiché.

### Edge Cases

- « Épargne » n'a pas de budget : épargner plus que prévu n'est pas un dépassement, et les
  objectifs (005) la suivent déjà.
- Une dépense saisie d'avance pour ce mois compte ; une récurrence à venir ne compte qu'une fois
  enregistrée, mais son montant figure à côté de ce qui reste, et la catégorie qu'elle fera dépasser
  est signalée.
- Un budget fixé en cours de mois s'applique à tout le mois.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Tout membre du foyer DOIT pouvoir fixer, modifier et supprimer un budget mensuel
  pour Logement, Alimentation, Transport, Loisirs, Santé, Abonnements, Shopping et Autres.
- **FR-002**: Un budget DOIT se renouveler chaque mois sans nouvelle saisie.
- **FR-003**: Pour chaque catégorie, l'application DOIT afficher le montant dépensé et, si un
  budget existe, le montant restant ou dépassé, par un texte et pas seulement par une couleur.
- **FR-004**: L'application DOIT afficher le total des catégories budgétées et, pour le mois en
  cours, ce qu'il permet encore de dépenser par jour, récurrences à venir déduites.
- **FR-005**: Chaque changement de budget DOIT figurer dans le journal d'activité (014).

### Key Entities

- **Budget de catégorie** : un montant mensuel, au plus un par catégorie et par foyer.

## Success Criteria *(mandatory)*

- **SC-001**: Le montant dépensé d'une catégorie est identique à celui des analyses et des
  transactions du même mois.
- **SC-002**: Un membre fixe un budget en moins de 15 secondes.

## Assumptions

- Hors périmètre : historique des budgets, report du reste sur le mois suivant, budget par
  membre, catégories personnalisées.
