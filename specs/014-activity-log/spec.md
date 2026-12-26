# Feature Specification: Journal d'activité

**Feature Branch**: `014-activity-log`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Journal d'activité : garder une trace, visible par les membres du foyer, des actions importantes effectuées (qui a créé, modifié ou supprimé une transaction, une règle récurrente ou un objectif d'épargne, qui a invité ou retiré un membre), pour la transparence entre membres d'un même foyer."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Historique des actions sur les transactions, règles récurrentes et objectifs d'épargne (Priority: P1)

En tant que membre d'un foyer, je veux consulter un historique de qui a créé, modifié ou
supprimé une transaction, une règle récurrente ou un objectif d'épargne, afin de comprendre
les évolutions des finances du foyer sans avoir à demander à chaque autre membre ce qu'il a
fait.

**Why this priority**: Couvre la majorité des actions quotidiennes du foyer et répond
directement au besoin de transparence énoncé ; sans cette couverture de base, le journal
d'activité n'a pas de valeur utilisable au quotidien.

**Independent Test**: Peut être testée en créant, modifiant puis supprimant une
transaction (ou une règle récurrente, ou un objectif d'épargne) depuis un compte membre,
puis en vérifiant depuis un autre compte membre du même foyer que les trois actions
apparaissent dans le journal, avec l'auteur et l'horodatage corrects.

**Acceptance Scenarios**:

1. **Given** un membre du foyer crée une transaction, **When** un autre membre du foyer
   consulte le journal d'activité, **Then** une entrée apparaît indiquant que ce membre a
   créé cette transaction, avec sa date, son montant et sa catégorie.
2. **Given** un membre du foyer modifie une transaction existante, **When** un autre membre
   consulte le journal, **Then** une entrée distincte apparaît indiquant que ce membre a
   modifié cette transaction.
3. **Given** un membre du foyer supprime une transaction, **When** un autre membre consulte
   le journal, **Then** une entrée apparaît indiquant la suppression, avec les informations
   permettant d'identifier la transaction supprimée (elle n'existe plus dans les données
   courantes du foyer).
4. **Given** un membre du foyer crée, modifie ou supprime une règle récurrente ou un
   objectif d'épargne, **When** un autre membre consulte le journal, **Then** une entrée
   équivalente apparaît pour cette action.

---

### User Story 2 - Historique des invitations et retraits de membres (Priority: P2)

En tant que membre d'un foyer, je veux savoir qui a invité ou retiré un membre du foyer,
afin de garder une visibilité sur la composition du foyer et sur qui y a accès.

**Why this priority**: Moins fréquent que les actions financières, mais sensible pour la
confiance au sein du foyer (accès aux données partagées) ; vient après la couverture de
base car ces événements sont rares comparés aux actions sur les transactions.

**Independent Test**: Peut être testée en invitant un nouveau membre puis en le retirant du
foyer, et en vérifiant que les deux événements apparaissent dans le journal avec l'auteur
de chaque action.

**Acceptance Scenarios**:

1. **Given** un administrateur du foyer invite un nouveau membre, **When** un membre du
   foyer consulte le journal, **Then** une entrée apparaît indiquant qui a invité ce
   nouveau membre.
2. **Given** un administrateur du foyer retire un membre, **When** un membre du foyer
   consulte le journal, **Then** une entrée apparaît indiquant qui a retiré quel membre.

### Edge Cases

- Que se passe-t-il quand l'enregistrement concerné par une entrée du journal (transaction,
  règle récurrente, objectif d'épargne) a depuis été supprimé ? L'entrée reste visible et
  conserve les informations permettant d'identifier ce qui a été affecté, sans dépendre de
  l'existence de l'enregistrement d'origine.
- Que se passe-t-il quand l'auteur d'une action a depuis quitté ou été retiré du foyer ?
  L'entrée du journal conserve le nom de cet ancien membre tel qu'il était au moment de
  l'action.
