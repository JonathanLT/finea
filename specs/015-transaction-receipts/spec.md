# Feature Specification: Justificatifs de transaction

**Feature Branch**: `015-transaction-receipts`

**Created**: 2026-12-25

**Status**: Draft

**Input**: User description: "Justificatifs : permettre à un utilisateur de joindre une pièce justificative (photo de reçu, facture PDF) à une transaction, pour en garder la preuve et faciliter une déclaration fiscale ou un remboursement ultérieur."

## Clarifications

### Session 2026-12-30

- Q: Que change la spec 045 ? → A: Les justificatifs d'un foyer sont limités à 200 Mo et ceux de l'installation à 1 Go,
  deux valeurs réglables. La place occupée se lit dans les paramètres du foyer.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Joindre un justificatif à une transaction (Priority: P1)

En tant que membre d'un foyer, je veux joindre une photo de reçu ou une facture PDF à une
transaction, afin d'en garder la preuve pour une déclaration fiscale ou une demande de
remboursement ultérieure.

**Why this priority**: C'est l'action centrale de la fonctionnalité ; sans elle, aucune des
autres actions (consultation, remplacement, suppression) n'a de sens.

**Independent Test**: Peut être testée entièrement en ouvrant une transaction existante, en
y joignant une photo ou un PDF, et en vérifiant que le justificatif est associé à cette
transaction et reste consultable après rechargement de la page.

**Acceptance Scenarios**:

1. **Given** une transaction sans justificatif, **When** l'utilisateur y joint une photo de
   reçu (JPEG ou PNG) ou une facture au format PDF, **Then** le justificatif est enregistré
   et associé à cette transaction.
2. **Given** l'utilisateur tente de joindre un fichier d'un type non pris en charge (par
   exemple une vidéo ou un document texte), **When** il soumet ce fichier, **Then** la
   demande est refusée avec un message indiquant les formats acceptés.
3. **Given** l'utilisateur tente de joindre un fichier dépassant la taille maximale
   autorisée, **When** il soumet ce fichier, **Then** la demande est refusée avec un
   message indiquant la taille maximale autorisée.

---

### User Story 2 - Consulter et remplacer le justificatif d'une transaction (Priority: P2)

En tant que membre d'un foyer, je veux consulter le justificatif déjà joint à une
transaction, et pouvoir le remplacer par un autre si nécessaire, afin de corriger une
erreur ou de fournir une pièce plus lisible.

**Why this priority**: Vient après l'ajout initial car elle suppose qu'un justificatif
existe déjà ; reste nécessaire pour que la fonctionnalité soit réellement utilisable au
quotidien (corriger une pièce mal photographiée, par exemple).

**Independent Test**: Peut être testée en ouvrant une transaction qui possède déjà un
justificatif, en l'affichant ou le téléchargeant, puis en le remplaçant par un autre
fichier et en vérifiant que seul le nouveau reste associé à la transaction.

**Acceptance Scenarios**:

1. **Given** une transaction avec un justificatif déjà joint, **When** l'utilisateur ouvre
   cette transaction, **Then** il peut consulter ou télécharger ce justificatif.
2. **Given** une transaction avec un justificatif déjà joint, **When** l'utilisateur en
   joint un nouveau, **Then** l'ancien justificatif est remplacé et n'est plus accessible.
3. **Given** une transaction avec un justificatif déjà joint, **When** l'utilisateur le
   supprime sans en joindre un nouveau, **Then** la transaction n'a plus de justificatif
   associé.

### Edge Cases

- Que se passe-t-il quand une transaction avec justificatif est supprimée ? Le justificatif
  associé est supprimé avec elle ; il ne doit rester aucun fichier orphelin.
- Que se passe-t-il quand un membre non membre du foyer tente de consulter un justificatif
  d'une transaction de ce foyer ? La consultation est refusée, comme pour toute autre
  donnée du foyer.
- Que se passe-t-il quand une transaction a été créée par import de données en masse
  (fonctionnalité d'import CSV) ? Elle n'a pas de justificatif par défaut, mais un
  justificatif peut y être joint ensuite comme pour toute autre transaction.
- Que se passe-t-il quand un même fichier est joint deux fois à des transactions
  différentes ? Chaque transaction garde sa propre pièce jointe indépendante ; cela est
  autorisé sans restriction particulière.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Le système DOIT permettre à tout membre du foyer de joindre un fichier image
  (JPEG ou PNG) ou un fichier PDF à une transaction existante du foyer.
- **FR-002**: Le système DOIT refuser tout fichier dont le type ne correspond pas aux
  formats acceptés, avec un message indiquant les formats autorisés.
- **FR-003**: Le système DOIT refuser tout fichier dépassant la taille maximale autorisée
  de 10 Mo, avec un message indiquant cette limite.
- **FR-004**: Une transaction NE DOIT porter qu'un seul justificatif à la fois ; joindre un
  nouveau fichier à une transaction qui en possède déjà un DOIT remplacer l'ancien.
- **FR-005**: Le système DOIT permettre à tout membre du foyer de consulter ou télécharger
  le justificatif d'une transaction du foyer.
- **FR-006**: Le système DOIT permettre à tout membre du foyer de supprimer le justificatif
  d'une transaction, indépendamment de qui l'a joint.
- **FR-007**: Le système DOIT supprimer le justificatif associé à une transaction quand
  cette transaction est supprimée.
- **FR-008**: Le système DOIT refuser l'accès à un justificatif à tout utilisateur qui
  n'est pas membre du foyer concerné.

### Key Entities *(include if feature involves data)*

- **Justificatif** : fichier image ou PDF associé à au plus une transaction à la fois ;
  n'existe jamais sans transaction associée et est supprimé automatiquement avec elle.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un utilisateur peut joindre un justificatif à une transaction et le
  retrouver en moins de 5 secondes après confirmation.
- **SC-002**: 100 % des tentatives de téléversement d'un fichier non supporté ou trop
  volumineux sont refusées avec un message explicite, sans endommager la transaction
  concernée.
- **SC-003**: 100 % des justificatifs sont supprimés quand la transaction associée est
  supprimée ; aucun fichier ne reste accessible après coup.
- **SC-004**: Un utilisateur non membre d'un foyer ne peut accéder à aucun justificatif de
  ce foyer, dans 100 % des tentatives.

## Assumptions

- Les formats acceptés sont les photos de reçu (JPEG, PNG) et les factures au format PDF,
  conformément à la description de la fonctionnalité ; aucun autre format n'est pris en
  charge dans cette itération.
- La taille maximale d'un justificatif est fixée à 10 Mo, une limite usuelle pour une photo
  de reçu prise avec un téléphone ou une facture PDF scannée.
- Une transaction ne porte qu'un seul justificatif à la vue à la fois (le plus récent) ;
  joindre plusieurs pièces à une même transaction est hors périmètre de cette itération.
- Joindre, consulter, remplacer ou supprimer un justificatif suit le même niveau de droit
  que la modification d'une transaction elle-même : tout membre du foyer peut le faire,
  sans restriction réservée aux administrateurs.
- L'export groupé de justificatifs (par exemple dans un fichier unique couvrant toute une
  période) est hors périmètre de cette itération ; seule la consultation unitaire, pièce
  par pièce, est couverte.
