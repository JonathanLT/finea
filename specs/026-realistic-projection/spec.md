# Feature Specification: Projection réaliste

**Feature Branch**: `026-realistic-projection`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Projection réaliste : le solde prévu en fin de mois (tableau de bord,
page Projections, alerte de découvert, e-mails) doit tenir compte des dépenses courantes pas encore
saisies (courses, essence, loisirs), et plus seulement des transactions enregistrées et des
récurrences actives."

## Clarifications

### Session 2026-12-25

- Q : Quand une catégorie a un budget, sur quoi baser l'estimation ? → R : Sur le budget, quel que soit
  ce que la catégorie a coûté les mois précédents. C'est un montant que le foyer a choisi, et qu'il
  peut corriger.

### Session 2026-12-30

- Q: Que change la spec 047 ? → A: L'estimation des dépenses courantes est répartie en parts égales sur les jours
  restants, pour donner un solde par jour. Son total et le solde de fin de mois ne changent pas. Le message rassurant est
  aussi masqué quand le point bas est sous le seuil du foyer.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Un solde prévu qui compte la vie courante (Priority: P1)

En tant que membre d'un foyer, je veux que le solde prévu en fin de mois tienne compte des courses,
de l'essence et des sorties qui restent à venir, afin de savoir ce qu'il me restera vraiment.

**Why this priority**: Répond à « Combien me restera-t-il à la fin du mois ? ». Aujourd'hui, le 10 du
mois, le solde prévu suppose que le foyer ne dépensera plus rien en dehors de ses récurrences : il est
trop optimiste, et d'autant plus que le mois commence.

**Independent Test**: Dans un foyer qui a trois mois complets d'historique, ouvrir le tableau de bord
en cours de mois et vérifier que le solde prévu est celui de l'ancien calcul, moins la somme des restes
estimés calculés à la main.

**Acceptance Scenarios**:

1. **Given** le 10 décembre, une catégorie Alimentation sans budget qui a coûté 600 €, 560 € et 640 €
   les trois derniers mois, 250 € déjà enregistrés en décembre et 40 € de récurrences à venir,
   **When** un membre ouvre le tableau de bord, **Then** 310 € de dépenses courantes sont déduits du
   solde prévu pour cette catégorie.
2. **Given** la même catégorie le 31 décembre, avec 450 € enregistrés et rien à venir, **When** un
   membre ouvre le tableau de bord, **Then** 19,35 € seulement sont déduits : une journée de dépenses
   habituelles, et non les 150 € qui manquent pour atteindre 600 €.
3. **Given** une catégorie qui a un budget de 500 €, **When** le solde prévu est calculé, **Then** le
   budget sert de référence, quel que soit ce qu'elle a coûté les mois précédents.
4. **Given** une catégorie qui a déjà dépassé sa référence, **When** le solde prévu est calculé,
   **Then** rien de plus n'est déduit pour elle, et son dépassement ne réduit pas l'estimation des
   autres.
5. **Given** un mois à venir, **When** un membre l'affiche, **Then** son solde prévu déduit les
   dépenses courantes de chaque mois d'ici là.
6. **Given** un mois terminé, **When** un membre l'affiche, **Then** son solde réel est le même
   qu'avant cette fonctionnalité.

---

### User Story 2 - Comprendre l'estimation (Priority: P2)

En tant que membre d'un foyer, je veux voir ce que Finéa a estimé et d'où vient chaque montant, afin
de faire confiance au solde prévu ou de le corriger.

**Why this priority**: Un chiffre qui baisse sans explication ferait douter de tout le reste. La
constitution (principe II) impose en plus de distinguer le prévu du réel.

**Independent Test**: Ouvrir la page Projections et vérifier que solde actuel, mouvements déjà prévus
et dépenses courantes estimées s'additionnent, au centime près, pour donner le solde prévu.

**Acceptance Scenarios**:

1. **Given** un solde prévu qui contient une estimation, **When** un membre ouvre la page Projections,
   **Then** il voit le solde actuel, ce qui est déjà prévu, les dépenses courantes estimées, le solde
   prévu, et ce qu'il serait sans ces dépenses.
2. **Given** ce détail, **When** le membre regarde une catégorie, **Then** il voit le montant estimé
   sur la période, la référence mensuelle, et si elle vient du budget ou des derniers mois.
3. **Given** une estimation qui ne convient pas au membre, **When** il fixe un budget (019) pour cette
   catégorie, **Then** le solde prévu suit ce budget dès l'affichage suivant.
4. **Given** un foyer sans budget ni mois complet d'historique, **When** un membre ouvre la page
   Projections, **Then** elle indique que seuls les mouvements déjà prévus sont comptés, et propose de
   définir un budget.

