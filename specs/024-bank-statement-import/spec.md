# Feature Specification: Import d'un relevé bancaire

**Feature Branch**: `024-bank-statement-import`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Travaille en autonomie pour améliorer l'application (ajouter des
fonctionnalités, améliorer l'UX)." L'import (011) ne lit que les fichiers dont les colonnes suivent le
modèle : il faut donc retoucher à la main chaque relevé, et en classer chaque ligne, avant de
l'importer.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Importer son relevé tel quel (Priority: P1)

En tant qu'administrateur d'un foyer, je veux importer le fichier CSV ou OFX téléchargé sur le site de
ma banque sans le modifier, afin de ne plus saisir mes dépenses une par une.

**Independent Test**: Importer un relevé qui commence par le numéro de compte et le solde, avec des
colonnes Débit et Crédit, et vérifier que chaque ligne devient une dépense ou un revenu du bon
montant.

**Acceptance Scenarios**:

1. **Given** un relevé dont les premières lignes décrivent le compte, **When** un administrateur le
   choisit, **Then** Finéa trouve seul la ligne qui nomme les colonnes.
2. **Given** un relevé avec une colonne de montants, **When** l'aperçu s'affiche, **Then** un montant
   négatif est une dépense et un montant positif un revenu.
3. **Given** un relevé avec des colonnes Débit et Crédit, **When** l'aperçu s'affiche, **Then** la
   colonne remplie donne le type.
4. **Given** un fichier OFX, **When** un administrateur le choisit, **Then** il suit le même parcours :
   aperçu, choix des catégories, mouvements déjà connus écartés.
5. **Given** un fichier CSV dont tous les montants sont positifs et qui n'a pas de colonne Type, **When**
   un administrateur le choisit, **Then** il est refusé, avec ce qu'il faut corriger.

### User Story 2 - Classer chaque libellé une seule fois (Priority: P1)

En tant qu'administrateur, je veux donner une catégorie à chaque libellé du relevé, et ne pas avoir à
le refaire le mois suivant.

**Independent Test**: Importer le relevé de novembre en classant « CB CARREFOUR 21/11 » dans
Alimentation, puis celui de décembre, et vérifier que « CB CARREFOUR 24/12 » y est déjà classé.

**Acceptance Scenarios**:

1. **Given** un relevé, **When** l'aperçu s'affiche, **Then** chaque libellé figure une fois, avec son
   nombre de lignes, son total et sa catégorie, les libellés à classer en premier.
2. **Given** un libellé déjà classé dans le foyer, **When** un nouveau relevé le contient, **Then** sa
   dernière catégorie est proposée, même si la date ou le numéro d'opération ont changé.
3. **Given** un libellé laissé sans choix, **When** l'import est confirmé, **Then** ses lignes vont
   dans « Autres » ou « Autres revenus ».

### User Story 3 - Ne rien compter deux fois (Priority: P1)

En tant que membre d'un foyer qui saisit déjà ses dépenses, je veux que le relevé n'ajoute que ce qui
manque.

**Independent Test**: Saisir « Loyer », 950 €, le 5 ; importer un relevé qui contient « PRLV AGENCE »,
950 €, le 7 ; vérifier que la ligne est écartée et que l'aperçu cite « Loyer ».

**Acceptance Scenarios**:

1. **Given** un mouvement saisi à la main ou créé par une récurrence, **When** le relevé contient une
   ligne du même type et du même montant, à quatre jours près, **Then** elle est écartée, et l'aperçu
   dit quelle transaction lui correspond.
2. **Given** une récurrence prévue dans les quatre jours, **When** le relevé contient déjà son
   mouvement, **Then** la ligne est écartée, puisque Finéa enregistrera l'échéance.
3. **Given** un relevé déjà importé, **When** il est importé à nouveau, **Then** aucune ligne n'est
   ajoutée.
4. **Given** deux achats identiques, le même jour ou à cheval sur deux relevés, **When** les relevés
   sont importés, **Then** les deux achats sont ajoutés.
5. **Given** une échéance enregistrée par une récurrence pendant la période du relevé, **When** aucune
   ligne n'a son montant, **Then** l'aperçu puis le résultat la citent, avec un lien vers elle : si la
   banque a prélevé un autre montant, elle est à supprimer.

### User Story 4 - Vérifier ses transactions avec le relevé (Priority: P2)

En tant que membre qui compare ses transactions à son relevé (002), je veux que l'import marque comme
vérifiées celles que la banque confirme, afin de n'avoir plus qu'à regarder les autres.

