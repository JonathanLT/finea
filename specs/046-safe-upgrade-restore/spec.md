# Feature Specification: Mise à jour sûre et restauration testée

**Feature Branch**: `046-safe-upgrade-restore`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Mise à jour sûre : sauvegarde avant migration, restauration testée." Une mise à jour change
la base avant que la sauvegarde du jour ne soit faite : si elle abîme les données, jusqu'à une journée de saisie est
perdue. Et rien ne prouve qu'une copie se restaure, tant qu'on n'en a pas besoin.

## Clarifications

### Session 2026-12-30

Choix par défaut, faute de précision dans la demande :

- Q: Si la copie d'avant mise à jour échoue, que se passe-t-il ? → A: La mise à jour s'arrête et la base n'est pas
  touchée. L'application reste arrêtée jusqu'à l'intervention du responsable : mieux vaut une coupure qu'une perte.
- Q: Faut-il une copie à chaque démarrage ? → A: Non, seulement quand la nouvelle version doit changer la structure de la
  base.
- Q: À quel rythme tester la restauration ? → A: Une fois par semaine, sur la copie la plus récente.
- Q: Le chiffrement est-il obligatoire ? → A: Non. L'outil qui emporte les copies peut déjà les chiffrer (027). Il sert à
  qui dépose ses copies dans un dossier synchronisé ou partagé.
- Q: Faut-il pouvoir restaurer depuis l'application ? → A: Non : cela remplace les données de tous les foyers. La
  restauration reste une opération du responsable, documentée.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Mettre à jour sans risquer les données (Priority: P1)

En tant que responsable de l'installation, je veux qu'une copie soit faite juste avant tout changement de la base, afin
de pouvoir revenir exactement à l'état d'avant.

**Why this priority**: C'est le moment le plus risqué, et le seul où la copie du jour ne suffit pas.

**Independent Test**: Saisir une transaction, installer une version qui change la base, puis restaurer la copie faite
juste avant : la transaction y est.

**Acceptance Scenarios**:

1. **Given** une nouvelle version qui change la base, **When** elle démarre, **Then** une copie complète est faite avant
   le premier changement, même si celle du jour existe déjà.
2. **Given** une nouvelle version qui ne change pas la base, **When** elle démarre, **Then** aucune copie
   supplémentaire n'est faite.
3. **Given** une copie impossible (dossier absent, disque plein), **When** la nouvelle version démarre, **Then** la base
   n'est pas modifiée, l'application ne démarre pas et la raison est écrite dans le journal du serveur.
4. **Given** un changement de la base qui échoue, **When** le responsable suit la documentation, **Then** il retrouve
   l'ancienne version et les données d'avant.

### User Story 2 - Savoir que les copies se restaurent (Priority: P1)

En tant que responsable, je veux que la dernière copie soit restaurée à l'essai chaque semaine, afin de ne pas découvrir
qu'elle est inutilisable le jour où j'en ai besoin.

**Why this priority**: Une copie jamais restaurée n'est qu'un espoir.

**Independent Test**: Lancer l'essai sur une bonne copie, puis sur une copie tronquée : le premier réussit, le second
crée un incident, et la vraie base est intacte dans les deux cas.

**Acceptance Scenarios**:

1. **Given** une copie récente, **When** l'essai hebdomadaire a lieu, **Then** elle est restaurée à part, son contenu est
   comparé à ce qui a été noté lors de la copie, puis l'essai est effacé.
2. **Given** une copie illisible ou incomplète, **When** l'essai a lieu, **Then** le responsable est prévenu (031) avec le
   nom de la copie.
3. **Given** un essai en cours, **When** un membre utilise Finéa, **Then** ses données et ses saisies ne sont pas
   touchées.
4. **Given** une copie choisie, **When** le responsable lance l'essai à la main, **Then** il obtient le résultat, réussi ou
   non, avec sa raison.

### User Story 3 - Être prévenu quand les copies s'arrêtent (Priority: P2)

En tant que responsable, je veux être prévenu si la dernière copie est trop ancienne, quelle qu'en soit la cause, afin
de ne pas compter sur des copies qui n'existent plus.

**Why this priority**: Un échec prévient déjà (031), mais pas une copie qui n'a jamais été tentée, ni un e-mail d'alerte
qui ne part pas.

**Independent Test**: Retirer les copies de moins de 36 heures, et constater que l'adresse de surveillance le signale.

**Acceptance Scenarios**:

1. **Given** une dernière copie de plus de 36 heures, **Then** le responsable est prévenu une fois par jour au plus.
2. **Given** un service de surveillance extérieur, **When** il interroge l'adresse prévue, **Then** il apprend si les
   copies sont à jour, sans date, ni nom de fichier, ni message technique.
3. **Given** des copies en retard, **Then** l'application reste considérée comme disponible et continue de servir les
   membres.

### User Story 4 - Des copies illisibles pour les autres (Priority: P3)

En tant que responsable, je veux pouvoir chiffrer les copies, afin de les déposer dans un dossier synchronisé sans y
exposer les finances des foyers.

**Why this priority**: Utile seulement si l'outil qui emporte les copies ne les chiffre pas déjà.

**Independent Test**: Choisir une clé, faire une copie, constater qu'elle ne s'ouvre pas sans la clé et se restaure avec.

**Acceptance Scenarios**:

1. **Given** une clé choisie, **When** une copie est faite, **Then** elle ne peut être restaurée qu'avec cette clé, et
   aucune version en clair n'est écrite dans le dossier, même un instant.
2. **Given** aucune clé, **Then** les copies restent comme aujourd'hui, et rien ne change pour le responsable.
3. **Given** d'anciennes copies en clair, **When** une clé est choisie, **Then** elles restent restaurables.

### Edge Cases

- Première installation, base vide : aucune copie avant la création de la base.
- Aucun dossier de copies configuré : une mise à jour qui change la base est refusée en ligne, sauf si le responsable
  l'accepte explicitement. Rien ne change pour une installation de développement.
- Redémarrages en boucle après un échec : la copie faite avant la première tentative n'est ni remplacée, ni supprimée.
- Pas assez de place pour l'essai de restauration : l'essai n'a pas lieu et le responsable est prévenu ; les copies
  quotidiennes continuent.
- Serveur arrêté pendant un essai : le reste de cet essai est effacé au suivant.
- Clé perdue : les copies chiffrées sont perdues. La documentation le dit avant de proposer le chiffrement.
- Clé remplacée : les copies plus anciennes demandent l'ancienne. L'essai porte toujours sur la plus récente.
- Serveur éteint : l'application ne peut prévenir de rien, c'est le rôle du service de surveillance (028).

## Requirements *(mandatory)*

### Functional Requirements

**Avant une mise à jour**

- **FR-001**: Une copie complète DOIT être terminée avant tout changement de la structure d'une base qui contient des
  données.
- **FR-002**: Si cette copie échoue, la base NE DOIT PAS être modifiée et la nouvelle version NE DOIT PAS démarrer, sauf si le
  responsable a demandé, par un réglage, de continuer sans copie.
- **FR-003**: Cette copie DOIT porter dans son nom sa date, son heure et la version de la base qu'elle contient.
- **FR-004**: Les 5 dernières copies d'avant mise à jour DOIVENT être gardées, en plus des 30 quotidiennes (027), sans que
  les unes fassent disparaître les autres.
- **FR-005**: La documentation DOIT décrire le retour à la version et aux données d'avant, étape par étape.

**Essai de restauration**

- **FR-006**: La copie la plus récente DOIT être restaurée à l'essai au moins une fois tous les 7 jours, et à la demande
  du responsable.
- **FR-007**: L'essai NE DOIT ni lire, ni modifier, ni bloquer les données réelles, et NE DOIT laisser aucune trace une
  fois terminé.
- **FR-008**: Chaque copie DOIT être accompagnée de ce qu'elle doit contenir au même instant : le nombre d'éléments de
  chaque sorte et le total des montants de chaque foyer. L'essai n'est réussi que si tout est identique.
- **FR-009**: Un essai raté, ou impossible, de la dernière copie DOIT prévenir le responsable (031), sans montant ni nom de
  foyer. Essayer à la main une copie plus ancienne ne change ni cet avis ni le dernier résultat (FR-010, FR-012).
- **FR-010**: La date et le résultat du dernier essai DOIVENT être consultables par le responsable sur le serveur.

**Surveillance**

- **FR-011**: Une dernière copie de plus de 36 heures DOIT prévenir le responsable, une fois par 24 heures au plus.
- **FR-012**: Une adresse DOIT dire si les copies sont à jour et si le dernier essai a réussi, séparément de l'état de
  l'application (028), sans autre détail.
- **FR-013**: Un retard des copies NE DOIT PAS rendre l'application indisponible.

**Chiffrement**

- **FR-014**: Le responsable DOIT pouvoir choisir une clé qui chiffre toutes les copies suivantes de la base.
- **FR-015**: Avec une clé, aucune donnée en clair NE DOIT être écrite dans le dossier des copies, y compris ce qui
  accompagne la copie (FR-008).
- **FR-016**: La clé NE DOIT figurer ni dans les copies, ni dans les journaux, ni dans la commande lancée.

### Key Entities

- **Copie** : la base entière à un instant ; quotidienne ou d'avant mise à jour, chiffrée ou non, avec la version de la
  base et son contenu attendu.
- **Essai de restauration** : la copie essayée, la date, le résultat et la raison d'un échec.

## Success Criteria *(mandatory)*

- **SC-001**: Une mise à jour ratée ne fait perdre aucune transaction saisie avant elle.
- **SC-002**: En suivant la documentation, le responsable revient à l'état d'avant en moins de 15 minutes.
- **SC-003**: Une copie inutilisable est signalée en 8 jours au plus.
- **SC-004**: L'arrêt des copies est signalé en 37 heures au plus, tant que le serveur tourne.
- **SC-005**: Une mise à jour qui ne change pas la base ne dure pas plus longtemps qu'aujourd'hui.

## Assumptions

- La clé se trouve sur le serveur, qui fait et essaie les copies : le chiffrement protège une copie qui en est sortie, pas
  un serveur dont on aurait pris le contrôle.
- Finéa ne sait pas si les copies ont bien quitté le serveur : l'outil qui les emporte doit le signaler lui-même.
- L'essai demande, le temps de sa durée, autant de place que la base ; le quota de justificatifs (045) la contient.
- À la livraison, cette spec modifie 027 (chiffrement, copies gardées) et 028 (FR-005), qui recevront une clarification.
- Hors périmètre : restauration depuis l'application, restauration d'un seul foyer, copie continue, mise à jour sans
  coupure, chiffrement de la base elle-même.