---

### User Story 3 - Être prévenu à temps, sans fausse alarme (Priority: P3)

En tant que membre d'un foyer, je veux être averti quand nos dépenses habituelles risquent de nous
mettre à découvert, en sachant qu'il s'agit d'une estimation.

**Why this priority**: L'alerte existe déjà (012) et suit le solde prévu : elle arrivera plus tôt. Il
faut seulement qu'elle dise à quel point elle est sûre.

**Independent Test**: Amener un foyer à un solde prévu négatif du seul fait de l'estimation, vérifier
le niveau et le texte de l'alerte, puis ajouter une dépense qui rend le découvert certain et vérifier
que le niveau change.

**Acceptance Scenarios**:

1. **Given** un solde prévu négatif seulement à cause des dépenses courantes estimées, **When** un
   membre ouvre l'application, **Then** une alerte de niveau avertissement indique le montant et
   précise qu'il dépend des dépenses habituelles du foyer.
2. **Given** un solde prévu négatif même sans ces dépenses, **When** un membre ouvre l'application,
   **Then** l'alerte garde le niveau le plus élevé, comme aujourd'hui.
3. **Given** un membre qui reçoit les alertes par e-mail (018), **When** la première situation devient
   la seconde au cours du mois, **Then** il reçoit un e-mail pour chacune, et jamais deux fois le même.

### Edge Cases

- **Foyer récent** : un mois incomplet ferait croire à de petites dépenses. Le mois de la première
  transaction ne compte que si elle date du 1er. Avec un ou deux mois complets, l'estimation s'appuie
  sur eux ; sans aucun, une catégorie sans budget n'est pas estimée.
- **Dépense exceptionnelle** : une réparation de 450 € un seul mois ne doit pas gonfler les mois
  suivants, d'où la valeur du milieu plutôt que la moyenne.
- **Dépense saisie à la main devenue une récurrence** (003) : elle ne compte qu'une fois, car les
  récurrences du mois sont déduites de la référence de leur catégorie.
- **Récurrence arrêtée ou supprimée** : ses anciens montants restent dans l'habitude de la catégorie
  un ou deux mois. L'estimation est alors un peu trop prudente, puis se corrige seule.
- **Grosse échéance annuelle** (assurance) : elle peut absorber toute la référence de sa catégorie ce
  mois-là. Le reste de la catégorie n'est alors pas estimé, comme pour un budget (019).
- **Solde ajusté sur celui de la banque** (023) sans saisir les dépenses passées : seuls les jours
  restants sont estimés, pour ne pas déduire une seconde fois ce que le solde contient déjà.
- **Dépense saisie d'avance** : elle est déjà dans le solde prévu, et réduit d'autant le reste estimé
  de sa catégorie.
- **Import d'un historique** (011, 024) : les mois importés servent aussitôt de référence.

## Requirements *(mandatory)*

### Functional Requirements

**Calcul**

- **FR-001**: Le solde prévu du mois en cours et de tout mois à venir DOIT être égal au solde prévu
  actuel (004, FR-003) moins le reste estimé de chaque catégorie, pour chaque mois compris entre le
  mois en cours et le mois affiché, tous deux inclus.
- **FR-002**: L'estimation DOIT porter sur les huit catégories qui peuvent avoir un budget (019,
  FR-001). Elle NE DOIT porter ni sur « Épargne » ni sur les revenus.
- **FR-003**: La référence mensuelle d'une catégorie DOIT être son budget s'il existe, sinon la valeur
  du milieu (médiane) de ses dépenses des trois derniers mois terminés, récurrences comprises. Un mois
  sans dépense dans la catégorie compte pour zéro.
- **FR-004**: Un mois NE DOIT servir de référence que s'il commence le jour de la première transaction
  du foyer ou après. S'il n'y en a que deux, la référence est leur moyenne ; un seul, son montant ;
  aucun, la catégorie sans budget n'est pas estimée.
- **FR-005**: Le reste estimé d'une catégorie pour un mois DOIT être le plus petit de ces deux
  montants, et jamais moins de zéro :
  - la référence, moins les dépenses enregistrées dans ce mois, moins les récurrences encore à venir
    dans ce mois ;
  - la référence multipliée par la part du mois qui reste, aujourd'hui compris. Cette part est entière
    pour un mois à venir.
- **FR-006**: Tout montant estimé DOIT être arrondi au centime le plus proche, catégorie par catégorie,
  avant d'être additionné.
- **FR-007**: Le solde actuel, le solde réel des mois terminés, les totaux de revenus et de dépenses,
  les budgets et les analyses NE DOIVENT PAS changer. Aucune estimation NE DOIT être enregistrée
  comme transaction.

