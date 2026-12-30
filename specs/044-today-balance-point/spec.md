# Feature Specification: Solde du jour sur le graphique

**Feature Branch**: `044-today-balance-point`

**Created**: 2026-12-30

**Status**: Implemented

**Input**: User description: "Dans le graphique "Évolution de votre solde" sur le tableau de bord, affiche un point
remarquable (indépendamment du thème, rouge s'il est inférieur à la prédiction, vert s'il est au dessus, blanc s'il
est au dessus) indiquant le solde courant du jour."

## Clarifications

### Session 2026-12-30

Choix par défaut, faute de précision dans la demande :

- Q: La demande donne deux couleurs pour « au-dessus » ; à quoi correspond le blanc ? → A: Au solde égal à la
  prédiction, seul cas restant.
- Q: Quelle est la « prédiction » du jour ? → A: La hauteur de la ligne du graphique à la date du jour, entre le
  solde de fin du mois précédent et le solde projeté de fin de mois. La couleur dit ainsi la même chose que la
  position du point : vert au-dessus de la ligne, rouge en dessous.
- Q: Égal à quelle précision ? → A: Au centime, comme tous les montants affichés.
- Q: Et le graphique de la page Projections ? → A: Inchangé : il commence déjà par le solde d'aujourd'hui.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Situer le solde du jour (Priority: P1)

En tant que membre du foyer, je veux voir mon solde du jour sur la courbe, afin de savoir d'un coup d'œil si je suis
en avance ou en retard sur la projection du mois.

**Independent Test**: Ouvrir le tableau de bord avec un solde du jour supérieur, inférieur puis égal à la ligne, et
constater la place et la couleur du point.

**Acceptance Scenarios**:

1. **Given** le mois en cours sur le graphique, **When** le tableau de bord s'affiche, **Then** un point plus gros que
   les autres se trouve à la date du jour, à la hauteur du solde actuel.
2. **Given** un solde inférieur à la ligne, **Then** le point est rouge ; supérieur, vert ; égal, blanc.
3. **Given** n'importe quel thème, **Then** ces trois couleurs sont les mêmes, et le point reste visible.
4. **Given** le point, **When** je le survole ou l'atteins au clavier, **Then** je lis le solde du jour et le montant
   projeté pour ce jour.

### Edge Cases

- Mois en cours absent du graphique (mois passé consulté) : pas de point.
- Mois en cours en première position : pas de point, le graphique commence à la fin de ce mois.
- Solde du jour plus haut ou plus bas que toutes les fins de mois : l'échelle s'étend pour le contenir.
- Fin de mois : le point du jour passe devant celui de la fin du mois, et sa bulle est celle affichée par défaut.

## Requirements *(mandatory)*

- **FR-001**: Le graphique « Évolution de votre solde » du tableau de bord DOIT montrer le solde actuel par un point
  distinct, placé à la date du jour.
- **FR-002**: Le point DOIT être rouge sous la ligne à cette date, vert au-dessus, blanc à égalité au centime.
- **FR-003**: Ces couleurs NE DOIVENT PAS changer avec le thème, et le point DOIT se détacher du fond dans chacun.
- **FR-004**: L'écart NE DOIT PAS être dit par la couleur seule : le solde et le montant projeté sont affichés, et
  un lecteur d'écran annonce « au-dessus », « en dessous » ou « égal ».
- **FR-005**: Le point DOIT être accessible au clavier et nommé dans la légende.
- **FR-006**: Le point NE DOIT PAS apparaître quand la date du jour est hors du graphique.

## Success Criteria *(mandatory)*

- **SC-001**: Le solde du jour et son écart à la projection se lisent sans aucun geste à l'ouverture de la page.
- **SC-002**: La couleur et la position du point par rapport à la ligne ne se contredisent jamais.
- **SC-003**: Le montant du point est toujours celui de la carte « Solde actuel ».

## Assumptions

- La ligne entre deux fins de mois est un repère visuel : elle ne tient pas compte du jour exact des échéances. Un
  loyer débité le 1er peut donc donner un point rouge en début de mois sans que la fin de mois soit menacée.
- Aucun calcul de solde ni de projection ne change.
