# Feature Specification: Point bas du mois

**Feature Branch**: `047-daily-low-point`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Point bas du mois : projection jour par jour." Finéa annonce le solde de fin de mois, mais
pas le chemin pour y arriver : un foyer à découvert le 27 et payé le 28 voit une fin de mois rassurante, et aucune
alerte sur le mois.

## Clarifications

### Session 2026-12-30

Choix par défaut, faute de précision dans la demande :

- Q: Jusqu'où cherche-t-on le point bas ? → A: Jusqu'à la fin du mois en cours, et toujours sur les 7 prochains jours au
  moins, comme les échéances à risque (012). Le 30, un loyer du 3 est ainsi pris en compte.
- Q: Comment placer les dépenses courantes estimées, qui n'ont pas de date ? → A: En parts égales sur les jours qui
  restent, aujourd'hui compris. Le total du mois est celui déjà affiché (026).
- Q: À partir de quand alerter ? → A: Sous un seuil propre au foyer, 0 par défaut, que tout membre peut relever pour garder
  une marge. Un seuil négatif (découvert autorisé) n'est pas proposé : l'alerte de fin de mois part déjà sous zéro.
- Q: Que faire si le point bas est la fin du mois elle-même ? → A: Une seule alerte, celle qui existe déjà : dire deux fois
  la même chose inquiète sans rien apprendre.
- Q: Le graphique du tableau de bord change-t-il ? → A: Non, ni son point du jour (044). Le détail par jour va sur la page
  Projections.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Connaître le moment le plus serré (Priority: P1)

En tant que membre du foyer, je veux voir le solde le plus bas attendu et sa date, afin de décaler une dépense ou de
prévoir un virement à temps.

**Why this priority**: Complète « Combien me restera-t-il à la fin du mois ? » par la question qui évite des frais
bancaires.

**Independent Test**: Avec l'exemple du scénario 1, ouvrir le tableau de bord et lire −260 € au 27 décembre.

**Acceptance Scenarios**:

1. **Given** le 10 décembre, un solde de 900 €, un loyer de 800 € prévu le 12, un salaire de 2 100 € prévu le 28 et 440 €
   de dépenses courantes estimées d'ici le 31 (20 € par jour), **When** un membre ouvre le tableau de bord, **Then** il lit
   un point bas estimé de −260 € le 27 décembre, à côté d'un solde de fin de mois de 1 760 €.
2. **Given** le même foyer sans dépenses courantes estimées, **Then** le point bas est de 100 € le 12 décembre.
3. **Given** un foyer dont le solde ne fait que monter, **Then** le point bas est le solde actuel, présenté comme celui
   d'aujourd'hui.
4. **Given** un mois passé ou à venir affiché, **Then** aucun point bas n'est montré.

### User Story 2 - Être prévenu avant le creux (Priority: P1)

En tant que membre, je veux être alerté quand le solde doit passer sous notre seuil, même si le mois finit bien, afin
d'agir avant.

**Why this priority**: Un indicateur ne sert qu'à qui ouvre l'application ; l'alerte arrive aussi par e-mail et sur
l'appareil.

**Independent Test**: Avec l'exemple précédent, trouver dans la cloche un avertissement qui donne −260 € et le
27 décembre, et le recevoir une seule fois par e-mail.

**Acceptance Scenarios**:

1. **Given** l'exemple du scénario 1, **Then** l'alerte est un avertissement et précise qu'elle dépend des dépenses
   habituelles : sans elles, le solde resterait positif.
2. **Given** un solde qui passe sous zéro même sans les dépenses estimées, **Then** l'alerte a le niveau le plus fort.
3. **Given** un seuil de 200 € et un point bas de 150 €, **Then** un avertissement dit que le solde passera sous le seuil
   choisi, sans parler de découvert.
4. **Given** un point bas négatif le dernier jour du mois, sans passage certain sous zéro avant, **Then** seule l'alerte
   de fin de mois (012) s'affiche.
5. **Given** un membre abonné aux alertes, **When** la date ou le montant du point bas change d'un jour à l'autre sans
   changer de niveau, **Then** il ne reçoit pas de second e-mail dans le mois.

