# Feature Specification: Alertes proactives

**Feature Branch**: `012-proactive-alerts`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Alertes proactives : prévenir l'utilisateur avant un dépassement de budget par catégorie, avant une échéance récurrente importante, ou quand le solde prévisionnel de fin de mois devient négatif."

## Clarifications

### Session 2026-12-25

- Q : La user story 3 attend-elle toujours une fonctionnalité de budgets ? → R : Non, les budgets
  par catégorie existent (019) et la user story 3 est livrée : alerte à 90 %, puis au dépassement.
- Q : Les alertes restent-elles limitées à l'application ? → R : Non, un membre peut aussi les
  recevoir par e-mail s'il le demande (018). SMS et notifications push restent hors périmètre.
- Q : Où les alertes sont-elles calculées ? → R : Par le serveur (`GET /api/foyers/:foyerId/alerts`),
  pour que la cloche, le tableau de bord et les e-mails disent toujours la même chose. Les montants
  sont dans la devise du foyer (021), plus seulement en euros.
- Q : L'alerte de solde négatif (FR-001) compte-t-elle les dépenses courantes estimées ? → R : Oui, comme
  le solde affiché (026). Si le solde n'est négatif qu'à cause d'elles, c'est un avertissement.

### Session 2026-12-30

- Q: Que change la spec 047 ? → A: Une alerte s'ajoute quand le solde doit passer sous le seuil du foyer avant la fin du
  mois. Les alertes existantes ne changent pas, et celle de fin de mois reste seule quand le point bas n'apprend rien de
  plus.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Alerte de solde prévisionnel négatif (Priority: P1)

En tant que membre d'un foyer, je veux être averti dès que le solde prévisionnel de fin de
mois devient négatif, afin de pouvoir ajuster mes dépenses avant la fin du mois plutôt que
de découvrir le problème une fois le mois terminé.

**Why this priority**: Répond directement à la question cœur du produit "Combien me
restera-t-il à la fin du mois ?" (voir constitution, Principe V). S'appuie uniquement sur
la projection déjà calculée par le tableau de bord existant, sans dépendre d'aucune autre
fonctionnalité pas encore construite — c'est l'alerte qui apporte le plus de valeur pour le
moins de prérequis.

**Independent Test**: Peut être testée entièrement en ajoutant, dans un foyer, assez de
dépenses futures (ponctuelles ou récurrentes) pour que le solde prévisionnel de fin de mois
devienne négatif, puis en vérifiant qu'une alerte apparaît ; en réduisant ensuite ces
dépenses, l'alerte doit disparaître.

**Acceptance Scenarios**:

1. **Given** un foyer dont le solde prévisionnel de fin de mois est positif, **When**
   l'utilisateur consulte l'application, **Then** aucune alerte de solde négatif n'est
   affichée.
2. **Given** un foyer dont le solde prévisionnel de fin de mois devient négatif (du fait de
   transactions confirmées ou de règles récurrentes), **When** l'utilisateur consulte
   l'application, **Then** une alerte est affichée indiquant le montant du découvert
   prévisionnel.
3. **Given** une alerte de solde négatif actuellement affichée, **When** les transactions
   sous-jacentes évoluent de sorte que la projection redevient positive, **Then** l'alerte
   disparaît.

---

### User Story 2 - Alerte avant une échéance récurrente à risque (Priority: P2)

En tant que membre d'un foyer, je veux être prévenu à l'avance qu'une échéance récurrente
risque de mettre le foyer à découvert une fois prélevée, afin de m'assurer que les fonds
seront disponibles ou d'ajuster mes dépenses avant son passage.

**Why this priority**: Enrichit le rappel d'échéances déjà existant (rappel des échéances
des 7 prochains jours) en le rendant réellement "proactif" : au lieu de lister toutes les
échéances de façon uniforme, il met en évidence celles qui présentent un risque réel pour
le foyer.

