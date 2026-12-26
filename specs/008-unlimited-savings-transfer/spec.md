# Feature Specification: Épargne illimitée et virements automatiques dépense → épargne

**Feature Branch**: `[008-unlimited-savings-transfer]`

**Created**: 2026-12-23

**Status**: Draft

**Input**: User description: "L'épargne doit pouvoir être illimité et connecté avec les dépenses afin d'ajouter automatiquement les virements de dépense à épargne"

## Clarifications

### Session 2026-12-23

- Q: Une dépense "Épargne" générée automatiquement par une règle récurrente doit-elle aussi
  créer une contribution automatique, comme une dépense saisie à la main ? → A: Oui — toute
  dépense "Épargne" déclenche la contribution automatique, qu'elle soit saisie à la main ou
  générée par une règle récurrente.
- Q: Que doit faire le système quand un membre essaie de supprimer l'objectif marqué
  comme destinataire par défaut des virements automatiques ? → A: Bloquer la suppression
  tant que cet objectif reste le destinataire par défaut ; le membre doit d'abord désigner
  un autre objectif par défaut avant de pouvoir le supprimer.
- Q: Qui dans le foyer peut désigner ou changer l'objectif destinataire par défaut des
  virements automatiques ? → A: N'importe quel membre du foyer, comme pour les autres
  actions sur les objectifs d'épargne — pas seulement les administrateurs.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un virement vers l'épargne se reflète automatiquement (Priority: P1)

Un membre du foyer enregistre une dépense classée "Épargne" (par exemple un virement
mensuel vers son épargne). Il veut que cette somme compte directement dans son objectif
d'épargne, sans devoir la ressaisir une seconde fois dans la page des objectifs.

**Why this priority**: C'est le cœur de la demande ("connecté avec les dépenses afin
d'ajouter automatiquement les virements"). Sans cette liaison, la fonctionnalité n'existe
pas : l'utilisateur continuerait à saisir deux fois la même somme.

**Independent Test**: Peut être testé en enregistrant une dépense de catégorie "Épargne"
et en vérifiant que le montant épargné de l'objectif augmente du même montant, sans action
supplémentaire.

**Acceptance Scenarios**:

1. **Given** un foyer avec un objectif d'épargne actif, **When** un membre enregistre une
   dépense de catégorie "Épargne" de 100 €, **Then** le montant épargné de l'objectif
   augmente de 100 € et cette entrée apparaît dans l'historique de l'objectif comme liée à
   cette dépense.
2. **Given** une dépense "Épargne" déjà enregistrée et liée à un objectif, **When** le
   membre supprime cette dépense, **Then** la contribution correspondante disparaît de
   l'objectif et le montant épargné redescend du même montant.

---

### User Story 2 - Épargner sans plafond (Priority: P1)

Un membre du foyer veut pouvoir fixer un objectif d'épargne élevé et continuer à y
contribuer indéfiniment, sans qu'un plafond artificiel du produit ne l'en empêche.

