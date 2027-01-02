/** Every French text of the server; the other languages must have the same keys. */
const messages = {
  "Ce fichier n'est pas accepté. Choisissez une photo JPEG ou PNG, ou un PDF.":
    "This file is not accepted. Choose a JPEG or PNG photo, or a PDF.",
  "Cette transaction n'a pas de justificatif.": "This transaction has no receipt.",
  Logement: "Housing",
  Alimentation: "Food",
  Transport: "Transport",
  Loisirs: "Leisure",
  Santé: "Health",
  Abonnements: "Subscriptions",
  Shopping: "Shopping",
  Épargne: "Savings",
  Autres: "Other",
  Salaire: "Salary",
  "Autres revenus": "Other income",
  Dépense: "Expense",
  Revenu: "Income",
  Dépenses: "Expenses",
  Revenus: "Income",
  "Toutes les semaines": "Every week",
  "Tous les mois": "Every month",
  "Tous les ans": "Every year",
  Date: "Date",
  Type: "Type",
  Catégorie: "Category",
  Montant: "Amount",
  Libellé: "Description",
  "Objectif d'épargne": "Savings goal",
  "Saisie par": "Recorded by",
  Fréquence: "Frequency",
  "Première échéance": "First due date",
  "Date de fin": "End date",
  Statut: "Status",
  Active: "Active",
  Désactivée: "Paused",
  Terminée: "Ended",
  "Montant cible": "Target amount",
  "Date cible": "Target date",
  "Montant épargné": "Amount saved",
  Versement: "Deposit",
  Retrait: "Withdrawal",
  Courses: "Groceries",
  Vacances: "Holidays",
  "Votre solde estimé en fin de mois sera négatif de {amount}.":
    "Your estimated balance at the end of the month will be {amount} below zero.",
  "La catégorie {category} dépasse son budget du mois de {amount}.":
    "{category} is {amount} over its budget for this month.",
  "La catégorie {category} approche de son budget du mois : il reste {amount}.":
    "{category} is close to its budget for this month: {amount} left.",
  "Le prélèvement « {name} » du {date} mettra le foyer à découvert de {amount}.":
    "The payment “{name}” on {date} will leave the household {amount} overdrawn.",
  "{foyer} : un point mérite votre attention|{foyer} : {count} points méritent votre attention":
    "{foyer}: one thing needs your attention|{foyer}: {count} things need your attention",
  "{foyer} : vos échéances de la semaine": "{foyer}: what is due this week",
  "{foyer} : votre bilan de {month}": "{foyer}: your summary for {month}",
  "Voici ce qui est prévu dans les 7 prochains jours.":
    "Here is what is planned for the next 7 days.",
  "Solde à la fin du mois": "Balance at the end of the month",
  "Vos plus grosses dépenses :": "Your biggest expenses:",
  "Voir le tableau de bord": "View the dashboard",
  "Voir les récurrences": "View recurring transactions",
  "Vous recevez cet e-mail parce que vous l'avez demandé dans vos paramètres.":
    "You are receiving this email because you asked for it in your settings.",
  "Modifier mes notifications": "Change my notifications",
  "Les e-mails de Finéa vous parviennent bien": "Finéa's emails are reaching you",
  "Vous recevrez à cette adresse les notifications que vous avez choisies.":
    "You will receive the notifications you have chosen at this address.",
  "Ouvrir Finéa": "Open Finéa",
  "{email} vous invite à participer au foyer {foyer}":
    "{email} invites you to join the {foyer} household",
  "{name} vous invite à suivre ensemble le budget du foyer « {foyer} ».":
    "{name} invites you to follow the budget of the “{foyer}” household together.",
  "Ce lien expire dans 7 jours.": "This link expires in 7 days.",
  "Rejoindre le foyer": "Join the household",
  "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes.":
    "The email could not be sent. Try again in a few minutes.",
  "Une erreur est survenue de notre côté. Veuillez réessayer dans un instant.":
    "Something went wrong on our side. Please try again in a moment.",
  "Trop de tentatives. Patientez 15 minutes avant de réessayer.":
    "Too many attempts. Wait 15 minutes before trying again.",
  "Cette requête n'a pas pu être lue.": "This request could not be read.",
  "Ce fichier est trop volumineux.": "This file is too large.",
  "Veuillez remplir tous les champs obligatoires.": "Please fill in all the required fields.",
  "Certaines informations ne sont pas valides. Vérifiez votre saisie.":
    "Some of the information is not valid. Check what you entered.",
  "Cette adresse email n'est pas valide.": "This email address is not valid.",
  "Cette date n'est pas valide.": "This date is not valid.",
  "Cette date n'est pas valide. Vérifiez l'année saisie.":
    "This date is not valid. Check the year you entered.",
  "Le montant doit être supérieur à zéro.": "The amount must be greater than zero.",
  "Ce montant est trop élevé.": "This amount is too high.",
  "Cette catégorie ne correspond pas au type choisi.":
    "This category does not match the chosen type.",
  "Cette devise n'est pas prise en charge.": "This currency is not supported.",
  "Veuillez vous connecter pour continuer.": "Please sign in to continue.",
  "La connexion avec Google a échoué.": "Signing in with Google failed.",
  "Cette action est réservée aux administrateurs du foyer.":
    "Only the household's administrators can do this.",
  "Vous ne faites pas partie de ce foyer.": "You are not a member of this household.",
  "Seul un administrateur du foyer peut le supprimer.":
    "Only an administrator can delete the household.",
  "Ce foyer compte encore d'autres membres. Ils doivent le quitter ou en être retirés avant sa suppression.":
    "This household still has other members. They must leave it or be removed before it can be deleted.",
  "Vous êtes le seul membre de ce foyer. Vous pouvez le supprimer plutôt que le quitter.":
    "You are the only member of this household. You can delete it instead of leaving it.",
  "Vous êtes le seul administrateur de ce foyer. Nommez un autre administrateur avant de le quitter.":
    "You are the only administrator of this household. Appoint another one before leaving it.",
  "Pour partir, utilisez le bouton Quitter le foyer.":
    "To leave, use the Leave the household button.",
  "Cette personne ne fait pas partie de ce foyer.":
    "This person is not a member of this household.",
  "Vous ne pouvez pas modifier votre propre rôle.": "You cannot change your own role.",
  "Cette personne fait déjà partie du foyer.": "This person is already a member of the household.",
  "Cette invitation est introuvable.": "This invitation cannot be found.",
  "Cette invitation est introuvable. Vérifiez le lien reçu par email.":
    "This invitation cannot be found. Check the link you received by email.",
  "Cette invitation n'est plus valable. Si besoin, demandez-en une nouvelle à un administrateur du foyer.":
    "This invitation is no longer valid. If needed, ask one of the household's administrators for a new one.",
  "Cette invitation a été envoyée à {email}. Connectez-vous avec ce compte Google.":
    "This invitation was sent to {email}. Sign in with that Google account.",
  "Vous faites déjà partie de ce foyer.": "You are already a member of this household.",
  "Cette transaction est introuvable dans ce foyer.":
    "This transaction cannot be found in this household.",
  "Cette transaction a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "This transaction has been changed in the meantime. Reload the page, then try again.",
  "Cette récurrence est introuvable dans ce foyer.":
    "This recurring transaction cannot be found in this household.",
  "Cette récurrence a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "This recurring transaction has been changed in the meantime. Reload the page, then try again.",
  "La date de fin ne peut pas précéder la première échéance.":
    "The end date cannot be before the first due date.",
  "Cet objectif d'épargne est introuvable dans ce foyer.":
    "This savings goal cannot be found in this household.",
  "Le retrait ne peut pas dépasser le montant déjà épargné pour cet objectif.":
    "The withdrawal cannot exceed the amount already saved for this goal.",
  "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez.":
    "This savings goal has been changed in the meantime. Reload the page, then try again.",
  "Cet objectif est le destinataire par défaut des virements d'épargne. Désignez-en un autre, ou retirez cette désignation, avant de le supprimer.":
    "This goal receives savings transfers by default. Choose another one, or remove this setting, before deleting it.",
  "Ce fichier dépasse la taille maximale autorisée de 10 Mo.":
    "This file is larger than the 10 MB limit.",
  "Le fichier n'a pas pu être lu comme un CSV valide.":
    "The file could not be read as a valid CSV.",
  "Ce fichier n'a pas pu être lu : la ligne {line} n'a pas le même nombre de colonnes que les autres, ou un guillemet n'y est pas fermé.":
    "This file could not be read: line {line} does not have the same number of columns as the others, or a quotation mark is not closed.",
  "Il manque des colonnes dans ce fichier : {columns}.":
    "Some columns are missing from this file: {columns}.",
  "Il manque une valeur sur cette ligne.": "A value is missing on this line.",
  "Le type « {text} » est inconnu. Indiquez Dépense ou Revenu.":
    "The type “{text}” is unknown. Enter Expense or Income.",
  "La catégorie « {text} » est inconnue.": "The category “{text}” is unknown.",
  "Le montant « {text} » est illisible. Écrivez-le comme ceci : 1234,50.":
    "The amount “{text}” cannot be read. Write it like this: 1234.50.",
  "La date « {text} » est illisible. Écrivez-la comme ceci : 31/12/2026.":
    "The date “{text}” cannot be read. Write it like this: 31/12/2026.",
  "Une transaction identique existe déjà.": "An identical transaction already exists.",
  "Rien ne distingue les dépenses des revenus dans ce fichier : tous ses montants sont positifs. Mettez un signe moins devant les dépenses, ou ajoutez une colonne Type (Dépense ou Revenu).":
    "Nothing tells expenses from income in this file: all its amounts are positive. Put a minus sign before the expenses, or add a Type column (Expense or Income).",
  "Montant en {other}, alors que votre foyer compte en {currency}.":
    "Amount in {other}, but your household counts in {currency}.",
  "« {label} », {amount}, est déjà enregistrée au {date} sous « {note} ».":
    "“{label}”, {amount}, is already recorded on {date} as “{note}”.",
  "« {label} », {amount}, est déjà prévue au {date} sous « {note} ».":
    "“{label}”, {amount}, is already planned for {date} as “{note}”.",
  "Cette opération n'est pas passée sur le compte : elle est marquée « {state} ».":
    "This transaction did not go through on the account: it is marked “{state}”.",
  "Vous êtes le seul administrateur du foyer « {name} ». Nommez-y d'abord un autre administrateur.":
    "You are the only administrator of the “{name}” household. Appoint another one first.",
  "Cet import n'existe pas.": "This import does not exist.",
  "Cet import a déjà été annulé.": "This import has already been undone.",
  "Avec vos dépenses habituelles, votre solde pourrait être négatif de {amount} en fin de mois.":
    "With your usual spending, your balance could be {amount} below zero at the end of the month.",
  "Cette catégorie existe déjà.": "This category already exists.",
  "Cette catégorie est introuvable dans ce foyer.":
    "This category cannot be found in this household.",
  "Cette catégorie ne peut pas avoir de budget.": "This category cannot have a budget.",
  "Compte principal": "Main account",
  Virement: "Transfer",
  Compte: "Account",
  "Vers le compte": "To account",
  "Ce compte est introuvable dans ce foyer.": "This account cannot be found in this household.",
  "Choisissez deux comptes différents.": "Choose two different accounts.",
  "Un compte d'épargne ne reçoit que des virements.": "A savings account only takes transfers.",
  "Ce compte existe déjà.": "This account already exists.",
  "Une récurrence active utilise encore ce compte.":
    "An active recurring transaction still uses this account.",
  "Ce compte n'est pas vide : mettez d'abord son solde à zéro.":
    "This account is not empty: first set its balance to zero.",
  "Le compte « {text} » est inconnu.": "The account “{text}” is unknown.",
  "Cette échéance n'est plus la prochaine. Rechargez la page, puis réessayez.":
    "This occurrence is no longer the next one. Reload the page, then try again.",
  "Les notifications de Finéa arrivent bien sur cet appareil":
    "Finéa's notifications reach this device",
  "Vous administrez déjà 5 foyers. Pour en créer un autre, supprimez-en un, ou quittez-le après y avoir nommé un autre administrateur.":
    "You already administer 5 households. To create another, delete one, or leave it after naming another administrator.",
  "Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heure.|Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heures.":
    "You have sent many invitations today. You can send more in {count} hour.|You have sent many invitations today. You can send more in {count} hours.",
  "Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heure.|Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heures.":
    "This person has already received several invitations. Ask them to check their spam folder, or try again in {count} hour.|This person has already received several invitations. Ask them to check their spam folder, or try again in {count} hours.",
  "Les justificatifs de votre foyer prennent toute la place prévue. Supprimez-en d'anciens, ou joignez un fichier plus léger.":
    "Your household's receipts take up all the space provided. Delete old ones, or attach a smaller file.",
  "Finéa n'a plus de place pour les justificatifs. Prévenez la personne qui gère le serveur.":
    "Finéa has no more room for receipts. Tell the person who runs the server.",
  "Finéa reçoit trop de demandes de votre part. Réessayez dans une minute.":
    "Finéa is receiving too many requests from you. Try again in a minute.",
  "Le seuil d'alerte ne peut pas être négatif.": "The alert threshold cannot be negative.",
  "Votre solde est négatif aujourd'hui, et devrait descendre à {amount} le {date}.":
    "Your balance is negative today, and should go down to {amount} on {date}.",
  "Votre solde est négatif aujourd'hui : {amount}.": "Your balance is negative today: {amount}.",
  "Votre solde devrait passer sous zéro le {first}, et descendre à {amount} le {date}.":
    "Your balance should go below zero on {first}, and down to {amount} on {date}.",
  "Votre solde devrait descendre à {amount} le {date}.":
    "Your balance should go down to {amount} on {date}.",
  "Avec vos dépenses habituelles, votre solde pourrait descendre à {amount} le {date}.":
    "With your usual spending, your balance could go down to {amount} on {date}.",
  "Votre solde devrait descendre à {amount} le {date}, sous le seuil de {threshold} que vous avez choisi.":
    "Your balance should go down to {amount} on {date}, below the {threshold} threshold you chose.",
  "Votre solde est de {amount} aujourd'hui, sous le seuil de {threshold} que vous avez choisi.":
    "Your balance is {amount} today, below the {threshold} threshold you chose."
};
export default messages;
