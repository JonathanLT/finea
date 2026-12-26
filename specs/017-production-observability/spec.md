# Feature Specification: Observabilité en production

**Feature Branch**: `017-production-observability`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Observabilité en production : donner à l'équipe qui opère Finéa une visibilité sur la santé de l'application en production — erreurs applicatives, lenteurs, échecs de calcul financier — afin de détecter et diagnostiquer un problème avant qu'il n'affecte durablement les utilisateurs."

## Clarifications

### Session 2026-12-25

- Q: L'observabilité doit-elle couvrir uniquement les erreurs côté serveur, ou aussi les erreurs JavaScript survenant dans le navigateur de l'utilisateur ? → A: Serveur uniquement pour cette itération ; les erreurs JavaScript du navigateur restent hors périmètre.
- Q: Un signalement doit-il pouvoir être marqué comme résolu/traité directement dans Finéa, ou reste-t-il un simple historique sans statut propre ? → A: Simple journal, sans statut propre ; l'équipe suit la résolution via ses propres outils externes.
- Q: Quand deux occurrences de la même erreur technique doivent-elles être regroupées en un seul signalement ? → A: Toujours regroupées sous le même signalement, quel que soit l'écart de temps entre deux occurrences.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Être alerté d'un échec de calcul financier en production (Priority: P1)

En tant que membre de l'équipe qui opère Finéa, je veux être informé dès qu'un calcul
financier (solde, projection, génération de transaction récurrente) échoue ou produit un
résultat invalide en production, afin d'intervenir avant que des utilisateurs ne voient un
chiffre erroné.

**Why this priority**: Un échec de calcul financier touche directement la raison d'être de
l'application et la non-négociable exactitude des données (Principe I de la
constitution) ; c'est la catégorie de problème la plus grave qui puisse survenir en
production.

**Independent Test**: Peut être testée en provoquant délibérément, dans un environnement de
test équivalent à la production, un échec dans un calcul de solde ou de génération de
transaction récurrente, et en vérifiant que l'équipe reçoit un signalement clairement
identifié comme critique.

**Acceptance Scenarios**:

1. **Given** un calcul de solde, de projection ou de génération de transaction récurrente
   échoue ou produit un résultat incohérent en production, **When** cet échec se produit,
   **Then** l'équipe qui opère l'application est informée, avec une indication claire qu'il
   s'agit d'un échec de calcul financier.
2. **Given** un signalement d'échec de calcul financier, **When** l'équipe le consulte,
   **Then** elle dispose du contexte nécessaire pour identifier quel calcul a échoué et à
   quel moment, sans avoir à reproduire le problème à l'aveugle.

---

### User Story 2 - Être alerté d'une erreur applicative générale en production (Priority: P2)

En tant que membre de l'équipe qui opère Finéa, je veux être informé des erreurs
applicatives générales survenant en production, afin de détecter un problème avant qu'il
n'affecte durablement les utilisateurs.

**Why this priority**: Couvre l'ensemble des autres défaillances possibles, moins critiques
à elles seules qu'un échec de calcul financier, mais nécessaires pour une visibilité
complète sur la santé de l'application.

**Independent Test**: Peut être testée en provoquant une erreur applicative non liée au
calcul financier dans un environnement de test équivalent à la production, et en vérifiant
que l'équipe en est informée.

**Acceptance Scenarios**:

1. **Given** une erreur applicative survient en production, **When** cette erreur se
   produit, **Then** l'équipe qui opère l'application en est informée.
2. **Given** une même erreur se reproduit plusieurs fois rapidement (par exemple après un
   déploiement problématique), **When** l'équipe consulte les signalements, **Then** ces
   occurrences répétées apparaissent regroupées en un seul signalement plutôt qu'en une
   alerte distincte par occurrence.

---

### User Story 3 - Disposer du contexte nécessaire pour diagnostiquer une erreur signalée (Priority: P3)