### User Story 3 - Comprendre le chemin (Priority: P2)

En tant que membre, je veux voir mon solde prévu jour par jour, avec ce qui le fait bouger, afin de savoir quoi changer.

**Why this priority**: Le chiffre et la date suffisent pour agir ; le détail aide à choisir quoi faire.

**Independent Test**: Ouvrir la page Projections et retrouver, au 12 décembre de l'exemple, le loyer et un solde de 40 €.

**Acceptance Scenarios**:

1. **Given** la page Projections, **When** un membre l'ouvre, **Then** une courbe montre chaque jour d'aujourd'hui à la fin
   du mois, avec le point bas et le seuil désignés par un texte.
2. **Given** un jour de la courbe, **When** il est survolé, touché ou atteint au clavier, **Then** on lit sa date, le solde
   prévu, et les mouvements de ce jour.
3. **Given** le point bas du tableau de bord, **When** on l'ouvre, **Then** il mène à cette courbe.
4. **Given** un lecteur d'écran, **Then** les mêmes informations sont disponibles sous forme de liste.

### User Story 4 - Choisir sa marge (Priority: P3)

En tant que membre, je veux fixer le solde sous lequel nous ne voulons pas descendre, afin d'être prévenu avant le
découvert.

**Why this priority**: Le seuil de zéro convient à la plupart des foyers.

**Independent Test**: Fixer un seuil de 200 €, et voir apparaître une alerte pour un point bas de 150 €.

**Acceptance Scenarios**:

1. **Given** les paramètres du foyer, **When** un membre fixe un seuil, **Then** il vaut pour tous les membres et le
   changement figure au journal d'activité (014).
2. **Given** un montant négatif ou illisible, **Then** il est refusé avec une explication.

### Edge Cases

- Revenu et dépense le même jour : seul le solde en fin de journée compte, comme si le revenu arrivait d'abord (012).
- Même solde le plus bas plusieurs jours : la première date est retenue.
- Dernier jour du mois : la recherche va jusqu'à 7 jours plus tard, avec l'estimation du mois suivant pour ces jours-là.
- Transaction déjà enregistrée à une date future : comptée à sa date.
- Récurrence sautée (036), terminée ou désactivée : absente.
- Virement vers un compte d'épargne : fait baisser le solde ; entre deux comptes courants : ne change rien (033).
- Solde actuel déjà sous le seuil : le point bas peut être aujourd'hui, et le texte dit « aujourd'hui », sans parler de
  prévision.
- Foyer sans historique, budget ni récurrence : le point bas est le solde actuel, sans alerte s'il atteint le seuil.
- Copie hors connexion d'une version plus ancienne (016) : le point bas est absent, rien d'autre ne change.
- Foyer remis à zéro (041) : le seuil revient à 0.

## Requirements *(mandatory)*

### Functional Requirements

**Calcul**

- **FR-001**: Le système DOIT calculer le solde prévu à la fin de chaque jour, d'aujourd'hui au dernier jour du mois en
  cours, ou à 7 jours d'aujourd'hui si c'est plus loin.
- **FR-002**: Ce solde DOIT être le solde actuel, plus les mouvements enregistrés et les récurrences prévus jusqu'à ce jour,
  moins la part des dépenses courantes estimées jusqu'à ce jour.
- **FR-003**: L'estimation du mois (026) DOIT être répartie en parts égales, au centime près, sur les jours restants,
  aujourd'hui compris. Pour les jours du mois suivant, la part est celle d'un jour de ce mois.
- **FR-004**: Le solde du dernier jour du mois DOIT être exactement le solde prévu en fin de mois affiché ailleurs.
- **FR-005**: Le point bas DOIT être le plus petit montant entre le solde actuel et ces soldes, avec sa première date.
- **FR-006**: Le calcul DOIT porter sur le solde du foyer : tous ses comptes, sauf l'épargne (033).
- **FR-007**: Aucun solde existant, budget ni analyse NE DOIT changer, et rien de prévu NE DOIT être enregistré.

**Affichage**

