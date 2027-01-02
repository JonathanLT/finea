# Feature Specification: Accès et quotas

**Feature Branch**: `045-access-and-quotas`

**Created**: 2026-12-30

**Status**: Draft

**Input**: User description: "Accès et quotas : inscriptions, invitations et stockage limités." Finéa est en ligne, et
toute personne qui a un compte Google peut y créer un compte et un foyer, envoyer des invitations sans limite depuis
l'adresse e-mail du responsable, et remplir le disque du serveur avec des justificatifs.

## Clarifications

### Session 2026-12-30

Choix par défaut, faute de précision dans la demande :

- Q: Qui peut créer un compte ? → A: Une personne invitée dans un foyer, ou dont l'adresse figure dans une liste que
  le responsable de l'installation tient dans ses réglages. Il peut aussi choisir d'ouvrir l'inscription à tous.
- Q: Et les comptes qui existent déjà ? → A: Ils continuent d'entrer, qu'ils soient dans la liste ou non.
- Q: Une personne invitée peut-elle créer son propre foyer ? → A: Oui, comme aujourd'hui (001), dans la limite du
  nombre de foyers.
- Q: Pourquoi un quota de justificatifs si bas ? → A: Chaque copie quotidienne contient tous les justificatifs, et 30
  copies sont gardées (027) : 1 Go de justificatifs peut occuper une trentaine de Go.
- Q: Les limites sont-elles réglables ? → A: Celles du stockage oui, car elles dépendent du disque. Les autres sont
  fixes.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Choisir qui entre (Priority: P1)

En tant que responsable de l'installation, je veux que seules les personnes invitées ou que j'ai autorisées puissent
créer un compte, afin que mon serveur ne serve pas à des inconnus.

**Why this priority**: Tous les autres abus commencent par un compte.

**Independent Test**: Avec une liste d'une seule adresse, se connecter avec un compte Google inconnu, puis avec
l'adresse de la liste, puis par un lien d'invitation : seul le premier essai est refusé.

**Acceptance Scenarios**:

1. **Given** une adresse ni connue, ni autorisée, **When** la personne se connecte avec Google, **Then** aucun compte
   n'est créé, et la page de connexion dit que Finéa est sur invitation et d'ouvrir le lien reçu, si elle en a un.
2. **Given** une invitation valable, **When** la personne ouvre son lien et se connecte avec l'adresse invitée,
   **Then** son compte est créé et elle rejoint le foyer, sans figurer dans la liste.
3. **Given** une adresse de la liste, **When** la personne se connecte pour la première fois, **Then** son compte est
   créé et elle peut créer un foyer.
4. **Given** un compte existant absent de la liste, **When** la personne se connecte, **Then** rien ne change pour elle.
5. **Given** une installation en ligne sans aucun réglage, **Then** l'inscription est sur invitation seulement, et le
   serveur le signale à son démarrage.

### User Story 2 - Ne pas servir à envoyer du courrier indésirable (Priority: P1)

En tant que responsable, je veux que le nombre d'invitations soit limité, afin que mon adresse d'envoi ne soit ni
bloquée ni utilisée pour importuner quelqu'un.

**Why this priority**: Un blocage de l'adresse arrête aussi les alertes de tous les foyers.

**Independent Test**: Envoyer 10 invitations dans la journée et constater que la onzième est refusée, sans e-mail.

**Acceptance Scenarios**:

1. **Given** un administrateur qui a demandé 10 envois en 24 heures, **When** il en demande un autre, **Then** aucun
   e-mail ne part et un message lui dit quand réessayer.
2. **Given** une adresse à qui 3 invitations ont été envoyées en 24 heures, tous foyers confondus, **When** on
   l'invite encore, **Then** l'envoi est refusé.
3. **Given** une limite atteinte, **When** l'administrateur annule une invitation, ou que le serveur redémarre,
   **Then** la limite reste atteinte.

### User Story 3 - Ne pas remplir le disque (Priority: P2)

En tant que membre, je veux savoir quelle place prennent nos justificatifs, afin de ne pas découvrir la limite au
moment d'en joindre un.

**Why this priority**: Un disque plein arrête Finéa et les autres sites du serveur, mais il faut du temps pour y arriver
une fois l'accès limité.

**Independent Test**: Avec un quota de 5 Mo, joindre un fichier de 3 Mo, puis un autre de 3 Mo : le second est refusé, et
le premier reste lisible.

**Acceptance Scenarios**:

1. **Given** les paramètres du foyer, **When** un membre les ouvre, **Then** il lit la place occupée et la place
   permise.
2. **Given** un fichier qui ferait dépasser le quota du foyer, **When** on le joint, **Then** il est refusé, le message
   dit pourquoi et quoi faire, et la transaction ne change pas.
3. **Given** un justificatif de 4 Mo remplacé par un de 5 Mo, **Then** seul 1 Mo de plus est compté.
4. **Given** la limite de toute l'installation atteinte, **When** un membre joint un fichier, **Then** il est refusé
   avec un message qui invite à prévenir le responsable, et le responsable reçoit une alerte (031).

### User Story 4 - Résister à un usage anormal (Priority: P3)

En tant que responsable, je veux qu'un programme qui multiplie les demandes soit freiné, afin que Finéa reste
disponible pour les autres.

**Why this priority**: Une fois les inscriptions limitées, il ne reste que les visiteurs sans compte et les erreurs.

**Independent Test**: Envoyer des demandes en rafale depuis un compte, et constater qu'elles finissent refusées pendant
qu'un autre membre utilise l'application normalement.

**Acceptance Scenarios**:

1. **Given** un compte qui dépasse 600 demandes en une minute, **When** il continue, **Then** ses demandes sont refusées
   jusqu'à la minute suivante, et les autres comptes ne sont pas touchés, même derrière la même connexion internet.
2. **Given** une action en masse sur 1 000 transactions (043), **When** un membre la lance, **Then** elle va à son terme
   sans échec dû à cette limite.
3. **Given** une personne non connectée, **When** elle envoie un fichier volumineux, **Then** il est refusé sans être lu.

### Edge Cases

- Adresse de la liste écrite avec d'autres majuscules ou entourée d'espaces : reconnue.
- Adresse retirée de la liste : la personne garde son compte. Pour lui fermer l'accès, on la retire de son foyer (001).
- Invitation expirée ou annulée : elle ne donne plus le droit de créer un compte.
- Personne qui supprime son compte (025), puis revient : traitée comme une inconnue.
- Foyer déjà au-dessus de son quota à la livraison : rien n'est effacé, seuls les nouveaux fichiers sont refusés.
- Deux fichiers joints au même moment : le quota ne peut pas être dépassé.
- Saisies hors connexion envoyées en rafale (016) : une saisie freinée reste sur l'appareil et repart plus tard.
- Service de surveillance qui interroge l'état de l'application (028) : jamais freiné.

## Requirements *(mandatory)*

### Functional Requirements

**Inscriptions**

- **FR-001**: Un compte NE DOIT être créé que pour une personne qui accepte une invitation valable, ou dont l'adresse
  vérifiée par Google est autorisée par le responsable.
- **FR-002**: Le responsable DOIT pouvoir autoriser des adresses précises, ou ouvrir l'inscription à tous, par un
  réglage de l'installation.
- **FR-003**: Sans ce réglage, une installation en ligne DOIT n'accepter que les invitations et le signaler à son
  démarrage. Une installation de développement reste ouverte.
- **FR-004**: Un compte existant DOIT pouvoir se connecter quel que soit ce réglage.
- **FR-005**: Un refus NE DOIT créer aucune donnée sur la personne, et NE DOIT PAS révéler qui est autorisé ou invité.
- **FR-006**: Un membre NE DOIT PAS pouvoir créer un foyer s'il en administre déjà 5.

**Invitations**

- **FR-007**: Un membre NE DOIT PAS pouvoir demander plus de 10 envois d'invitation par 24 heures, renvois compris, tous
  foyers confondus. Un e-mail qui n'a pas pu partir ne compte pas, ni ici ni pour FR-008.
- **FR-008**: Une même adresse NE DOIT PAS recevoir plus de 3 invitations par 24 heures, tous foyers confondus.
- **FR-009**: Ces deux comptes DOIVENT survivre à un redémarrage, à l'annulation d'une invitation et à la suppression du
  foyer.
- **FR-010**: Un envoi refusé NE DOIT ni envoyer d'e-mail, ni changer l'invitation en cours, ni entrer au journal
  d'activité.

**Stockage**

- **FR-011**: Les justificatifs d'un foyer NE DOIVENT PAS dépasser 200 Mo, et ceux de l'installation 1 Go. Le
  responsable DOIT pouvoir changer ces deux valeurs.
- **FR-012**: La place occupée et la place permise DOIVENT être visibles par tout membre dans les paramètres du foyer,
  avec un avertissement écrit à partir de 80 %.
- **FR-013**: Un refus NE DOIT effacer ni remplacer aucun justificatif existant.
- **FR-014**: L'atteinte de la limite de l'installation DOIT prévenir le responsable comme un incident (031).

**Demandes**

- **FR-015**: Au-delà de 600 demandes par minute, celles d'un même compte DOIVENT être refusées jusqu'à la minute
  suivante. La même limite vaut par connexion internet pour les personnes non connectées.
- **FR-016**: Les actions normales de l'application, y compris en masse, NE DOIVENT PAS échouer à cause de cette limite.
- **FR-017**: Le contenu d'un envoi volumineux NE DOIT être lu que pour un membre du foyer concerné.

**Messages**

- **FR-018**: Chaque refus DOIT dire, dans la langue du lecteur et sans le culpabiliser, ce qui se passe et quoi faire.

### Key Entities

- **Autorisation d'inscription** : les adresses que le responsable accepte, ou « tous ». Réglage de l'installation,
  invisible des membres.
- **Envoi d'invitation** : qui l'a demandé, à quelle adresse et quand ; oublié une fois les 24 heures passées.
- **Quota de stockage** : place permise, pour un foyer et pour l'installation, comparée au total des justificatifs.

## Success Criteria *(mandatory)*

- **SC-001**: Sur 20 connexions avec des comptes ni invités, ni autorisés, aucune ne crée de compte.
- **SC-002**: Aucun membre actuel ne perd son accès ni un justificatif à la livraison.
- **SC-003**: Un compte malveillant ne peut faire partir plus de 10 e-mails d'invitation par jour.
- **SC-004**: La place prise par les justificatifs ne dépasse jamais la limite de l'installation, même avec des envois
  simultanés.
- **SC-005**: Une personne invitée rejoint son foyer avec autant de gestes qu'aujourd'hui.

## Assumptions

- Le mode « test » de Google peut déjà filtrer les connexions ; Finéa ne s'y fie pas, car il dépend d'un réglage
  extérieur.
- Le responsable modifie ses réglages sur le serveur : pas d'écran d'administration.
- À la livraison, cette spec modifie 001 (création de foyer, FR-002), 010 (FR-005) et 015 (taille des justificatifs), qui
  recevront une clarification.
- Hors périmètre : bannir un compte, limiter le nombre de transactions, déplacer les justificatifs hors de la base,
  vérification anti-robot, protection contre une attaque distribuée.