En tant que membre de l'équipe qui opère Finéa, je veux que chaque erreur signalée porte
assez de contexte technique pour en identifier la cause, afin de corriger le problème
rapidement sans devoir le reproduire par essais successifs.

**Why this priority**: Vient après la capacité d'être simplement alerté (US1, US2) : être
informé qu'un problème existe a de la valeur à lui seul, mais cette valeur augmente
nettement quand le signalement permet aussi d'en comprendre la cause.

**Independent Test**: Peut être testée en provoquant une erreur connue dans un
environnement de test équivalent à la production, puis en vérifiant qu'un membre de
l'équipe n'ayant pas provoqué l'erreur peut, à partir du seul signalement, identifier
l'opération et le composant en cause.

**Acceptance Scenarios**:

1. **Given** une erreur signalée, **When** l'équipe la consulte, **Then** elle y trouve
   l'opération effectuée, l'horodatage, et le détail technique de l'erreur.
2. **Given** une erreur liée à un foyer particulier, **When** l'équipe consulte le
   signalement, **Then** elle peut identifier le foyer et l'enregistrement concernés par
   référence, sans que les données d'autres foyers n'apparaissent dans ce même
   signalement.

---

### User Story 4 - Détecter une dégradation de performance (Priority: P4)

En tant que membre de l'équipe qui opère Finéa, je veux être informé quand l'application
devient anormalement lente en production, afin d'intervenir avant que les utilisateurs ne
ressentent durablement cette lenteur.

**Why this priority**: Moins urgent qu'une erreur ou qu'un échec de calcul (l'application
reste fonctionnelle, seulement plus lente), mais complète la visibilité globale sur la
santé de l'application.

**Independent Test**: Peut être testée en simulant, dans un environnement de test
équivalent à la production, un ralentissement significatif d'une opération clé, et en
vérifiant que l'équipe en est informée.

**Acceptance Scenarios**:

1. **Given** le temps de réponse d'une opération clé de l'application se dégrade
   nettement par rapport à son niveau habituel, **When** cette dégradation se produit,
   **Then** l'équipe qui opère l'application en est informée.

### Edge Cases

- Que se passe-t-il quand une même erreur se répète en très grand nombre en peu de temps
  (par exemple un déploiement défectueux) ? Elle doit être regroupée en un seul
  signalement plutôt que de submerger l'équipe d'alertes individuelles.
- Que se passe-t-il pour une erreur imprévue, ne correspondant à aucune catégorie connue ?
  Elle doit tout de même être captée et signalée de façon générique, plutôt que d'être
  silencieusement ignorée.
- Que se passe-t-il si un membre d'un foyer tente d'accéder aux données d'observabilité ?
  L'accès doit lui être refusé ; ces données sont réservées à l'équipe qui opère
  l'application.
- Que se passe-t-il pour une erreur survenant pendant une opération qui ne concerne aucun
  foyer en particulier (par exemple au démarrage de l'application) ? Elle doit tout de même
  être signalée, sans référence à un foyer puisqu'aucun n'est concerné.
- Que se passe-t-il quand la même erreur technique réapparaît après une longue période sans
  occurrence (par exemple plusieurs semaines) ? Elle reste rattachée au signalement
  existant plutôt que d'en créer un nouveau, conformément au regroupement sans limite de
  temps ; l'équipe la retrouve en consultant ce signalement, sans alerte distincte pour
  cette reprise.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT détecter et signaler à l'équipe qui opère l'application tout
  échec ou résultat incohérent d'un calcul financier (solde, projection, génération de
  transaction récurrente) survenant en production, en le distinguant des erreurs
  applicatives générales par son niveau de gravité.
- **FR-002**: Le système DOIT détecter et signaler à l'équipe qui opère l'application toute
  erreur applicative générale survenant en production.