**Independent Test**: Peut être testée en créant une règle récurrente dont le prélèvement,
à sa date d'échéance dans les 7 prochains jours, ferait passer le solde prévisionnel du
foyer en négatif à cette date, puis en vérifiant que cette échéance est signalée
distinctement des échéances habituelles.

**Acceptance Scenarios**:

1. **Given** une échéance récurrente prévue dans les 7 prochains jours, **When** son
   prélèvement ferait passer le solde prévisionnel du foyer en négatif à sa date
   d'échéance, **Then** cette échéance est signalée comme à risque, distinctement des
   échéances habituelles, avec le montant du découvert attendu.
2. **Given** une échéance récurrente prévue dans les 7 prochains jours dont le prélèvement
   ne mettrait pas le foyer à découvert, **When** l'utilisateur consulte l'application,
   **Then** cette échéance continue d'apparaître comme un rappel habituel, sans alerte de
   risque.

---

### User Story 3 - Alerte de dépassement de budget par catégorie (Priority: P3)

En tant que membre d'un foyer ayant défini un budget mensuel pour une catégorie de
dépense, je veux être alerté quand mes dépenses dans cette catégorie approchent ou
dépassent ce budget, afin d'ajuster mon rythme de dépense avant la fin du mois.

**Why this priority**: Priorité la plus basse des trois car elle dépend d'une
fonctionnalité de budgets par catégorie qui n'existe pas encore dans l'application (voir
Assumptions) ; tant que cette fonctionnalité n'est pas livrée, cette user story ne peut
produire aucune alerte faute de budget auquel se comparer.

**Independent Test**: Une fois un budget mensuel défini pour une catégorie, peut être
testée en enregistrant des dépenses dans cette catégorie jusqu'à approcher puis dépasser le
budget, et en vérifiant qu'une alerte apparaît à chacun des deux seuils.

**Acceptance Scenarios**:

1. **Given** une catégorie avec un budget mensuel défini, **When** les dépenses cumulées du
   mois dans cette catégorie atteignent le seuil d'alerte précoce sans dépasser le budget,
   **Then** une alerte de niveau avertissement apparaît pour cette catégorie.
2. **Given** une catégorie avec un budget mensuel défini, **When** les dépenses cumulées du
   mois dépassent ce budget, **Then** une alerte de dépassement apparaît pour cette
   catégorie, indiquant le montant du dépassement.
3. **Given** une catégorie sans budget défini, **When** des dépenses sont enregistrées dans
   cette catégorie, **Then** aucune alerte de budget n'apparaît pour elle.

### Edge Cases

- Que se passe-t-il quand plusieurs conditions d'alerte sont vraies en même temps (solde
  négatif, échéance à risque, catégorie en dépassement) ? Toutes les alertes qualifiées
  doivent être affichées simultanément, sans qu'une alerte en masque une autre.
- Que se passe-t-il pour un foyer sans règle récurrente et sans catégorie budgétée ? Aucune
  alerte n'apparaît ; l'espace de notifications reste dans son état habituel "rien à
  signaler".