- **FR-008**: Le tableau de bord du mois en cours DOIT montrer le montant et la date du point bas, désigné comme une
  estimation, sauf s'il s'agit du solde actuel.
- **FR-009**: La page Projections DOIT montrer la courbe par jour, le point bas, le seuil s'il n'est pas nul, et les
  mouvements de chaque jour. La part estimée DOIT être distinguée des mouvements prévus.
- **FR-010**: Aucune information NE DOIT dépendre de la couleur seule, et tout DOIT être accessible au clavier et au
  lecteur d'écran.
- **FR-011**: Aucun message rassurant sur le mois NE DOIT s'afficher quand le point bas est sous le seuil.

**Alerte**

- **FR-012**: Une alerte DOIT apparaître quand le point bas est strictement sous le seuil, avec son montant et sa date.
- **FR-013**: Elle DOIT avoir le niveau le plus fort si un solde passe sous zéro sans compter les dépenses estimées, et
  donner alors aussi le premier jour où cela arrive, s'il précède le point bas. Elle DOIT être un avertissement dans les
  autres cas.
- **FR-014**: Elle NE DOIT PAS s'afficher quand le point bas tombe le dernier jour du mois et que l'alerte de fin de mois
  est présente avec un niveau au moins égal : un creux certain le 12 ne doit pas disparaître derrière un avertissement
  sur le 31. Il en va de même quand le solde finit le mois exactement comme aujourd'hui sans jamais descendre plus bas,
  ou quand, après le dernier jour du mois, seules les dépenses courantes estimées le font baisser : le point bas
  n'apprend alors rien de plus. Les alertes d'échéance et de budget (012) ne changent pas.
- **FR-015**: Elle DOIT être envoyée aux membres abonnés aux alertes (018, 038), une fois au plus par mois, par membre et
  par situation : sous le seuil, sous zéro avec l'estimation, sous zéro sans elle.
- **FR-016**: Son texte DOIT rester factuel et ne pas culpabiliser (docs/DESIGN.md §14).

**Seuil**

- **FR-017**: Chaque foyer DOIT avoir un seuil, 0 par défaut, jamais négatif, dans sa devise, que tout membre peut changer.
- **FR-018**: Un changement de seuil DOIT s'appliquer aussitôt et figurer au journal d'activité.

### Key Entities

- **Solde prévu d'un jour** : date, montant, mouvements prévus et part estimée. Calculé à chaque lecture, jamais
  enregistré.
- **Point bas** : le plus petit de ces soldes et sa date.
- **Seuil du foyer** : montant sous lequel les membres veulent être prévenus.

## Success Criteria *(mandatory)*

- **SC-001**: Pour des mouvements connus, le point bas est exact au centime et au jour près dans 100 % des cas d'essai, dont
  les deux exemples de la User Story 1.
- **SC-002**: Le solde du dernier jour du mois et celui de fin de mois sont toujours identiques, sur le tableau de bord, la
  page Projections, les alertes et les e-mails.
- **SC-003**: Un foyer dont le mois finit en positif mais passe sous son seuil est toujours alerté dès que la projection
  le montre.
- **SC-004**: Le point bas et sa date se lisent sans aucun geste à l'ouverture du tableau de bord, et leur cause en un seul.
- **SC-005**: Le tableau de bord ne s'affiche pas sensiblement plus lentement : moins de 10 % de plus sur le foyer de
  démonstration.

## Assumptions

- La répartition en parts égales est une simplification : de grosses courses en début de mois avancent le vrai creux.
- L'heure des mouvements n'est pas connue : un découvert de quelques heures dans la journée n'est pas détecté.
- Le point bas est celui du foyer. Un compte courant peut être à découvert alors qu'un autre compense : le suivi par
  compte demanderait de savoir quel compte paie les dépenses estimées.
- À la livraison, cette spec modifie 012 (nouvelle alerte), 026 (FR-016) et 041 (données effacées), qui recevront une
  clarification.
- Hors périmètre : point bas par compte, détail par jour des mois suivants, découvert autorisé, estimation des revenus
  irréguliers, reste à dépenser par jour, qui pourra s'appuyer sur ce calcul.
