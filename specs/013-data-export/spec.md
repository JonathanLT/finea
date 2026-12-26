# Feature Specification: Export de données

**Feature Branch**: `013-data-export`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Export de données : permettre à un utilisateur d'exporter l'historique de ses transactions, revenus, dépenses, règles récurrentes et objectifs d'épargne dans un fichier téléchargeable, pour sauvegarde personnelle, déclaration fiscale ou analyse dans un tableur."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Export de l'historique des transactions (Priority: P1)

En tant que membre d'un foyer, je veux exporter l'historique des transactions
(revenus et dépenses) du foyer dans un fichier téléchargeable, afin de le conserver
comme sauvegarde personnelle, de préparer une déclaration fiscale, ou de l'analyser dans
un tableur.

**Why this priority**: C'est la donnée la plus volumineuse et la plus demandée en usage
réel (déclaration fiscale, justification de dépenses, analyse personnelle) ; c'est aussi le
pendant naturel de la fonctionnalité d'import déjà livrée, avec laquelle elle complète le
cycle "mes données m'appartiennent".

**Independent Test**: Peut être testée entièrement en demandant l'export des transactions
d'un foyer contenant un historique connu, en téléchargeant le fichier produit, et en
vérifiant que chaque transaction attendue (montant, date, catégorie, type, note) y figure
avec les bonnes valeurs.

**Acceptance Scenarios**:

1. **Given** un foyer avec un historique de transactions, **When** l'utilisateur demande
   l'export de ses transactions, **Then** il obtient un fichier téléchargeable listant
   chaque transaction du foyer avec sa date, son type, sa catégorie, son montant et sa
   note.
2. **Given** un utilisateur sur le point d'exporter, **When** il restreint l'export à une
   période donnée, **Then** le fichier produit ne contient que les transactions de cette
   période.
3. **Given** un foyer sans aucune transaction, **When** l'utilisateur demande l'export,
   **Then** il obtient un fichier valide mais vide de lignes de données (en-têtes seuls),
   sans erreur.

---

### User Story 2 - Export des règles récurrentes (Priority: P2)

En tant que membre d'un foyer, je veux exporter la liste des règles de revenus et dépenses
récurrentes du foyer, afin d'en garder une sauvegarde ou de les documenter en dehors de
l'application.

**Why this priority**: Moins volumineux et moins fréquemment demandé que l'historique de
transactions, mais complète la sauvegarde de la configuration budgétaire du foyer.

**Independent Test**: Peut être testée en demandant l'export des règles récurrentes d'un
foyer en comportant plusieurs (actives, désactivées, terminées), et en vérifiant que
chacune figure dans le fichier avec sa fréquence, son montant et son statut.

**Acceptance Scenarios**:

1. **Given** un foyer avec des règles récurrentes actives, désactivées et terminées,
   **When** l'utilisateur demande l'export des règles récurrentes, **Then** il obtient un
   fichier listant chaque règle avec son type, sa catégorie, son montant, sa fréquence et
   son statut.

---

### User Story 3 - Export des objectifs d'épargne (Priority: P3)

En tant que membre d'un foyer, je veux exporter la liste des objectifs d'épargne du foyer
et l'historique de leurs versements, afin d'en garder une trace en dehors de
l'application.

**Why this priority**: Volume de données généralement le plus faible des trois, et usage le
moins fréquent (sauvegarde ponctuelle plutôt que besoin récurrent comme pour les
transactions).

**Independent Test**: Peut être testée en demandant l'export des objectifs d'épargne d'un
foyer en ayant plusieurs (atteints, en cours, en retard), et en vérifiant que chacun figure
dans le fichier avec son montant cible, son montant épargné et ses versements.

**Acceptance Scenarios**:

1. **Given** un foyer avec plusieurs objectifs d'épargne à des stades différents, **When**
   l'utilisateur demande l'export des objectifs d'épargne, **Then** il obtient un fichier
   listant chaque objectif avec son nom, son montant cible (le cas échéant), son montant
   épargné, et la liste de ses versements individuels.

### Edge Cases

- Que se passe-t-il si l'export est demandé sur un foyer très volumineux (plusieurs
  milliers de transactions) ? Le fichier complet doit tout de même être produit et rester
  ouvrable dans un tableur usuel, sans troncature silencieuse des données.