- Que se passe-t-il quand un import de données historiques (fonctionnalité d'import CSV)
  ajoute de nombreuses transactions passées ? Ces transactions ne doivent déclencher aucune
  alerte rétroactive pour des mois déjà clos ; seules les conditions portant sur le mois en
  cours et les échéances futures sont évaluées.
- Que se passe-t-il quand un membre non-administrateur du foyer consulte l'application ?
  Il voit les mêmes alertes que les autres membres du foyer ; les alertes ne dépendent pas
  du rôle du membre.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT afficher, dans l'espace de notifications déjà existant de
  l'application, une alerte quand le solde prévisionnel de fin de mois du foyer est
  négatif, en indiquant le montant du découvert.
- **FR-002**: Le système DOIT recalculer et mettre à jour cette alerte de solde dès que les
  transactions, les règles récurrentes ou la date courante changent d'une façon qui modifie
  la projection.
- **FR-003**: Le système DOIT signaler, parmi les échéances récurrentes des 7 prochains
  jours, celles dont le prélèvement ferait passer le solde prévisionnel du foyer en négatif
  à leur date d'échéance, en les distinguant visuellement et textuellement des échéances
  habituelles.
- **FR-004**: Les alertes DOIVENT être visibles par tous les membres du foyer de la même
  façon ; aucune alerte n'est réservée à un rôle ou à un membre particulier.
- **FR-005**: Quand un budget mensuel est défini pour une catégorie de transaction, le
  système DOIT alerter dès que les dépenses cumulées du mois en cours dans cette catégorie
  atteignent 90 % du budget, puis à nouveau, avec un niveau distinct, dès qu'elles
  dépassent 100 % du budget.
- **FR-006**: Le système NE DOIT PAS générer d'alerte de budget pour une catégorie sans
  budget défini.
- **FR-007**: Chaque alerte DOIT indiquer en langage clair le montant concerné (découvert,
  dépassement, ou montant de l'échéance), au format EUR explicite utilisé dans le reste de
  l'application.
- **FR-008**: Aucune alerte NE DOIT être transmise par la seule couleur ; chaque alerte DOIT
  porter un libellé textuel ou une icône en plus de tout code couleur (Constitution,
  Principe IV).
- **FR-009**: Les alertes DOIVENT porter uniquement sur le mois en cours et les échéances à
  venir ; l'import de transactions historiques NE DOIT PAS générer d'alerte rétroactive
  pour un mois déjà clos.
- **FR-010**: Les alertes actives DOIVENT rester consultables depuis n'importe quelle page
  de l'application, sans navigation dédiée.

### Key Entities *(include if feature involves data)*

- **Alerte** : signal calculé à la volée (non stocké), référençant l'une des trois
  conditions ci-dessus (solde prévisionnel négatif, échéance récurrente à risque,
  dépassement de budget de catégorie), avec un montant et un libellé ; n'a pas
  d'historique ni d'état de lecture/suppression propre dans cette itération.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Toute condition d'alerte vraie (solde négatif, échéance à risque, catégorie
  en dépassement) est visible par l'utilisateur dès le chargement de n'importe quelle page
  de l'application, sans action supplémentaire de sa part.
- **SC-002**: Une alerte disparaît dès le chargement de page suivant le moment où sa
  condition sous-jacente cesse d'être vraie.
- **SC-003**: 100 % des alertes affichant un montant utilisent un format EUR signé
  identique à celui utilisé ailleurs dans l'application.
- **SC-004**: Pour chaque alerte affichée, un utilisateur peut identifier, à la seule
  lecture de son texte, la catégorie ou l'échéance concernée, sans avoir à ouvrir une autre
  page.

## Assumptions

- Les alertes sont calculées à la volée à chaque consultation, sur le même principe que le
  rappel d'échéances déjà présent dans l'application ; elles ne sont pas stockées, ne
  conservent pas d'état lu/non-lu, et ne peuvent pas être masquées individuellement dans
  cette itération.
- Les alertes sont visibles par tous les membres du foyer de façon identique ; il n'existe
  pas de préférence d'alerte par membre (pas de mise en sourdine individuelle).
- Les alertes sont diffusées uniquement dans l'espace de notifications déjà présent dans
  l'application ; l'e-mail, le SMS et les notifications push sont hors périmètre de cette
  itération.
- La user story 3 (dépassement de budget par catégorie) suppose l'existence d'une
  fonctionnalité de budgets mensuels par catégorie, spécifiée séparément. Tant qu'elle
  n'est pas livrée, cette user story ne produit aucune alerte faute de budget de référence.
- Le seuil d'alerte précoce de budget est fixé à 90 % du budget mensuel défini ; le seuil de
  dépassement est fixé à 100 %.
- La fenêtre d'anticipation pour les échéances à risque est de 7 jours, en cohérence avec la
  fenêtre déjà utilisée par le rappel d'échéances existant.
- L'import de données historiques (fonctionnalité d'import CSV) ne doit déclencher aucune
  alerte rétroactive pour des mois déjà clos.