- **FR-003**: Le système DOIT regrouper toutes les occurrences d'une même erreur technique
  (même type d'erreur, même endroit dans le code) sous un seul signalement, quel que soit
  l'écart de temps entre deux occurrences, plutôt que de produire une alerte par
  occurrence.
- **FR-004**: Chaque signalement DOIT porter l'opération effectuée, l'horodatage, et le
  détail technique de l'erreur, suffisants pour en identifier la cause sans reproduction
  manuelle préalable.
- **FR-005**: Un signalement lié à un foyer particulier DOIT permettre d'identifier ce
  foyer et l'enregistrement concerné par référence, sans exposer les données d'autres
  foyers dans ce même signalement.
- **FR-006**: Le système DOIT détecter et signaler toute dégradation significative du
  temps de réponse d'une opération clé de l'application par rapport à son niveau habituel.
- **FR-007**: L'accès aux données d'observabilité (erreurs, performances) DOIT être réservé
  à l'équipe qui opère l'application ; aucun membre d'un foyer ne doit pouvoir y accéder.
- **FR-008**: Le système DOIT conserver les données d'observabilité pendant au moins 30
  jours, afin de permettre une analyse de tendance au-delà d'un seul incident isolé.
- **FR-009**: Une erreur imprévue, ne correspondant à aucune catégorie connue, DOIT tout de
  même être captée et signalée de façon générique plutôt qu'ignorée silencieusement.
- **FR-010**: Cette itération NE DOIT couvrir que les erreurs, échecs de calcul et
  dégradations survenant côté serveur ; les erreurs JavaScript survenant uniquement dans
  le navigateur de l'utilisateur sont hors périmètre.

### Key Entities *(include if feature involves data)*

- **Signalement** : enregistrement d'un incident de production (erreur applicative, échec
  de calcul financier, ou dégradation de performance), portant un niveau de gravité,
  l'opération concernée, l'horodatage, le détail technique, et, le cas échéant, une
  référence au foyer concerné sans exposer ses données ; n'a pas de statut de résolution
  propre, c'est un historique immuable, le suivi de traitement relevant des outils
  propres de l'équipe.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un échec de calcul financier en production est signalé à l'équipe dans les 5
  minutes suivant sa survenue.
- **SC-002**: Une erreur applicative générale en production est signalée à l'équipe dans
  les 15 minutes suivant sa survenue.
- **SC-003**: Une dégradation significative de performance est signalée à l'équipe dans les
  15 minutes suivant son apparition.
- **SC-004**: Pour 95 % des erreurs signalées, l'équipe peut identifier la cause probable à
  partir du seul contenu du signalement, sans avoir à reproduire le problème.
- **SC-005**: 0 % des données d'observabilité ne sont accessibles à un membre d'un foyer.
- **SC-006**: Un déploiement défectueux produisant un grand nombre d'occurrences de la même
  erreur produit un seul signalement regroupé, et non une alerte par occurrence.

## Assumptions

- « L'équipe qui opère Finéa » désigne l'équipe technique interne, distincte des membres
  des foyers utilisateurs ; cette fonctionnalité ne produit aucune interface visible pour
  les membres des foyers.
- Le canal de diffusion des signalements (messagerie d'équipe, tableau de bord, e-mail,
  etc.) n'est pas imposé par cette spécification ; tout canal déjà surveillé par l'équipe
  convient.
- Les délais de détection cibles (5 minutes pour un échec de calcul financier, 15 minutes
  pour une erreur générale ou une dégradation de performance) sont des valeurs par défaut
  raisonnables, non explicitement fournies dans la demande initiale.
- Les données d'observabilité sont conservées au moins 30 jours, pour permettre une analyse
  de tendance, sans qu'une durée de conservation plus longue soit exclue par la suite.
- Le contexte technique d'un signalement référence les enregistrements concernés par
  identifiant plutôt que de reproduire les données utilisateur complètes, afin de limiter
  l'exposition de données financières sensibles dans l'outillage de diagnostic.