**Why this priority**: C'est l'autre moitié explicite de la demande ("l'épargne doit
pouvoir être illimitée") et conditionne la confiance dans l'outil pour des projets de
long terme (achat immobilier, retraite...).

**Independent Test**: Peut être testé en créant un objectif avec un montant cible très
élevé, puis en enchaînant plusieurs contributions dépassant ce montant cible, sans
rencontrer de blocage ni de message d'erreur lié à un plafond.

**Acceptance Scenarios**:

1. **Given** la création d'un objectif d'épargne, **When** le membre saisit un montant
   cible très élevé, **Then** l'objectif est créé sans erreur de plafond.
2. **Given** un objectif déjà atteint (montant épargné ≥ montant cible), **When** le
   membre enregistre une nouvelle contribution, **Then** elle est acceptée et le montant
   épargné continue d'augmenter au-delà du montant cible.

---

### User Story 3 - Suivre l'origine de chaque contribution (Priority: P2)

Un membre du foyer consulte l'historique d'un objectif d'épargne et veut distinguer les
contributions arrivées automatiquement depuis une dépense "Épargne" des contributions
qu'il a saisies directement sur l'objectif.

**Why this priority**: Nécessaire pour la confiance et la vérification, mais le foyer peut
déjà bénéficier de la liaison automatique (User Story 1) sans cet affichage détaillé.

**Independent Test**: Peut être testé en créant une contribution automatique puis une
contribution manuelle sur le même objectif, et en vérifiant que l'historique les affiche
de façon distincte.

**Acceptance Scenarios**:

1. **Given** un objectif avec une contribution automatique et une contribution manuelle,
   **When** le membre ouvre l'historique de l'objectif, **Then** il peut distinguer les
   deux origines sans ambiguïté.

---

### Edge Cases

- Que se passe-t-il quand un membre enregistre une dépense "Épargne" alors qu'aucun
  objectif d'épargne n'existe dans le foyer ?
- Que se passe-t-il quand un membre modifie une dépense "Épargne" déjà liée à un objectif
  pour changer son montant, sa date, ou sa catégorie (elle n'est plus "Épargne") ?
- Un membre ne peut pas supprimer l'objectif marqué comme destinataire par défaut tant
  qu'il porte cette désignation (voir FR-013) ; il doit d'abord désigner un autre objectif
  par défaut.
- Que se passe-t-il quand un retrait (withdrawal) manuel ramène le montant épargné
  au-dessous de zéro par rapport aux seules contributions automatiques ?

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système NE DOIT PAS imposer de plafond au montant cible d'un objectif
  d'épargne, ni au montant total qu'un foyer peut y accumuler.
- **FR-002**: Le système DOIT permettre à un membre de continuer à contribuer à un
  objectif d'épargne après que celui-ci a atteint son montant cible, sans blocage ni
  avertissement de plafond.
- **FR-003**: Quand une dépense de catégorie "Épargne" est enregistrée pour un foyer — que
  ce soit saisie à la main par un membre ou générée automatiquement par une règle
  récurrente — le système DOIT créer automatiquement une contribution de même montant sur
  l'objectif d'épargne désigné du foyer, sans ressaisie manuelle.
- **FR-004**: Le système DOIT permettre à tout membre du foyer (sans restriction de rôle,
  comme pour les autres actions sur les objectifs d'épargne) de désigner un objectif
  d'épargne — et un seul à la fois — comme destinataire par défaut des virements
  automatiques, et de changer ce choix à tout moment.
- **FR-005**: Quand un foyer possède un objectif marqué comme destinataire par défaut, le
  système DOIT diriger vers cet objectif la contribution automatique de toute dépense
  "Épargne" nouvellement enregistrée.
- **FR-006**: Quand un foyer n'a pas (encore) d'objectif marqué comme destinataire par
  défaut — faute d'objectif créé ou de désignation — au moment où une dépense "Épargne"
  est enregistrée, le système DOIT accepter la dépense normalement et inviter le membre à
  créer ou désigner un objectif d'épargne, afin que ce virement soit rattaché dès qu'un
  destinataire par défaut existera.
- **FR-007**: Quand un membre désigne (ou crée puis désigne) un objectif comme
  destinataire par défaut, le système DOIT rattacher à cet objectif, sous forme de
  contributions, toutes les dépenses "Épargne" déjà enregistrées par le foyer qui
  n'étaient pas encore liées à un objectif, afin que le montant épargné reflète
  l'historique complet des virements vers l'épargne.
- **FR-008**: Quand un membre modifie le montant ou la date d'une dépense "Épargne" déjà
  liée à une contribution automatique, le système DOIT répercuter ce changement sur la
  contribution liée pour que le montant épargné de l'objectif reste exact.
- **FR-009**: Quand un membre change la catégorie d'une dépense d'"Épargne" vers une autre
  catégorie (ou inversement), le système DOIT respectivement retirer ou créer la
  contribution automatique correspondante, pour que le montant épargné reflète toujours
  les dépenses "Épargne" réellement en cours.
- **FR-010**: Quand un membre supprime une dépense "Épargne" liée à une contribution
  automatique, le système DOIT retirer cette contribution de l'objectif d'épargne
  correspondant.
- **FR-011**: Le système DOIT permettre à un membre de distinguer, dans l'historique d'un
  objectif d'épargne, les contributions créées automatiquement depuis une dépense de
  celles saisies directement sur l'objectif.
- **FR-012**: Le système DOIT continuer à permettre la saisie manuelle d'une contribution
  ou d'un retrait directement sur un objectif d'épargne, indépendamment des virements
  automatiques issus des dépenses.
- **FR-013**: Le système DOIT refuser la suppression d'un objectif d'épargne tant qu'il
  est marqué comme destinataire par défaut des virements automatiques ; le membre DOIT
  d'abord désigner un autre objectif comme destinataire par défaut (ou retirer cette
  désignation) avant de pouvoir le supprimer.

### Key Entities *(include if feature involves data)*

- **Objectif d'épargne (Savings Goal)**: le projet d'épargne d'un foyer — nom, montant
  cible (désormais sans plafond produit), montant déjà épargné, échéance optionnelle.
  Peut maintenant être désigné comme destinataire par défaut des virements automatiques.
- **Contribution (Goal Entry)**: un mouvement enregistré sur un objectif (ajout ou
  retrait). Porte désormais une origine : saisie manuelle sur l'objectif, ou générée
  automatiquement depuis une dépense "Épargne".
- **Dépense "Épargne" (Expense Transaction, category Épargne)**: une dépense du foyer
  représentant un virement vers l'épargne. Devient la source d'une contribution
  automatique liée tant qu'elle reste dans cette catégorie.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un membre du foyer peut enregistrer un virement vers l'épargne en une seule
  saisie (la dépense) et le voir reflété dans son objectif d'épargne sans action
  supplémentaire, dans 100 % des cas.
- **SC-002**: Un foyer peut faire croître le montant épargné d'un objectif sans jamais
  rencontrer de plafond imposé par le produit, quel que soit le montant cible ou déjà
  accumulé.
- **SC-003**: Après l'enregistrement, la modification ou la suppression d'une dépense
  "Épargne", le montant épargné de l'objectif lié reste exact à 100 %, sans écart entre le
  total des dépenses "Épargne" et les contributions automatiques enregistrées.
- **SC-004**: Un membre consultant l'historique d'un objectif identifie l'origine de
  chaque contribution (automatique ou manuelle) sans avoir à ouvrir la liste des dépenses.

## Assumptions

- "Illimité" porte sur le montant cible et le montant cumulé épargnable d'un objectif, pas
  sur le nombre d'objectifs qu'un foyer peut créer (déjà sans restriction aujourd'hui).
- Seules les dépenses (pas les revenus) de catégorie "Épargne" sont considérées comme des
  virements vers l'épargne ; les revenus restent hors périmètre de cette liaison
  automatique.
- La saisie manuelle de contributions ou de retraits directement sur un objectif reste
  possible et n'est pas remplacée par la liaison automatique.
- Le dépassement du montant cible d'un objectif (épargne au-delà de l'objectif) continue
  d'être autorisé sans blocage, comme c'est déjà le cas aujourd'hui.
- Un seul objectif à la fois peut être marqué comme destinataire par défaut des virements
  automatiques ; ce choix est explicite (pas déduit implicitement d'un critère comme la
  date de création) et peut être changé à tout moment par un membre du foyer.
- Le rattachement rétroactif des dépenses "Épargne" déjà enregistrées (FR-007) se produit
  une fois, au moment où un objectif devient destinataire par défaut ; les dépenses déjà
  liées à une contribution ne sont pas dupliquées si ce rattachement se répète.