**Independent Test**: Saisir « Loyer », 950 €, le 5 ; importer un relevé qui contient ce loyer et un
cinéma ; vérifier que les deux transactions sont vérifiées, et qu'une dépense absente du relevé ne
l'est pas.

**Acceptance Scenarios**:

1. **Given** un relevé, **When** l'aperçu s'affiche, **Then** une case, cochée d'avance, propose de
   marquer comme vérifiées les transactions qu'il ajoute et celles qu'il confirme, avec leur nombre.
2. **Given** un relevé dont tous les mouvements sont déjà enregistrés, **When** la case est cochée,
   **Then** l'import peut être confirmé : il n'ajoute rien et vérifie ces transactions.
3. **Given** la case décochée, **When** l'import est confirmé, **Then** aucune transaction n'est
   marquée.

### Edge Cases

- Annuler l'import supprime ce qu'il a ajouté, mais laisse vérifiées les transactions que le relevé a
  confirmées : un clic sur leur état suffit pour revenir en arrière.
- Une ligne qui n'est pas un mouvement (un solde en bas de page) figure parmi les lignes avec un
  problème, sans empêcher l'import des autres.
- Un même montant payé deux fois à quelques jours d'écart, et saisi une seule fois : une seule ligne
  est écartée, la plus proche en date.
- Le fichier d'une banque sans ligne d'en-tête n'est pas lu : l'erreur nomme les colonnes à ajouter.
- Un montant dans une autre devise que celle du foyer est refusé, jamais converti.
- Les frais indiqués dans une colonne à part s'ajoutent au montant de l'opération.
- Une opération que la banque marque comme annulée, refusée ou en attente est écartée, avec sa raison :
  elle n'a pas changé le solde, ou reviendra dans le relevé suivant.
- Un fichier au modèle de Finéa (colonnes Type et Catégorie) suit toujours les règles de 011.
- Un mouvement dont le montant diffère de celui de sa récurrence (un salaire, une facture d'énergie)
  n'est pas reconnu : il s'ajoute à l'échéance, que Finéa signale sans la supprimer elle-même. Une
  échéance déjà vérifiée par un membre (002) n'est pas signalée.
- Des transactions passées changent le solde actuel : après l'import, la page affiche le nouveau solde
  et propose de l'ajuster (023).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Finéa DOIT reconnaître les colonnes de date, de libellé et de montant sous les noms que
  leur donnent les banques, et ignorer les autres.
- **FR-002**: Le type DOIT venir du signe du montant ou de la colonne remplie, jamais d'une
  supposition : un fichier qui ne permet pas de le savoir est refusé.
- **FR-003**: L'aperçu DOIT permettre de choisir la catégorie de chaque libellé avant tout
  enregistrement.
- **FR-004**: Un libellé déjà classé dans le foyer DOIT reprendre sa dernière catégorie.
- **FR-005**: Une transaction du foyer NE DOIT correspondre qu'à une seule ligne du relevé. Celle qui
  vient d'un import précédent ne correspond qu'à la même date.
- **FR-006**: Les règles de 011 (aperçu, taille, annulation, réservé aux administrateurs) DOIVENT
  s'appliquer à un relevé.
- **FR-007**: Une récurrence détectée DOIT porter son libellé, et NE DOIT PAS être proposée si le foyer
  en a déjà une du même type, du même montant et à la même fréquence. Dans un relevé, ses dates
  PEUVENT s'écarter de quatre jours (un seul si elle est hebdomadaire) : une banque reporte les
  week-ends et les jours fériés.
- **FR-008**: Finéa DOIT lire les opérations d'un fichier OFX, versions 1 et 2 : leur date de
  comptabilisation, leur montant signé, et leur libellé, fait du nom et du mémo.
- **FR-009**: Finéa NE DOIT marquer une transaction comme vérifiée qu'avec l'accord du membre, et
  seulement d'après un relevé : un fichier préparé à la main ne prouve rien.

## Success Criteria *(mandatory)*

- **SC-001**: Un relevé mensuel s'importe sans ouvrir le fichier dans un tableur.
- **SC-002**: Au deuxième relevé, seuls les nouveaux libellés restent à classer.
- **SC-003**: Importer deux fois le même relevé n'ajoute aucune transaction.

## Assumptions

- Le format QIF, dont les dates sont ambiguës, et la connexion directe à la banque restent hors
  périmètre.
- Un fichier OFX qui réunit plusieurs comptes est lu en entier, comme s'il n'y en avait qu'un.
- Un seul compte par foyer, comme dans le reste de l'application.
- Un foyer apprend de ses propres transactions seulement : aucune liste de commerçants n'est fournie.