**Affichage**

- **FR-008**: Tous les endroits qui donnent un solde prévu, ou disent ce qu'il restera à la fin du
  mois, DOIVENT utiliser ce même calcul : cartes, courbes, conseil du mois, page Projections, alertes
  et e-mails.
- **FR-009**: La page Projections DOIT montrer, jusqu'à la fin de la période affichée : le solde
  actuel, le total net de ce qui est déjà prévu, les dépenses courantes estimées, le solde prévu, et
  le solde prévu sans ces dépenses.
- **FR-010**: Pour chaque catégorie estimée, elle DOIT montrer le montant estimé sur la période, la
  référence mensuelle et son origine (budget ou derniers mois).
- **FR-011**: Une estimation DOIT être désignée comme telle par un texte, et pas seulement par une
  couleur, et NE DOIT PAS figurer parmi les prochaines échéances.
- **FR-012**: Quand aucune catégorie ne peut être estimée, la page Projections DOIT indiquer que seuls
  les mouvements déjà prévus sont comptés, et mener aux budgets.

**Alertes**

- **FR-013**: L'alerte de solde négatif (012, FR-001) DOIT indiquer le même montant que le solde prévu
  affiché. Elle DOIT être un avertissement si le solde n'est négatif qu'à cause de l'estimation, et
  garder son niveau actuel sinon.
- **FR-014**: L'avertissement DOIT préciser qu'il dépend des dépenses habituelles du foyer, sur un ton
  qui ne culpabilise pas (docs/DESIGN.md §14).
- **FR-015**: Chacun des deux niveaux DOIT donner lieu à un e-mail au plus par mois et par membre
  abonné (018).
- **FR-016**: Aucun message rassurant sur la fin du mois NE DOIT s'afficher en même temps qu'une
  alerte de solde négatif, quel que soit son niveau.

### Key Entities

- **Référence mensuelle** (calculée, non enregistrée) : ce qu'une catégorie coûte au foyer dans un mois
  ordinaire, avec son origine, budget ou derniers mois.
- **Reste estimé** (calculé, non enregistré) : ce qu'une catégorie devrait encore coûter dans un mois
  donné, en plus de ce qui est enregistré ou prévu.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Sur l'année du foyer de démonstration, l'écart moyen entre le solde prévu et le solde
  réel de fin de mois est au moins divisé par deux par rapport au calcul actuel, le 5, le 10, le 15 et
  le 20 du mois.
- **SC-002**: Dans 100 % des cas, le détail de la page Projections s'additionne au centime près pour
  donner le solde prévu, et ce solde est identique sur le tableau de bord, dans les alertes et dans
  les e-mails au même moment.
- **SC-003**: Pour un foyer sans budget ni mois complet d'historique, tous les soldes sont identiques à
  ceux d'avant.
- **SC-004**: Un membre trouve d'où vient l'estimation d'une catégorie en une seule action depuis le
  tableau de bord.

## Assumptions

- **Le budget passe avant l'habitude**, car c'est un montant que le foyer a choisi, et le seul moyen de
  corriger une estimation. Un foyer qui dépasse régulièrement ses budgets garde donc un solde prévu
  un peu optimiste.
- **Essai préalable** sur l'année du foyer de démonstration (huit mois, d'avril à novembre 2026, sans
  budget). Écart moyen avec le solde réel :

  | Jour du mois | Calcul actuel | Avec cette règle |
  |---|---|---|
  | 5 | 969 € | 368 € |
  | 10 | 599 € | 193 € |
  | 15 | 462 € | 155 € |
  | 20 | 227 € | 85 € |
  | 28 | 0 € | 58 € |

  Les tout derniers jours, l'estimation peut donc être un peu trop prudente. Ces données sont fictives
  et saisies au jour le jour : l'essai compare des règles, il ne garantit pas la précision pour un
  vrai foyer.
- L'alerte sur une échéance précise des sept prochains jours (012, FR-003) ne change pas : elle
  continue de ne compter que l'enregistré et les récurrences, sinon elle attribuerait à un prélèvement
  un découvert dû à d'autres dépenses.
- Pas de réglage pour désactiver l'estimation : la page Projections donne aussi le solde sans elle.
- Le bilan mensuel par e-mail (018) porte sur un mois terminé : il ne change pas.
- À la livraison, cette spec modifie 004 (FR-003) et 012 (FR-001), qui recevront une clarification.
- Hors périmètre : estimation des revenus irréguliers, saisonnalité (Noël, vacances), estimation par
  membre, choix du nombre de mois de référence, saisie manuelle d'une estimation autre qu'un budget.
