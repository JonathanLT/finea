import type en from "./en.js";

const messages: Record<keyof typeof en, string> = {
  "Ce fichier n'est pas accepté. Choisissez une photo JPEG ou PNG, ou un PDF.":
    "Este archivo no se admite. Elige una foto JPEG o PNG, o un PDF.",
  "Cette transaction n'a pas de justificatif.": "Este movimiento no tiene justificante.",
  Logement: "Vivienda",
  Alimentation: "Alimentación",
  Transport: "Transporte",
  Loisirs: "Ocio",
  Santé: "Salud",
  Abonnements: "Suscripciones",
  Shopping: "Compras",
  Épargne: "Ahorro",
  Autres: "Otros",
  Salaire: "Salario",
  "Autres revenus": "Otros ingresos",
  Dépense: "Gasto",
  Revenu: "Ingreso",
  Dépenses: "Gastos",
  Revenus: "Ingresos",
  "Toutes les semaines": "Todas las semanas",
  "Tous les mois": "Todos los meses",
  "Tous les ans": "Todos los años",
  Date: "Fecha",
  Type: "Tipo",
  Catégorie: "Categoría",
  Montant: "Importe",
  Libellé: "Concepto",
  "Objectif d'épargne": "Objetivo de ahorro",
  "Saisie par": "Registrado por",
  Fréquence: "Frecuencia",
  "Première échéance": "Primer vencimiento",
  "Date de fin": "Fecha de fin",
  Statut: "Estado",
  Active: "Activo",
  Désactivée: "Desactivado",
  Terminée: "Terminado",
  "Montant cible": "Importe objetivo",
  "Date cible": "Fecha objetivo",
  "Montant épargné": "Importe ahorrado",
  Versement: "Aportación",
  Retrait: "Retirada",
  Courses: "Compra",
  Vacances: "Vacaciones",
  "Votre solde estimé en fin de mois sera négatif de {amount}.":
    "Tu saldo estimado a fin de mes será negativo en {amount}.",
  "La catégorie {category} dépasse son budget du mois de {amount}.":
    "La categoría {category} supera su presupuesto del mes en {amount}.",
  "La catégorie {category} approche de son budget du mois : il reste {amount}.":
    "La categoría {category} se acerca a su presupuesto del mes: quedan {amount}.",
  "Le prélèvement « {name} » du {date} mettra le foyer à découvert de {amount}.":
    "El cargo «{name}» del {date} dejará el hogar en descubierto por {amount}.",
  "{foyer} : un point mérite votre attention|{foyer} : {count} points méritent votre attention":
    "{foyer}: un punto requiere tu atención|{foyer}: {count} puntos requieren tu atención",
  "{foyer} : vos échéances de la semaine": "{foyer}: tus vencimientos de la semana",
  "{foyer} : votre bilan de {month}": "{foyer}: tu balance de {month}",
  "Voici ce qui est prévu dans les 7 prochains jours.":
    "Esto es lo previsto para los próximos 7 días.",
  "Solde à la fin du mois": "Saldo a fin de mes",
  "Vos plus grosses dépenses :": "Tus mayores gastos:",
  "Voir le tableau de bord": "Ver el panel",
  "Voir les récurrences": "Ver los movimientos recurrentes",
  "Vous recevez cet e-mail parce que vous l'avez demandé dans vos paramètres.":
    "Recibes este correo porque lo has pedido en tus ajustes.",
  "Modifier mes notifications": "Cambiar mis notificaciones",
  "Les e-mails de Finéa vous parviennent bien": "Los correos de Finéa te llegan bien",
  "Vous recevrez à cette adresse les notifications que vous avez choisies.":
    "Recibirás en esta dirección las notificaciones que has elegido.",
  "Ouvrir Finéa": "Abrir Finéa",
  "{email} vous invite à participer au foyer {foyer}":
    "{email} te invita a participar en el hogar {foyer}",
  "{name} vous invite à suivre ensemble le budget du foyer « {foyer} ».":
    "{name} te invita a seguir juntos el presupuesto del hogar «{foyer}».",
  "Ce lien expire dans 7 jours.": "Este enlace caduca en 7 días.",
  "Rejoindre le foyer": "Unirme al hogar",
  "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes.":
    "No se ha podido enviar el correo. Inténtalo de nuevo en unos minutos.",
  "Une erreur est survenue de notre côté. Veuillez réessayer dans un instant.":
    "Se ha producido un error por nuestra parte. Vuelve a intentarlo en un momento.",
  "Trop de tentatives. Patientez 15 minutes avant de réessayer.":
    "Demasiados intentos. Espera 15 minutos antes de volver a intentarlo.",
  "Cette requête n'a pas pu être lue.": "No se ha podido leer esta solicitud.",
  "Ce fichier est trop volumineux.": "Este archivo es demasiado grande.",
  "Veuillez remplir tous les champs obligatoires.": "Rellena todos los campos obligatorios.",
  "Certaines informations ne sont pas valides. Vérifiez votre saisie.":
    "Algunos datos no son válidos. Revisa lo que has introducido.",
  "Cette adresse email n'est pas valide.": "Esta dirección de correo no es válida.",
  "Cette date n'est pas valide.": "Esta fecha no es válida.",
  "Cette date n'est pas valide. Vérifiez l'année saisie.":
    "Esta fecha no es válida. Revisa el año introducido.",
  "Le montant doit être supérieur à zéro.": "El importe debe ser mayor que cero.",
  "Ce montant est trop élevé.": "Este importe es demasiado alto.",
  "Cette catégorie ne correspond pas au type choisi.":
    "Esta categoría no corresponde al tipo elegido.",
  "Cette devise n'est pas prise en charge.": "Esta moneda no es compatible.",
  "Veuillez vous connecter pour continuer.": "Inicia sesión para continuar.",
  "La connexion avec Google a échoué.": "No se ha podido iniciar sesión con Google.",
  "Cette action est réservée aux administrateurs du foyer.":
    "Solo los administradores del hogar pueden hacer esto.",
  "Vous ne faites pas partie de ce foyer.": "No formas parte de este hogar.",
  "Seul un administrateur du foyer peut le supprimer.":
    "Solo un administrador puede eliminar el hogar.",
  "Ce foyer compte encore d'autres membres. Ils doivent le quitter ou en être retirés avant sa suppression.":
    "Este hogar todavía tiene otros miembros. Deben abandonarlo o ser retirados antes de eliminarlo.",
  "Vous êtes le seul membre de ce foyer. Vous pouvez le supprimer plutôt que le quitter.":
    "Eres el único miembro de este hogar. Puedes eliminarlo en lugar de abandonarlo.",
  "Vous êtes le seul administrateur de ce foyer. Nommez un autre administrateur avant de le quitter.":
    "Eres el único administrador de este hogar. Nombra a otro antes de abandonarlo.",
  "Pour partir, utilisez le bouton Quitter le foyer.":
    "Para irte, usa el botón Abandonar el hogar.",
  "Cette personne ne fait pas partie de ce foyer.": "Esta persona no forma parte de este hogar.",
  "Vous ne pouvez pas modifier votre propre rôle.": "No puedes cambiar tu propio rol.",
  "Cette personne fait déjà partie du foyer.": "Esta persona ya forma parte del hogar.",
  "Cette invitation est introuvable.": "No se encuentra esta invitación.",
  "Cette invitation est introuvable. Vérifiez le lien reçu par email.":
    "No se encuentra esta invitación. Revisa el enlace recibido por correo.",
  "Cette invitation n'est plus valable. Si besoin, demandez-en une nouvelle à un administrateur du foyer.":
    "Esta invitación ya no es válida. Si lo necesitas, pide otra a un administrador del hogar.",
  "Cette invitation a été envoyée à {email}. Connectez-vous avec ce compte Google.":
    "Esta invitación se envió a {email}. Inicia sesión con esa cuenta de Google.",
  "Vous faites déjà partie de ce foyer.": "Ya formas parte de este hogar.",
  "Cette transaction est introuvable dans ce foyer.":
    "Este movimiento no se encuentra en este hogar.",
  "Cette transaction a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Este movimiento se ha modificado mientras tanto. Recarga la página y vuelve a intentarlo.",
  "Cette récurrence est introuvable dans ce foyer.":
    "Este movimiento recurrente no se encuentra en este hogar.",
  "Cette récurrence a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Este movimiento recurrente se ha modificado mientras tanto. Recarga la página y vuelve a intentarlo.",
  "La date de fin ne peut pas précéder la première échéance.":
    "La fecha de fin no puede ser anterior al primer vencimiento.",
  "Cet objectif d'épargne est introuvable dans ce foyer.":
    "Este objetivo de ahorro no se encuentra en este hogar.",
  "Le retrait ne peut pas dépasser le montant déjà épargné pour cet objectif.":
    "La retirada no puede superar el importe ya ahorrado para este objetivo.",
  "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez.":
    "Este objetivo de ahorro se ha modificado mientras tanto. Recarga la página y vuelve a intentarlo.",
  "Cet objectif est le destinataire par défaut des virements d'épargne. Désignez-en un autre, ou retirez cette désignation, avant de le supprimer.":
    "Este objetivo recibe por defecto las transferencias de ahorro. Elige otro, o quita esta opción, antes de eliminarlo.",
  "Ce fichier dépasse la taille maximale autorisée de 10 Mo.":
    "Este archivo supera el tamaño máximo de 10 MB.",
  "Le fichier n'a pas pu être lu comme un CSV valide.":
    "No se ha podido leer el archivo como un CSV válido.",
  "Ce fichier n'a pas pu être lu : la ligne {line} n'a pas le même nombre de colonnes que les autres, ou un guillemet n'y est pas fermé.":
    "No se ha podido leer este archivo: la línea {line} no tiene el mismo número de columnas que las demás, o hay unas comillas sin cerrar.",
  "Il manque des colonnes dans ce fichier : {columns}.":
    "Faltan columnas en este archivo: {columns}.",
  "Il manque une valeur sur cette ligne.": "Falta un valor en esta línea.",
  "Le type « {text} » est inconnu. Indiquez Dépense ou Revenu.":
    "El tipo «{text}» es desconocido. Indica Gasto o Ingreso.",
  "La catégorie « {text} » est inconnue.": "La categoría «{text}» es desconocida.",
  "Le montant « {text} » est illisible. Écrivez-le comme ceci : 1234,50.":
    "El importe «{text}» no se puede leer. Escríbelo así: 1234,50.",
  "La date « {text} » est illisible. Écrivez-la comme ceci : 31/12/2026.":
    "La fecha «{text}» no se puede leer. Escríbela así: 31/12/2026.",
  "Une transaction identique existe déjà.": "Ya existe un movimiento idéntico.",
  "Rien ne distingue les dépenses des revenus dans ce fichier : tous ses montants sont positifs. Mettez un signe moins devant les dépenses, ou ajoutez une colonne Type (Dépense ou Revenu).":
    "Nada distingue los gastos de los ingresos en este archivo: todos sus importes son positivos. Pon un signo menos delante de los gastos o añade una columna Tipo (Gasto o Ingreso).",
  "Montant en {other}, alors que votre foyer compte en {currency}.":
    "Importe en {other}, pero tu hogar cuenta en {currency}.",
  "« {label} », {amount}, est déjà enregistrée au {date} sous « {note} ».":
    "«{label}», {amount}, ya está registrado el {date} como «{note}».",
  "« {label} », {amount}, est déjà prévue au {date} sous « {note} ».":
    "«{label}», {amount}, ya está previsto para el {date} como «{note}».",
  "Cette opération n'est pas passée sur le compte : elle est marquée « {state} ».":
    "Esta operación no ha pasado por la cuenta: está marcada como «{state}».",
  "Vous êtes le seul administrateur du foyer « {name} ». Nommez-y d'abord un autre administrateur.":
    "Eres el único administrador del hogar «{name}». Nombra antes a otro.",
  "Cet import n'existe pas.": "Esta importación no existe.",
  "Cet import a déjà été annulé.": "Esta importación ya se ha anulado.",
  "Avec vos dépenses habituelles, votre solde pourrait être négatif de {amount} en fin de mois.":
    "Con tus gastos habituales, tu saldo podría ser negativo en {amount} a fin de mes.",
  "Cette catégorie existe déjà.": "Esta categoría ya existe.",
  "Cette catégorie est introuvable dans ce foyer.": "No se encuentra esta categoría en este hogar.",
  "Cette catégorie ne peut pas avoir de budget.": "Esta categoría no puede tener un presupuesto.",
  "Compte principal": "Cuenta principal",
  Virement: "Transferencia",
  Compte: "Cuenta",
  "Vers le compte": "A la cuenta",
  "Ce compte est introuvable dans ce foyer.": "No se encuentra esta cuenta en este hogar.",
  "Choisissez deux comptes différents.": "Elige dos cuentas diferentes.",
  "Un compte d'épargne ne reçoit que des virements.":
    "Una cuenta de ahorro solo admite transferencias.",
  "Ce compte existe déjà.": "Esta cuenta ya existe.",
  "Une récurrence active utilise encore ce compte.":
    "Un movimiento recurrente activo todavía usa esta cuenta.",
  "Ce compte n'est pas vide : mettez d'abord son solde à zéro.":
    "Esta cuenta no está vacía: primero pon su saldo a cero.",
  "Le compte « {text} » est inconnu.": "La cuenta «{text}» es desconocida.",
  "Cette échéance n'est plus la prochaine. Rechargez la page, puis réessayez.":
    "Este vencimiento ya no es el próximo. Vuelve a cargar la página e inténtalo de nuevo.",
  "Les notifications de Finéa arrivent bien sur cet appareil":
    "Las notificaciones de Finéa llegan bien a este dispositivo",
  "Vous administrez déjà 5 foyers. Pour en créer un autre, supprimez-en un, ou quittez-le après y avoir nommé un autre administrateur.":
    "Ya administras 5 hogares. Para crear otro, elimina uno o abandónalo después de nombrar a otro administrador.",
  "Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heure.|Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heures.":
    "Hoy has enviado muchas invitaciones. Podrás enviar más dentro de {count} hora.|Hoy has enviado muchas invitaciones. Podrás enviar más dentro de {count} horas.",
  "Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heure.|Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heures.":
    "Esta persona ya ha recibido varias invitaciones. Pídele que mire su correo no deseado o vuelve a intentarlo dentro de {count} hora.|Esta persona ya ha recibido varias invitaciones. Pídele que mire su correo no deseado o vuelve a intentarlo dentro de {count} horas.",
  "Les justificatifs de votre foyer prennent toute la place prévue. Supprimez-en d'anciens, ou joignez un fichier plus léger.":
    "Los justificantes de tu hogar ocupan todo el espacio previsto. Elimina algunos antiguos o adjunta un archivo más ligero.",
  "Finéa n'a plus de place pour les justificatifs. Prévenez la personne qui gère le serveur.":
    "Finéa ya no tiene espacio para los justificantes. Avisa a la persona que gestiona el servidor.",
  "Finéa reçoit trop de demandes de votre part. Réessayez dans une minute.":
    "Finéa recibe demasiadas solicitudes tuyas. Vuelve a intentarlo en un minuto.",
  "Le seuil d'alerte ne peut pas être négatif.": "El umbral de alerta no puede ser negativo.",
  "Votre solde est négatif aujourd'hui, et devrait descendre à {amount} le {date}.":
    "Tu saldo es negativo hoy y debería bajar a {amount} el {date}.",
  "Votre solde est négatif aujourd'hui : {amount}.": "Tu saldo es negativo hoy: {amount}.",
  "Votre solde devrait passer sous zéro le {first}, et descendre à {amount} le {date}.":
    "Tu saldo debería quedar por debajo de cero el {first} y bajar a {amount} el {date}.",
  "Votre solde devrait descendre à {amount} le {date}.":
    "Tu saldo debería bajar a {amount} el {date}.",
  "Avec vos dépenses habituelles, votre solde pourrait descendre à {amount} le {date}.":
    "Con tus gastos habituales, tu saldo podría bajar a {amount} el {date}.",
  "Votre solde devrait descendre à {amount} le {date}, sous le seuil de {threshold} que vous avez choisi.":
    "Tu saldo debería bajar a {amount} el {date}, por debajo del umbral de {threshold} que elegiste.",
  "Votre solde est de {amount} aujourd'hui, sous le seuil de {threshold} que vous avez choisi.":
    "Tu saldo es de {amount} hoy, por debajo del umbral de {threshold} que elegiste."
};
export default messages;