- Que se passe-t-il quand un import de données crée ou supprime plusieurs transactions à la
  fois (import, puis annulation d'un import) ? Cela apparaît comme une seule entrée
  résumant l'import ou son annulation, plutôt que comme une entrée distincte par
  transaction individuelle.
- Que se passe-t-il pour un foyer qui vient d'être créé, sans aucune action encore
  effectuée ? Le journal affiche un état vide explicite, sans erreur.
- Que se passe-t-il quand un membre non membre du foyer tente de consulter son journal ?
  La consultation est refusée, comme pour toute autre donnée du foyer.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT enregistrer une entrée de journal à chaque création,
  modification ou suppression d'une transaction, d'une règle récurrente ou d'un objectif
  d'épargne au sein d'un foyer.
- **FR-002**: Le système DOIT enregistrer une entrée de journal à chaque invitation et à
  chaque retrait d'un membre du foyer.
- **FR-003**: Le système DOIT enregistrer un import de données (fonctionnalité d'import
  CSV) et son annulation chacun comme une seule entrée de journal résumée, plutôt que comme
  une entrée par transaction individuelle importée ou supprimée.
- **FR-004**: Chaque entrée de journal DOIT indiquer l'auteur de l'action, le type d'action
  (création, modification, suppression, invitation, retrait), la nature de l'élément
  concerné, et l'horodatage de l'action.
- **FR-005**: Une entrée de journal DOIT conserver les informations nécessaires pour
  identifier l'élément concerné (par exemple, pour une transaction : sa date, son montant
  et sa catégorie) de façon autonome, indépendamment de l'existence actuelle de cet
  élément.
- **FR-006**: Une entrée de journal DOIT conserver le nom de l'auteur tel qu'il était au
  moment de l'action, même si cet auteur a depuis quitté ou été retiré du foyer.
- **FR-007**: Le journal d'activité DOIT être consultable par tout membre du foyer, sans
  restriction liée au rôle (administrateur ou non).
- **FR-008**: Le système DOIT refuser la consultation du journal d'un foyer à un
  utilisateur qui n'en est pas membre.
- **FR-009**: Le journal DOIT afficher ses entrées de la plus récente à la plus ancienne.

### Key Entities *(include if feature involves data)*

- **Entrée de journal** : enregistrement autonome et immuable rattaché à un foyer,
  comportant l'auteur (nom conservé au moment de l'action), le type d'action, la nature de
  l'élément concerné, un résumé identifiant cet élément, et l'horodatage ; n'est jamais
  modifiée ni supprimée après sa création, y compris quand l'élément qu'elle décrit
  disparaît.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100 % des créations, modifications et suppressions de transactions, règles
  récurrentes et objectifs d'épargne produisent une entrée de journal correspondante.
- **SC-002**: 100 % des invitations et retraits de membres produisent une entrée de journal
  correspondante.
- **SC-003**: Une entrée de journal reste consultable et compréhensible après la
  suppression de l'élément qu'elle décrit, dans 100 % des cas.
- **SC-004**: Un membre du foyer peut retrouver, en moins d'une minute, qui a effectué une
  action donnée sur une transaction, une règle récurrente ou un objectif d'épargne, sans
  avoir à demander aux autres membres.

## Assumptions

- Le journal couvre uniquement les actions explicitement citées (transactions, règles
  récurrentes, objectifs d'épargne, invitations et retraits de membres) ; les changements
  de paramètres de compte ou de profil restent hors périmètre de cette itération.
- Le journal est conservé indéfiniment, sans purge automatique, en cohérence avec
  l'exigence de traçabilité financière de la constitution du produit (Principe I).
- Un import de données et son annulation sont chacun résumés en une seule entrée de
  journal, plutôt que détaillés transaction par transaction, pour rester lisible même sur
  de gros volumes importés.
- Le détail champ par champ d'une modification (ancienne valeur vs nouvelle valeur) n'est
  pas requis dans cette itération ; il suffit d'identifier l'élément concerné et la nature
  de l'action.
- Le journal d'activité est visible par tous les membres du foyer de façon identique, sans
  restriction réservée aux administrateurs, conformément à l'objectif de transparence
  énoncé.