- Que se passe-t-il si la période demandée pour l'export des transactions ne contient
  aucune transaction ? Un fichier valide mais sans ligne de données est produit, sans
  erreur.
- Que se passe-t-il pour un objectif d'épargne sans date cible ni montant cible (objectif
  ouvert) ? Ces champs apparaissent vides dans le fichier plutôt que de provoquer une
  erreur ou une valeur arbitraire.
- Que se passe-t-il si un membre d'un foyer auquel il n'appartient plus (ou pas) tente un
  export ? La demande est refusée, comme pour toute autre consultation de données du foyer.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT permettre à tout membre d'un foyer d'exporter l'ensemble des
  transactions de ce foyer dans un fichier téléchargeable au format tableur courant
  (valeurs séparées, lisible par tout logiciel de tableur usuel).
- **FR-002**: Le système DOIT permettre de restreindre l'export des transactions à une
  période (date de début et date de fin) choisie par l'utilisateur.
- **FR-003**: Le système DOIT permettre à tout membre d'un foyer d'exporter l'ensemble des
  règles récurrentes de ce foyer, actives, désactivées ou terminées, dans un fichier
  téléchargeable au même format.
- **FR-004**: Le système DOIT permettre à tout membre d'un foyer d'exporter l'ensemble des
  objectifs d'épargne de ce foyer, avec le détail de leurs versements, dans un fichier
  téléchargeable au même format.
- **FR-005**: Chaque fichier exporté DOIT utiliser des montants exprimés en euros,
  directement lisibles sans conversion, et des dates au format explicite (jour, mois,
  année).
- **FR-006**: Le système DOIT refuser une demande d'export émanant d'un utilisateur qui
  n'est pas membre du foyer concerné.
- **FR-007**: Le système DOIT produire un fichier valide, avec uniquement les en-têtes de
  colonnes, quand aucune donnée ne correspond à la demande d'export (plutôt que de générer
  une erreur).
- **FR-008**: Le système NE DOIT exporter que les données du foyer de l'utilisateur ;
  aucune donnée d'un autre foyer ne doit jamais apparaître dans un export.

### Key Entities *(include if feature involves data)*

- **Export** : opération ponctuelle, non stockée, qui produit un fichier téléchargeable à
  partir des transactions, règles récurrentes, ou objectifs d'épargne déjà existants d'un
  foyer ; ne crée ni ne modifie aucune donnée du foyer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un utilisateur peut obtenir un export de ses transactions, règles récurrentes
  ou objectifs d'épargne en moins de 10 secondes, quel que soit le volume de données du
  foyer.
- **SC-002**: 100 % des lignes attendues (une par transaction, règle récurrente ou
  versement d'épargne concerné) sont présentes dans le fichier exporté, sans perte ni
  doublon.
- **SC-003**: Un fichier exporté s'ouvre sans erreur ni avertissement dans un logiciel de
  tableur usuel, avec des montants et des dates immédiatement lisibles sans retraitement
  manuel.
- **SC-004**: Un utilisateur non membre d'un foyer ne peut obtenir aucune donnée de ce
  foyer par export, dans 100 % des tentatives.

## Assumptions

- Le format d'export est un format tableur à valeurs séparées, symétrique au format déjà
  utilisé par la fonctionnalité d'import existante, pour faciliter la cohérence et une
  éventuelle réutilisation ultérieure.
- L'export porte sur les données de l'ensemble du foyer, et non uniquement sur celles
  créées par l'utilisateur qui demande l'export, conformément au modèle de données du
  foyer (toute transaction appartient au foyer, pas à un seul membre).
- Tout membre du foyer peut demander un export en lecture seule ; cette action ne modifie
  aucune donnée et ne nécessite donc pas de restriction au rôle administrateur, à la
  différence de la confirmation d'un import.
- L'export des transactions, des règles récurrentes et des objectifs d'épargne sont trois
  fichiers distincts demandés indépendamment, plutôt qu'une archive unique combinant les
  trois.
- Les objectifs d'épargne sans montant ou date cible (objectifs ouverts) apparaissent avec
  ces champs vides dans l'export, plutôt que par une valeur arbitraire.
