import type en from "./en.js";

const messages: Record<keyof typeof en, string> = {
  "Ce fichier n'est pas accepté. Choisissez une photo JPEG ou PNG, ou un PDF.":
    "Diese Datei wird nicht akzeptiert. Wählen Sie ein Foto (JPEG oder PNG) oder ein PDF.",
  "Cette transaction n'a pas de justificatif.": "Zu dieser Buchung gibt es keinen Beleg.",
  Logement: "Wohnen",
  Alimentation: "Lebensmittel",
  Transport: "Mobilität",
  Loisirs: "Freizeit",
  Santé: "Gesundheit",
  Abonnements: "Abos",
  Shopping: "Shopping",
  Épargne: "Sparen",
  Autres: "Sonstiges",
  Salaire: "Gehalt",
  "Autres revenus": "Sonstige Einnahmen",
  Dépense: "Ausgabe",
  Revenu: "Einnahme",
  Dépenses: "Ausgaben",
  Revenus: "Einnahmen",
  "Toutes les semaines": "Jede Woche",
  "Tous les mois": "Jeden Monat",
  "Tous les ans": "Jedes Jahr",
  Date: "Datum",
  Type: "Art",
  Catégorie: "Kategorie",
  Montant: "Betrag",
  Libellé: "Bezeichnung",
  "Objectif d'épargne": "Sparziel",
  "Saisie par": "Erfasst von",
  Fréquence: "Häufigkeit",
  "Première échéance": "Erste Fälligkeit",
  "Date de fin": "Enddatum",
  Statut: "Status",
  Active: "Aktiv",
  Désactivée: "Pausiert",
  Terminée: "Beendet",
  "Montant cible": "Zielbetrag",
  "Date cible": "Zieldatum",
  "Montant épargné": "Gesparter Betrag",
  Versement: "Einzahlung",
  Retrait: "Entnahme",
  Courses: "Einkauf",
  Vacances: "Urlaub",
  "Votre solde estimé en fin de mois sera négatif de {amount}.":
    "Ihr geschätzter Saldo am Monatsende liegt {amount} im Minus.",
  "La catégorie {category} dépasse son budget du mois de {amount}.":
    "Die Kategorie {category} liegt {amount} über ihrem Monatsbudget.",
  "La catégorie {category} approche de son budget du mois : il reste {amount}.":
    "Die Kategorie {category} nähert sich ihrem Monatsbudget: Es bleiben {amount}.",
  "Le prélèvement « {name} » du {date} mettra le foyer à découvert de {amount}.":
    "Die Abbuchung „{name}“ am {date} bringt den Haushalt {amount} ins Minus.",
  "{foyer} : un point mérite votre attention|{foyer} : {count} points méritent votre attention":
    "{foyer}: ein Punkt braucht Ihre Aufmerksamkeit|{foyer}: {count} Punkte brauchen Ihre Aufmerksamkeit",
  "{foyer} : vos échéances de la semaine": "{foyer}: Ihre Fälligkeiten der Woche",
  "{foyer} : votre bilan de {month}": "{foyer}: Ihre Bilanz für {month}",
  "Voici ce qui est prévu dans les 7 prochains jours.":
    "Das ist für die nächsten 7 Tage vorgesehen.",
  "Solde à la fin du mois": "Saldo am Monatsende",
  "Vos plus grosses dépenses :": "Ihre größten Ausgaben:",
  "Voir le tableau de bord": "Zur Übersicht",
  "Voir les récurrences": "Wiederkehrende Buchungen ansehen",
  "Vous recevez cet e-mail parce que vous l'avez demandé dans vos paramètres.":
    "Sie erhalten diese E-Mail, weil Sie sie in Ihren Einstellungen aktiviert haben.",
  "Modifier mes notifications": "Meine Benachrichtigungen ändern",
  "Les e-mails de Finéa vous parviennent bien": "Die E-Mails von Finéa kommen bei Ihnen an",
  "Vous recevrez à cette adresse les notifications que vous avez choisies.":
    "An diese Adresse erhalten Sie die Benachrichtigungen, die Sie ausgewählt haben.",
  "Ouvrir Finéa": "Finéa öffnen",
  "{email} vous invite à participer au foyer {foyer}":
    "{email} lädt Sie in den Haushalt {foyer} ein",
  "{name} vous invite à suivre ensemble le budget du foyer « {foyer} ».":
    "{name} lädt Sie ein, das Budget des Haushalts „{foyer}“ gemeinsam zu verfolgen.",
  "Ce lien expire dans 7 jours.": "Dieser Link läuft in 7 Tagen ab.",
  "Rejoindre le foyer": "Dem Haushalt beitreten",
  "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes.":
    "Die E-Mail konnte nicht gesendet werden. Versuchen Sie es in einigen Minuten erneut.",
  "Une erreur est survenue de notre côté. Veuillez réessayer dans un instant.":
    "Bei uns ist ein Fehler aufgetreten. Bitte versuchen Sie es gleich noch einmal.",
  "Trop de tentatives. Patientez 15 minutes avant de réessayer.":
    "Zu viele Versuche. Warten Sie 15 Minuten, bevor Sie es erneut versuchen.",
  "Cette requête n'a pas pu être lue.": "Diese Anfrage konnte nicht gelesen werden.",
  "Ce fichier est trop volumineux.": "Diese Datei ist zu groß.",
  "Veuillez remplir tous les champs obligatoires.": "Bitte füllen Sie alle Pflichtfelder aus.",
  "Certaines informations ne sont pas valides. Vérifiez votre saisie.":
    "Einige Angaben sind ungültig. Überprüfen Sie Ihre Eingabe.",
  "Cette adresse email n'est pas valide.": "Diese E-Mail-Adresse ist ungültig.",
  "Cette date n'est pas valide.": "Dieses Datum ist ungültig.",
  "Cette date n'est pas valide. Vérifiez l'année saisie.":
    "Dieses Datum ist ungültig. Überprüfen Sie das eingegebene Jahr.",
  "Le montant doit être supérieur à zéro.": "Der Betrag muss größer als null sein.",
  "Ce montant est trop élevé.": "Dieser Betrag ist zu hoch.",
  "Cette catégorie ne correspond pas au type choisi.":
    "Diese Kategorie passt nicht zur gewählten Art.",
  "Cette devise n'est pas prise en charge.": "Diese Währung wird nicht unterstützt.",
  "Veuillez vous connecter pour continuer.": "Bitte melden Sie sich an, um fortzufahren.",
  "La connexion avec Google a échoué.": "Die Anmeldung mit Google ist fehlgeschlagen.",
  "Cette action est réservée aux administrateurs du foyer.":
    "Das können nur die Administratoren des Haushalts.",
  "Vous ne faites pas partie de ce foyer.": "Sie gehören nicht zu diesem Haushalt.",
  "Seul un administrateur du foyer peut le supprimer.":
    "Nur ein Administrator kann den Haushalt löschen.",
  "Ce foyer compte encore d'autres membres. Ils doivent le quitter ou en être retirés avant sa suppression.":
    "Dieser Haushalt hat noch andere Mitglieder. Sie müssen ihn verlassen oder entfernt werden, bevor er gelöscht werden kann.",
  "Vous êtes le seul membre de ce foyer. Vous pouvez le supprimer plutôt que le quitter.":
    "Sie sind das einzige Mitglied dieses Haushalts. Sie können ihn löschen, statt ihn zu verlassen.",
  "Vous êtes le seul administrateur de ce foyer. Nommez un autre administrateur avant de le quitter.":
    "Sie sind der einzige Administrator dieses Haushalts. Ernennen Sie einen weiteren, bevor Sie ihn verlassen.",
  "Pour partir, utilisez le bouton Quitter le foyer.":
    "Um zu gehen, verwenden Sie die Schaltfläche „Haushalt verlassen“.",
  "Cette personne ne fait pas partie de ce foyer.": "Diese Person gehört nicht zu diesem Haushalt.",
  "Vous ne pouvez pas modifier votre propre rôle.": "Sie können Ihre eigene Rolle nicht ändern.",
  "Cette personne fait déjà partie du foyer.": "Diese Person gehört bereits zum Haushalt.",
  "Cette invitation est introuvable.": "Diese Einladung wurde nicht gefunden.",
  "Cette invitation est introuvable. Vérifiez le lien reçu par email.":
    "Diese Einladung wurde nicht gefunden. Überprüfen Sie den Link aus der E-Mail.",
  "Cette invitation n'est plus valable. Si besoin, demandez-en une nouvelle à un administrateur du foyer.":
    "Diese Einladung ist nicht mehr gültig. Bitten Sie bei Bedarf einen Administrator des Haushalts um eine neue.",
  "Cette invitation a été envoyée à {email}. Connectez-vous avec ce compte Google.":
    "Diese Einladung wurde an {email} gesendet. Melden Sie sich mit diesem Google-Konto an.",
  "Vous faites déjà partie de ce foyer.": "Sie gehören bereits zu diesem Haushalt.",
  "Cette transaction est introuvable dans ce foyer.":
    "Diese Buchung wurde in diesem Haushalt nicht gefunden.",
  "Cette transaction a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Diese Buchung wurde inzwischen geändert. Laden Sie die Seite neu und versuchen Sie es erneut.",
  "Cette récurrence est introuvable dans ce foyer.":
    "Diese wiederkehrende Buchung wurde in diesem Haushalt nicht gefunden.",
  "Cette récurrence a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Diese wiederkehrende Buchung wurde inzwischen geändert. Laden Sie die Seite neu und versuchen Sie es erneut.",
  "La date de fin ne peut pas précéder la première échéance.":
    "Das Enddatum darf nicht vor der ersten Fälligkeit liegen.",
  "Cet objectif d'épargne est introuvable dans ce foyer.":
    "Dieses Sparziel wurde in diesem Haushalt nicht gefunden.",
  "Le retrait ne peut pas dépasser le montant déjà épargné pour cet objectif.":
    "Die Entnahme darf den für dieses Ziel bereits gesparten Betrag nicht übersteigen.",
  "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez.":
    "Dieses Sparziel wurde inzwischen geändert. Laden Sie die Seite neu und versuchen Sie es erneut.",
  "Cet objectif est le destinataire par défaut des virements d'épargne. Désignez-en un autre, ou retirez cette désignation, avant de le supprimer.":
    "Dieses Ziel erhält standardmäßig die Sparüberweisungen. Wählen Sie ein anderes oder entfernen Sie diese Einstellung, bevor Sie es löschen.",
  "Ce fichier dépasse la taille maximale autorisée de 10 Mo.":
    "Diese Datei überschreitet die zulässige Größe von 10 MB.",
  "Le fichier n'a pas pu être lu comme un CSV valide.":
    "Die Datei konnte nicht als gültige CSV-Datei gelesen werden.",
  "Ce fichier n'a pas pu être lu : la ligne {line} n'a pas le même nombre de colonnes que les autres, ou un guillemet n'y est pas fermé.":
    "Diese Datei konnte nicht gelesen werden: Zeile {line} hat nicht so viele Spalten wie die anderen, oder ein Anführungszeichen ist nicht geschlossen.",
  "Il manque des colonnes dans ce fichier : {columns}.":
    "In dieser Datei fehlen Spalten: {columns}.",
  "Il manque une valeur sur cette ligne.": "In dieser Zeile fehlt ein Wert.",
  "Le type « {text} » est inconnu. Indiquez Dépense ou Revenu.":
    "Die Art „{text}“ ist unbekannt. Geben Sie Ausgabe oder Einnahme an.",
  "La catégorie « {text} » est inconnue.": "Die Kategorie „{text}“ ist unbekannt.",
  "Le montant « {text} » est illisible. Écrivez-le comme ceci : 1234,50.":
    "Der Betrag „{text}“ ist nicht lesbar. Schreiben Sie ihn so: 1234,50.",
  "La date « {text} » est illisible. Écrivez-la comme ceci : 31/12/2026.":
    "Das Datum „{text}“ ist nicht lesbar. Schreiben Sie es so: 31.12.2026.",
  "Une transaction identique existe déjà.": "Eine identische Buchung ist bereits vorhanden.",
  "Rien ne distingue les dépenses des revenus dans ce fichier : tous ses montants sont positifs. Mettez un signe moins devant les dépenses, ou ajoutez une colonne Type (Dépense ou Revenu).":
    "Nichts unterscheidet in dieser Datei Ausgaben von Einnahmen: Alle Beträge sind positiv. Setzen Sie ein Minuszeichen vor die Ausgaben oder fügen Sie eine Spalte Art hinzu (Ausgabe oder Einnahme).",
  "Montant en {other}, alors que votre foyer compte en {currency}.":
    "Betrag in {other}, Ihr Haushalt rechnet aber in {currency}.",
  "« {label} », {amount}, est déjà enregistrée au {date} sous « {note} ».":
    "„{label}“, {amount}, ist am {date} bereits als „{note}“ erfasst.",
  "« {label} », {amount}, est déjà prévue au {date} sous « {note} ».":
    "„{label}“, {amount}, ist für den {date} bereits als „{note}“ vorgesehen.",
  "Cette opération n'est pas passée sur le compte : elle est marquée « {state} ».":
    "Dieser Umsatz wurde auf dem Konto nicht gebucht: Er ist mit „{state}“ gekennzeichnet.",
  "Vous êtes le seul administrateur du foyer « {name} ». Nommez-y d'abord un autre administrateur.":
    "Sie sind der einzige Administrator des Haushalts „{name}“. Ernennen Sie dort zuerst einen anderen.",
  "Cet import n'existe pas.": "Dieser Import existiert nicht.",
  "Cet import a déjà été annulé.": "Dieser Import wurde bereits rückgängig gemacht.",
  "Avec vos dépenses habituelles, votre solde pourrait être négatif de {amount} en fin de mois.":
    "Mit Ihren üblichen Ausgaben könnte Ihr Saldo am Monatsende {amount} im Minus liegen.",
  "Cette catégorie existe déjà.": "Diese Kategorie gibt es bereits.",
  "Cette catégorie est introuvable dans ce foyer.":
    "Diese Kategorie wurde in diesem Haushalt nicht gefunden.",
  "Cette catégorie ne peut pas avoir de budget.": "Diese Kategorie kann kein Budget haben.",
  "Compte principal": "Hauptkonto",
  Virement: "Überweisung",
  Compte: "Konto",
  "Vers le compte": "Auf das Konto",
  "Ce compte est introuvable dans ce foyer.":
    "Dieses Konto wurde in diesem Haushalt nicht gefunden.",
  "Choisissez deux comptes différents.": "Wählen Sie zwei verschiedene Konten.",
  "Un compte d'épargne ne reçoit que des virements.": "Ein Sparkonto nimmt nur Überweisungen auf.",
  "Ce compte existe déjà.": "Dieses Konto gibt es bereits.",
  "Une récurrence active utilise encore ce compte.":
    "Eine aktive wiederkehrende Buchung nutzt dieses Konto noch.",
  "Ce compte n'est pas vide : mettez d'abord son solde à zéro.":
    "Dieses Konto ist nicht leer: Setzen Sie zuerst seinen Saldo auf null.",
  "Le compte « {text} » est inconnu.": "Das Konto „{text}“ ist unbekannt.",
  "Cette échéance n'est plus la prochaine. Rechargez la page, puis réessayez.":
    "Dieser Termin ist nicht mehr der nächste. Laden Sie die Seite neu und versuchen Sie es dann erneut.",
  "Les notifications de Finéa arrivent bien sur cet appareil":
    "Die Benachrichtigungen von Finéa kommen auf diesem Gerät an",
  "Vous administrez déjà 5 foyers. Pour en créer un autre, supprimez-en un, ou quittez-le après y avoir nommé un autre administrateur.":
    "Sie verwalten bereits 5 Haushalte. Um einen weiteren zu erstellen, löschen Sie einen oder verlassen Sie ihn, nachdem Sie einen anderen Administrator ernannt haben.",
  "Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heure.|Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heures.":
    "Sie haben heute viele Einladungen verschickt. In {count} Stunde können Sie weitere senden.|Sie haben heute viele Einladungen verschickt. In {count} Stunden können Sie weitere senden.",
  "Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heure.|Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heures.":
    "Diese Person hat bereits mehrere Einladungen erhalten. Bitten Sie sie, im Spam-Ordner nachzusehen, oder versuchen Sie es in {count} Stunde erneut.|Diese Person hat bereits mehrere Einladungen erhalten. Bitten Sie sie, im Spam-Ordner nachzusehen, oder versuchen Sie es in {count} Stunden erneut.",
  "Les justificatifs de votre foyer prennent toute la place prévue. Supprimez-en d'anciens, ou joignez un fichier plus léger.":
    "Die Belege Ihres Haushalts belegen den gesamten vorgesehenen Platz. Löschen Sie alte Belege oder fügen Sie eine kleinere Datei an.",
  "Finéa n'a plus de place pour les justificatifs. Prévenez la personne qui gère le serveur.":
    "Finéa hat keinen Platz mehr für Belege. Informieren Sie die Person, die den Server betreibt.",
  "Finéa reçoit trop de demandes de votre part. Réessayez dans une minute.":
    "Finéa erhält zu viele Anfragen von Ihnen. Versuchen Sie es in einer Minute erneut.",
  "Le seuil d'alerte ne peut pas être négatif.": "Der Warnwert darf nicht negativ sein.",
  "Votre solde est négatif aujourd'hui, et devrait descendre à {amount} le {date}.":
    "Ihr Kontostand ist heute negativ und dürfte am {date} auf {amount} sinken.",
  "Votre solde est négatif aujourd'hui : {amount}.": "Ihr Kontostand ist heute negativ: {amount}.",
  "Votre solde devrait passer sous zéro le {first}, et descendre à {amount} le {date}.":
    "Ihr Kontostand dürfte am {first} unter null fallen und am {date} auf {amount} sinken.",
  "Votre solde devrait descendre à {amount} le {date}.":
    "Ihr Kontostand dürfte am {date} auf {amount} sinken.",
  "Avec vos dépenses habituelles, votre solde pourrait descendre à {amount} le {date}.":
    "Mit Ihren üblichen Ausgaben könnte Ihr Kontostand am {date} auf {amount} sinken.",
  "Votre solde devrait descendre à {amount} le {date}, sous le seuil de {threshold} que vous avez choisi.":
    "Ihr Kontostand dürfte am {date} auf {amount} sinken, unter den von Ihnen gewählten Warnwert von {threshold}.",
  "Votre solde est de {amount} aujourd'hui, sous le seuil de {threshold} que vous avez choisi.":
    "Ihr Kontostand beträgt heute {amount} und liegt unter dem von Ihnen gewählten Warnwert von {threshold}."
};
export default messages;
