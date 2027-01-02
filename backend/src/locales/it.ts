import type en from "./en.js";

const messages: Record<keyof typeof en, string> = {
  "Ce fichier n'est pas accepté. Choisissez une photo JPEG ou PNG, ou un PDF.":
    "Questo file non è accettato. Scegli una foto JPEG o PNG, oppure un PDF.",
  "Cette transaction n'a pas de justificatif.": "Questo movimento non ha una ricevuta.",
  Logement: "Casa",
  Alimentation: "Alimentazione",
  Transport: "Trasporti",
  Loisirs: "Tempo libero",
  Santé: "Salute",
  Abonnements: "Abbonamenti",
  Shopping: "Shopping",
  Épargne: "Risparmio",
  Autres: "Altro",
  Salaire: "Stipendio",
  "Autres revenus": "Altre entrate",
  Dépense: "Spesa",
  Revenu: "Entrata",
  Dépenses: "Spese",
  Revenus: "Entrate",
  "Toutes les semaines": "Ogni settimana",
  "Tous les mois": "Ogni mese",
  "Tous les ans": "Ogni anno",
  Date: "Data",
  Type: "Tipo",
  Catégorie: "Categoria",
  Montant: "Importo",
  Libellé: "Descrizione",
  "Objectif d'épargne": "Obiettivo di risparmio",
  "Saisie par": "Registrato da",
  Fréquence: "Frequenza",
  "Première échéance": "Prima scadenza",
  "Date de fin": "Data di fine",
  Statut: "Stato",
  Active: "Attivo",
  Désactivée: "Disattivato",
  Terminée: "Terminato",
  "Montant cible": "Importo obiettivo",
  "Date cible": "Data obiettivo",
  "Montant épargné": "Importo risparmiato",
  Versement: "Versamento",
  Retrait: "Prelievo",
  Courses: "Spesa",
  Vacances: "Vacanze",
  "Votre solde estimé en fin de mois sera négatif de {amount}.":
    "Il tuo saldo stimato a fine mese sarà in negativo di {amount}.",
  "La catégorie {category} dépasse son budget du mois de {amount}.":
    "La categoria {category} supera il budget del mese di {amount}.",
  "La catégorie {category} approche de son budget du mois : il reste {amount}.":
    "La categoria {category} si avvicina al budget del mese: restano {amount}.",
  "Le prélèvement « {name} » du {date} mettra le foyer à découvert de {amount}.":
    "L'addebito «{name}» del {date} porterà la famiglia in rosso di {amount}.",
  "{foyer} : un point mérite votre attention|{foyer} : {count} points méritent votre attention":
    "{foyer}: un punto merita la tua attenzione|{foyer}: {count} punti meritano la tua attenzione",
  "{foyer} : vos échéances de la semaine": "{foyer}: le tue scadenze della settimana",
  "{foyer} : votre bilan de {month}": "{foyer}: il tuo bilancio di {month}",
  "Voici ce qui est prévu dans les 7 prochains jours.":
    "Ecco cosa è previsto nei prossimi 7 giorni.",
  "Solde à la fin du mois": "Saldo a fine mese",
  "Vos plus grosses dépenses :": "Le tue spese maggiori:",
  "Voir le tableau de bord": "Vedi la panoramica",
  "Voir les récurrences": "Vedi i movimenti ricorrenti",
  "Vous recevez cet e-mail parce que vous l'avez demandé dans vos paramètres.":
    "Ricevi questa email perché l'hai richiesta nelle impostazioni.",
  "Modifier mes notifications": "Modifica le mie notifiche",
  "Les e-mails de Finéa vous parviennent bien": "Le email di Finéa ti arrivano correttamente",
  "Vous recevrez à cette adresse les notifications que vous avez choisies.":
    "Riceverai a questo indirizzo le notifiche che hai scelto.",
  "Ouvrir Finéa": "Apri Finéa",
  "{email} vous invite à participer au foyer {foyer}":
    "{email} ti invita a partecipare alla famiglia {foyer}",
  "{name} vous invite à suivre ensemble le budget du foyer « {foyer} ».":
    "{name} ti invita a seguire insieme il budget della famiglia «{foyer}».",
  "Ce lien expire dans 7 jours.": "Questo link scade tra 7 giorni.",
  "Rejoindre le foyer": "Unisciti alla famiglia",
  "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes.":
    "Non è stato possibile inviare l'email. Riprova tra qualche minuto.",
  "Une erreur est survenue de notre côté. Veuillez réessayer dans un instant.":
    "Si è verificato un errore da parte nostra. Riprova tra un momento.",
  "Trop de tentatives. Patientez 15 minutes avant de réessayer.":
    "Troppi tentativi. Attendi 15 minuti prima di riprovare.",
  "Cette requête n'a pas pu être lue.": "Non è stato possibile leggere questa richiesta.",
  "Ce fichier est trop volumineux.": "Questo file è troppo grande.",
  "Veuillez remplir tous les champs obligatoires.": "Compila tutti i campi obbligatori.",
  "Certaines informations ne sont pas valides. Vérifiez votre saisie.":
    "Alcune informazioni non sono valide. Controlla i dati inseriti.",
  "Cette adresse email n'est pas valide.": "Questo indirizzo email non è valido.",
  "Cette date n'est pas valide.": "Questa data non è valida.",
  "Cette date n'est pas valide. Vérifiez l'année saisie.":
    "Questa data non è valida. Controlla l'anno inserito.",
  "Le montant doit être supérieur à zéro.": "L'importo deve essere maggiore di zero.",
  "Ce montant est trop élevé.": "Questo importo è troppo alto.",
  "Cette catégorie ne correspond pas au type choisi.":
    "Questa categoria non corrisponde al tipo scelto.",
  "Cette devise n'est pas prise en charge.": "Questa valuta non è supportata.",
  "Veuillez vous connecter pour continuer.": "Accedi per continuare.",
  "La connexion avec Google a échoué.": "L'accesso con Google non è riuscito.",
  "Cette action est réservée aux administrateurs du foyer.":
    "Solo gli amministratori della famiglia possono farlo.",
  "Vous ne faites pas partie de ce foyer.": "Non fai parte di questa famiglia.",
  "Seul un administrateur du foyer peut le supprimer.":
    "Solo un amministratore può eliminare la famiglia.",
  "Ce foyer compte encore d'autres membres. Ils doivent le quitter ou en être retirés avant sa suppression.":
    "Questa famiglia ha ancora altri membri. Devono lasciarla o essere rimossi prima di eliminarla.",
  "Vous êtes le seul membre de ce foyer. Vous pouvez le supprimer plutôt que le quitter.":
    "Sei l'unico membro di questa famiglia. Puoi eliminarla invece di lasciarla.",
  "Vous êtes le seul administrateur de ce foyer. Nommez un autre administrateur avant de le quitter.":
    "Sei l'unico amministratore di questa famiglia. Nominane un altro prima di lasciarla.",
  "Pour partir, utilisez le bouton Quitter le foyer.":
    "Per andartene, usa il pulsante Lascia la famiglia.",
  "Cette personne ne fait pas partie de ce foyer.":
    "Questa persona non fa parte di questa famiglia.",
  "Vous ne pouvez pas modifier votre propre rôle.": "Non puoi modificare il tuo ruolo.",
  "Cette personne fait déjà partie du foyer.": "Questa persona fa già parte della famiglia.",
  "Cette invitation est introuvable.": "Questo invito non è stato trovato.",
  "Cette invitation est introuvable. Vérifiez le lien reçu par email.":
    "Questo invito non è stato trovato. Controlla il link ricevuto via email.",
  "Cette invitation n'est plus valable. Si besoin, demandez-en une nouvelle à un administrateur du foyer.":
    "Questo invito non è più valido. Se serve, chiedine uno nuovo a un amministratore della famiglia.",
  "Cette invitation a été envoyée à {email}. Connectez-vous avec ce compte Google.":
    "Questo invito è stato inviato a {email}. Accedi con quell'account Google.",
  "Vous faites déjà partie de ce foyer.": "Fai già parte di questa famiglia.",
  "Cette transaction est introuvable dans ce foyer.":
    "Questo movimento non è stato trovato in questa famiglia.",
  "Cette transaction a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Questo movimento è stato modificato nel frattempo. Ricarica la pagina e riprova.",
  "Cette récurrence est introuvable dans ce foyer.":
    "Questo movimento ricorrente non è stato trovato in questa famiglia.",
  "Cette récurrence a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Questo movimento ricorrente è stato modificato nel frattempo. Ricarica la pagina e riprova.",
  "La date de fin ne peut pas précéder la première échéance.":
    "La data di fine non può precedere la prima scadenza.",
  "Cet objectif d'épargne est introuvable dans ce foyer.":
    "Questo obiettivo di risparmio non è stato trovato in questa famiglia.",
  "Le retrait ne peut pas dépasser le montant déjà épargné pour cet objectif.":
    "Il prelievo non può superare l'importo già risparmiato per questo obiettivo.",
  "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez.":
    "Questo obiettivo di risparmio è stato modificato nel frattempo. Ricarica la pagina e riprova.",
  "Cet objectif est le destinataire par défaut des virements d'épargne. Désignez-en un autre, ou retirez cette désignation, avant de le supprimer.":
    "Questo obiettivo riceve i trasferimenti di risparmio per impostazione predefinita. Scegline un altro, o rimuovi questa impostazione, prima di eliminarlo.",
  "Ce fichier dépasse la taille maximale autorisée de 10 Mo.":
    "Questo file supera la dimensione massima di 10 MB.",
  "Le fichier n'a pas pu être lu comme un CSV valide.":
    "Non è stato possibile leggere il file come CSV valido.",
  "Ce fichier n'a pas pu être lu : la ligne {line} n'a pas le même nombre de colonnes que les autres, ou un guillemet n'y est pas fermé.":
    "Non è stato possibile leggere questo file: la riga {line} non ha lo stesso numero di colonne delle altre, o le virgolette non sono chiuse.",
  "Il manque des colonnes dans ce fichier : {columns}.":
    "In questo file mancano delle colonne: {columns}.",
  "Il manque une valeur sur cette ligne.": "Manca un valore su questa riga.",
  "Le type « {text} » est inconnu. Indiquez Dépense ou Revenu.":
    "Il tipo «{text}» è sconosciuto. Indica Spesa o Entrata.",
  "La catégorie « {text} » est inconnue.": "La categoria «{text}» è sconosciuta.",
  "Le montant « {text} » est illisible. Écrivez-le comme ceci : 1234,50.":
    "L'importo «{text}» è illeggibile. Scrivilo così: 1234,50.",
  "La date « {text} » est illisible. Écrivez-la comme ceci : 31/12/2026.":
    "La data «{text}» è illeggibile. Scrivila così: 31/12/2026.",
  "Une transaction identique existe déjà.": "Esiste già un movimento identico.",
  "Rien ne distingue les dépenses des revenus dans ce fichier : tous ses montants sont positifs. Mettez un signe moins devant les dépenses, ou ajoutez une colonne Type (Dépense ou Revenu).":
    "Nulla distingue le spese dalle entrate in questo file: tutti gli importi sono positivi. Metti un segno meno davanti alle spese o aggiungi una colonna Tipo (Spesa o Entrata).",
  "Montant en {other}, alors que votre foyer compte en {currency}.":
    "Importo in {other}, ma la tua famiglia usa {currency}.",
  "« {label} », {amount}, est déjà enregistrée au {date} sous « {note} ».":
    "«{label}», {amount}, è già registrato il {date} come «{note}».",
  "« {label} », {amount}, est déjà prévue au {date} sous « {note} ».":
    "«{label}», {amount}, è già previsto per il {date} come «{note}».",
  "Cette opération n'est pas passée sur le compte : elle est marquée « {state} ».":
    "Questa operazione non è passata sul conto: è contrassegnata come «{state}».",
  "Vous êtes le seul administrateur du foyer « {name} ». Nommez-y d'abord un autre administrateur.":
    "Sei l'unico amministratore della famiglia «{name}». Nominane prima un altro.",
  "Cet import n'existe pas.": "Questa importazione non esiste.",
  "Cet import a déjà été annulé.": "Questa importazione è già stata annullata.",
  "Avec vos dépenses habituelles, votre solde pourrait être négatif de {amount} en fin de mois.":
    "Con le tue spese abituali, il tuo saldo potrebbe essere in negativo di {amount} a fine mese.",
  "Cette catégorie existe déjà.": "Questa categoria esiste già.",
  "Cette catégorie est introuvable dans ce foyer.":
    "Questa categoria non si trova in questa famiglia.",
  "Cette catégorie ne peut pas avoir de budget.": "Questa categoria non può avere un budget.",
  "Compte principal": "Conto principale",
  Virement: "Bonifico",
  Compte: "Conto",
  "Vers le compte": "Verso il conto",
  "Ce compte est introuvable dans ce foyer.": "Questo conto non si trova in questa famiglia.",
  "Choisissez deux comptes différents.": "Scegli due conti diversi.",
  "Un compte d'épargne ne reçoit que des virements.":
    "Un conto di risparmio accetta solo bonifici.",
  "Ce compte existe déjà.": "Questo conto esiste già.",
  "Une récurrence active utilise encore ce compte.":
    "Un movimento ricorrente attivo usa ancora questo conto.",
  "Ce compte n'est pas vide : mettez d'abord son solde à zéro.":
    "Questo conto non è vuoto: prima porta il suo saldo a zero.",
  "Le compte « {text} » est inconnu.": "Il conto «{text}» è sconosciuto.",
  "Cette échéance n'est plus la prochaine. Rechargez la page, puis réessayez.":
    "Questa scadenza non è più la prossima. Ricarica la pagina, poi riprova.",
  "Les notifications de Finéa arrivent bien sur cet appareil":
    "Le notifiche di Finéa arrivano correttamente su questo dispositivo",
  "Vous administrez déjà 5 foyers. Pour en créer un autre, supprimez-en un, ou quittez-le après y avoir nommé un autre administrateur.":
    "Amministri già 5 famiglie. Per crearne un'altra, eliminane una o esci dopo aver nominato un altro amministratore.",
  "Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heure.|Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heures.":
    "Oggi hai inviato molti inviti. Potrai inviarne altri tra {count} ora.|Oggi hai inviato molti inviti. Potrai inviarne altri tra {count} ore.",
  "Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heure.|Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heures.":
    "Questa persona ha già ricevuto diversi inviti. Chiedile di controllare la posta indesiderata o riprova tra {count} ora.|Questa persona ha già ricevuto diversi inviti. Chiedile di controllare la posta indesiderata o riprova tra {count} ore.",
  "Les justificatifs de votre foyer prennent toute la place prévue. Supprimez-en d'anciens, ou joignez un fichier plus léger.":
    "Le ricevute della tua famiglia occupano tutto lo spazio previsto. Elimina quelle vecchie o allega un file più leggero.",
  "Finéa n'a plus de place pour les justificatifs. Prévenez la personne qui gère le serveur.":
    "Finéa non ha più spazio per le ricevute. Avvisa la persona che gestisce il server.",
  "Finéa reçoit trop de demandes de votre part. Réessayez dans une minute.":
    "Finéa riceve troppe richieste da parte tua. Riprova tra un minuto.",
  "Le seuil d'alerte ne peut pas être négatif.": "La soglia di avviso non può essere negativa.",
  "Votre solde est négatif aujourd'hui, et devrait descendre à {amount} le {date}.":
    "Il tuo saldo è negativo oggi e dovrebbe scendere a {amount} il {date}.",
  "Votre solde est négatif aujourd'hui : {amount}.": "Il tuo saldo è negativo oggi: {amount}.",
  "Votre solde devrait passer sous zéro le {first}, et descendre à {amount} le {date}.":
    "Il tuo saldo dovrebbe andare sotto zero il {first} e scendere a {amount} il {date}.",
  "Votre solde devrait descendre à {amount} le {date}.":
    "Il tuo saldo dovrebbe scendere a {amount} il {date}.",
  "Avec vos dépenses habituelles, votre solde pourrait descendre à {amount} le {date}.":
    "Con le tue spese abituali, il tuo saldo potrebbe scendere a {amount} il {date}.",
  "Votre solde devrait descendre à {amount} le {date}, sous le seuil de {threshold} que vous avez choisi.":
    "Il tuo saldo dovrebbe scendere a {amount} il {date}, sotto la soglia di {threshold} che hai scelto.",
  "Votre solde est de {amount} aujourd'hui, sous le seuil de {threshold} que vous avez choisi.":
    "Il tuo saldo è di {amount} oggi, sotto la soglia di {threshold} che hai scelto."
};
export default messages;
