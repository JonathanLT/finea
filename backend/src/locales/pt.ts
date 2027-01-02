import type en from "./en.js";

const messages: Record<keyof typeof en, string> = {
  "Ce fichier n'est pas accepté. Choisissez une photo JPEG ou PNG, ou un PDF.":
    "Este ficheiro não é aceite. Escolha uma fotografia JPEG ou PNG, ou um PDF.",
  "Cette transaction n'a pas de justificatif.": "Este movimento não tem comprovativo.",
  Logement: "Habitação",
  Alimentation: "Alimentação",
  Transport: "Transportes",
  Loisirs: "Lazer",
  Santé: "Saúde",
  Abonnements: "Subscrições",
  Shopping: "Compras",
  Épargne: "Poupança",
  Autres: "Outros",
  Salaire: "Salário",
  "Autres revenus": "Outras receitas",
  Dépense: "Despesa",
  Revenu: "Receita",
  Dépenses: "Despesas",
  Revenus: "Receitas",
  "Toutes les semaines": "Todas as semanas",
  "Tous les mois": "Todos os meses",
  "Tous les ans": "Todos os anos",
  Date: "Data",
  Type: "Tipo",
  Catégorie: "Categoria",
  Montant: "Montante",
  Libellé: "Descrição",
  "Objectif d'épargne": "Objetivo de poupança",
  "Saisie par": "Registado por",
  Fréquence: "Frequência",
  "Première échéance": "Primeiro vencimento",
  "Date de fin": "Data de fim",
  Statut: "Estado",
  Active: "Ativo",
  Désactivée: "Desativado",
  Terminée: "Terminado",
  "Montant cible": "Montante-alvo",
  "Date cible": "Data-alvo",
  "Montant épargné": "Montante poupado",
  Versement: "Reforço",
  Retrait: "Levantamento",
  Courses: "Compras",
  Vacances: "Férias",
  "Votre solde estimé en fin de mois sera négatif de {amount}.":
    "O seu saldo estimado no fim do mês será negativo em {amount}.",
  "La catégorie {category} dépasse son budget du mois de {amount}.":
    "A categoria {category} ultrapassa o orçamento do mês em {amount}.",
  "La catégorie {category} approche de son budget du mois : il reste {amount}.":
    "A categoria {category} aproxima-se do orçamento do mês: restam {amount}.",
  "Le prélèvement « {name} » du {date} mettra le foyer à découvert de {amount}.":
    "O débito «{name}» de {date} deixará o agregado a descoberto em {amount}.",
  "{foyer} : un point mérite votre attention|{foyer} : {count} points méritent votre attention":
    "{foyer}: um ponto merece a sua atenção|{foyer}: {count} pontos merecem a sua atenção",
  "{foyer} : vos échéances de la semaine": "{foyer}: os seus vencimentos da semana",
  "{foyer} : votre bilan de {month}": "{foyer}: o seu balanço de {month}",
  "Voici ce qui est prévu dans les 7 prochains jours.":
    "Eis o que está previsto para os próximos 7 dias.",
  "Solde à la fin du mois": "Saldo no fim do mês",
  "Vos plus grosses dépenses :": "As suas maiores despesas:",
  "Voir le tableau de bord": "Ver o painel",
  "Voir les récurrences": "Ver os movimentos recorrentes",
  "Vous recevez cet e-mail parce que vous l'avez demandé dans vos paramètres.":
    "Recebe este e-mail porque o pediu nas suas definições.",
  "Modifier mes notifications": "Alterar as minhas notificações",
  "Les e-mails de Finéa vous parviennent bien": "Os e-mails da Finéa estão a chegar",
  "Vous recevrez à cette adresse les notifications que vous avez choisies.":
    "Receberá neste endereço as notificações que escolheu.",
  "Ouvrir Finéa": "Abrir a Finéa",
  "{email} vous invite à participer au foyer {foyer}":
    "{email} convida-o(a) a participar no agregado {foyer}",
  "{name} vous invite à suivre ensemble le budget du foyer « {foyer} ».":
    "{name} convida-o(a) a acompanhar em conjunto o orçamento do agregado «{foyer}».",
  "Ce lien expire dans 7 jours.": "Esta ligação expira dentro de 7 dias.",
  "Rejoindre le foyer": "Juntar-me ao agregado",
  "L'e-mail n'a pas pu être envoyé. Réessayez dans quelques minutes.":
    "Não foi possível enviar o e-mail. Tente novamente dentro de alguns minutos.",
  "Une erreur est survenue de notre côté. Veuillez réessayer dans un instant.":
    "Ocorreu um erro do nosso lado. Tente novamente dentro de momentos.",
  "Trop de tentatives. Patientez 15 minutes avant de réessayer.":
    "Demasiadas tentativas. Aguarde 15 minutos antes de tentar novamente.",
  "Cette requête n'a pas pu être lue.": "Não foi possível ler este pedido.",
  "Ce fichier est trop volumineux.": "Este ficheiro é demasiado grande.",
  "Veuillez remplir tous les champs obligatoires.": "Preencha todos os campos obrigatórios.",
  "Certaines informations ne sont pas valides. Vérifiez votre saisie.":
    "Algumas informações não são válidas. Verifique o que introduziu.",
  "Cette adresse email n'est pas valide.": "Este endereço de e-mail não é válido.",
  "Cette date n'est pas valide.": "Esta data não é válida.",
  "Cette date n'est pas valide. Vérifiez l'année saisie.":
    "Esta data não é válida. Verifique o ano introduzido.",
  "Le montant doit être supérieur à zéro.": "O montante deve ser superior a zero.",
  "Ce montant est trop élevé.": "Este montante é demasiado elevado.",
  "Cette catégorie ne correspond pas au type choisi.":
    "Esta categoria não corresponde ao tipo escolhido.",
  "Cette devise n'est pas prise en charge.": "Esta moeda não é suportada.",
  "Veuillez vous connecter pour continuer.": "Inicie sessão para continuar.",
  "La connexion avec Google a échoué.": "O início de sessão com o Google falhou.",
  "Cette action est réservée aux administrateurs du foyer.":
    "Só os administradores do agregado podem fazer isto.",
  "Vous ne faites pas partie de ce foyer.": "Não faz parte deste agregado.",
  "Seul un administrateur du foyer peut le supprimer.":
    "Só um administrador pode eliminar o agregado.",
  "Ce foyer compte encore d'autres membres. Ils doivent le quitter ou en être retirés avant sa suppression.":
    "Este agregado ainda tem outros membros. Têm de sair ou de ser removidos antes de o eliminar.",
  "Vous êtes le seul membre de ce foyer. Vous pouvez le supprimer plutôt que le quitter.":
    "É o único membro deste agregado. Pode eliminá-lo em vez de sair.",
  "Vous êtes le seul administrateur de ce foyer. Nommez un autre administrateur avant de le quitter.":
    "É o único administrador deste agregado. Nomeie outro antes de sair.",
  "Pour partir, utilisez le bouton Quitter le foyer.":
    "Para sair, utilize o botão Sair do agregado.",
  "Cette personne ne fait pas partie de ce foyer.": "Esta pessoa não faz parte deste agregado.",
  "Vous ne pouvez pas modifier votre propre rôle.": "Não pode alterar a sua própria função.",
  "Cette personne fait déjà partie du foyer.": "Esta pessoa já faz parte do agregado.",
  "Cette invitation est introuvable.": "Este convite não foi encontrado.",
  "Cette invitation est introuvable. Vérifiez le lien reçu par email.":
    "Este convite não foi encontrado. Verifique a ligação recebida por e-mail.",
  "Cette invitation n'est plus valable. Si besoin, demandez-en une nouvelle à un administrateur du foyer.":
    "Este convite já não é válido. Se necessário, peça outro a um administrador do agregado.",
  "Cette invitation a été envoyée à {email}. Connectez-vous avec ce compte Google.":
    "Este convite foi enviado para {email}. Inicie sessão com essa conta Google.",
  "Vous faites déjà partie de ce foyer.": "Já faz parte deste agregado.",
  "Cette transaction est introuvable dans ce foyer.":
    "Este movimento não foi encontrado neste agregado.",
  "Cette transaction a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Este movimento foi alterado entretanto. Recarregue a página e tente novamente.",
  "Cette récurrence est introuvable dans ce foyer.":
    "Este movimento recorrente não foi encontrado neste agregado.",
  "Cette récurrence a été modifiée entre-temps. Rechargez la page, puis réessayez.":
    "Este movimento recorrente foi alterado entretanto. Recarregue a página e tente novamente.",
  "La date de fin ne peut pas précéder la première échéance.":
    "A data de fim não pode ser anterior ao primeiro vencimento.",
  "Cet objectif d'épargne est introuvable dans ce foyer.":
    "Este objetivo de poupança não foi encontrado neste agregado.",
  "Le retrait ne peut pas dépasser le montant déjà épargné pour cet objectif.":
    "O levantamento não pode exceder o montante já poupado para este objetivo.",
  "Cet objectif d'épargne a été modifié entre-temps. Rechargez la page, puis réessayez.":
    "Este objetivo de poupança foi alterado entretanto. Recarregue a página e tente novamente.",
  "Cet objectif est le destinataire par défaut des virements d'épargne. Désignez-en un autre, ou retirez cette désignation, avant de le supprimer.":
    "Este objetivo recebe por predefinição as transferências de poupança. Escolha outro, ou retire esta opção, antes de o eliminar.",
  "Ce fichier dépasse la taille maximale autorisée de 10 Mo.":
    "Este ficheiro excede o tamanho máximo de 10 MB.",
  "Le fichier n'a pas pu être lu comme un CSV valide.":
    "Não foi possível ler o ficheiro como um CSV válido.",
  "Ce fichier n'a pas pu être lu : la ligne {line} n'a pas le même nombre de colonnes que les autres, ou un guillemet n'y est pas fermé.":
    "Não foi possível ler este ficheiro: a linha {line} não tem o mesmo número de colunas que as outras, ou há aspas por fechar.",
  "Il manque des colonnes dans ce fichier : {columns}.":
    "Faltam colunas neste ficheiro: {columns}.",
  "Il manque une valeur sur cette ligne.": "Falta um valor nesta linha.",
  "Le type « {text} » est inconnu. Indiquez Dépense ou Revenu.":
    "O tipo «{text}» é desconhecido. Indique Despesa ou Receita.",
  "La catégorie « {text} » est inconnue.": "A categoria «{text}» é desconhecida.",
  "Le montant « {text} » est illisible. Écrivez-le comme ceci : 1234,50.":
    "O montante «{text}» é ilegível. Escreva-o assim: 1234,50.",
  "La date « {text} » est illisible. Écrivez-la comme ceci : 31/12/2026.":
    "A data «{text}» é ilegível. Escreva-a assim: 31/12/2026.",
  "Une transaction identique existe déjà.": "Já existe um movimento idêntico.",
  "Rien ne distingue les dépenses des revenus dans ce fichier : tous ses montants sont positifs. Mettez un signe moins devant les dépenses, ou ajoutez une colonne Type (Dépense ou Revenu).":
    "Nada distingue as despesas das receitas neste ficheiro: todos os montantes são positivos. Ponha um sinal menos antes das despesas ou acrescente uma coluna Tipo (Despesa ou Receita).",
  "Montant en {other}, alors que votre foyer compte en {currency}.":
    "Montante em {other}, mas o seu agregado usa {currency}.",
  "« {label} », {amount}, est déjà enregistrée au {date} sous « {note} ».":
    "«{label}», {amount}, já está registado a {date} como «{note}».",
  "« {label} », {amount}, est déjà prévue au {date} sous « {note} ».":
    "«{label}», {amount}, já está previsto para {date} como «{note}».",
  "Cette opération n'est pas passée sur le compte : elle est marquée « {state} ».":
    "Esta operação não passou na conta: está marcada como «{state}».",
  "Vous êtes le seul administrateur du foyer « {name} ». Nommez-y d'abord un autre administrateur.":
    "É o único administrador do agregado «{name}». Nomeie primeiro outro.",
  "Cet import n'existe pas.": "Esta importação não existe.",
  "Cet import a déjà été annulé.": "Esta importação já foi anulada.",
  "Avec vos dépenses habituelles, votre solde pourrait être négatif de {amount} en fin de mois.":
    "Com as suas despesas habituais, o seu saldo poderá ser negativo em {amount} no fim do mês.",
  "Cette catégorie existe déjà.": "Esta categoria já existe.",
  "Cette catégorie est introuvable dans ce foyer.":
    "Esta categoria não foi encontrada neste agregado.",
  "Cette catégorie ne peut pas avoir de budget.": "Esta categoria não pode ter um orçamento.",
  "Compte principal": "Conta principal",
  Virement: "Transferência",
  Compte: "Conta",
  "Vers le compte": "Para a conta",
  "Ce compte est introuvable dans ce foyer.": "Esta conta não foi encontrada neste agregado.",
  "Choisissez deux comptes différents.": "Escolha duas contas diferentes.",
  "Un compte d'épargne ne reçoit que des virements.":
    "Uma conta poupança só aceita transferências.",
  "Ce compte existe déjà.": "Esta conta já existe.",
  "Une récurrence active utilise encore ce compte.":
    "Um movimento recorrente ativo ainda usa esta conta.",
  "Ce compte n'est pas vide : mettez d'abord son solde à zéro.":
    "Esta conta não está vazia: ponha primeiro o saldo a zero.",
  "Le compte « {text} » est inconnu.": "A conta «{text}» é desconhecida.",
  "Cette échéance n'est plus la prochaine. Rechargez la page, puis réessayez.":
    "Este vencimento já não é o próximo. Recarregue a página e tente novamente.",
  "Les notifications de Finéa arrivent bien sur cet appareil":
    "As notificações do Finéa chegam bem a este dispositivo",
  "Vous administrez déjà 5 foyers. Pour en créer un autre, supprimez-en un, ou quittez-le après y avoir nommé un autre administrateur.":
    "Já administra 5 agregados. Para criar outro, elimine um ou saia dele depois de nomear outro administrador.",
  "Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heure.|Vous avez envoyé beaucoup d'invitations aujourd'hui. Vous pourrez en envoyer d'autres dans {count} heures.":
    "Enviou muitos convites hoje. Poderá enviar mais dentro de {count} hora.|Enviou muitos convites hoje. Poderá enviar mais dentro de {count} horas.",
  "Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heure.|Cette personne a déjà reçu plusieurs invitations. Demandez-lui de regarder ses courriers indésirables, ou réessayez dans {count} heures.":
    "Esta pessoa já recebeu vários convites. Peça-lhe que veja o correio não solicitado ou tente novamente dentro de {count} hora.|Esta pessoa já recebeu vários convites. Peça-lhe que veja o correio não solicitado ou tente novamente dentro de {count} horas.",
  "Les justificatifs de votre foyer prennent toute la place prévue. Supprimez-en d'anciens, ou joignez un fichier plus léger.":
    "Os comprovativos do seu agregado ocupam todo o espaço previsto. Elimine alguns antigos ou anexe um ficheiro mais leve.",
  "Finéa n'a plus de place pour les justificatifs. Prévenez la personne qui gère le serveur.":
    "O Finéa já não tem espaço para comprovativos. Avise a pessoa que gere o servidor.",
  "Finéa reçoit trop de demandes de votre part. Réessayez dans une minute.":
    "O Finéa está a receber demasiados pedidos seus. Tente novamente dentro de um minuto.",
  "Le seuil d'alerte ne peut pas être négatif.": "O limite de alerta não pode ser negativo.",
  "Votre solde est négatif aujourd'hui, et devrait descendre à {amount} le {date}.":
    "O seu saldo está negativo hoje e deverá descer para {amount} a {date}.",
  "Votre solde est négatif aujourd'hui : {amount}.": "O seu saldo está negativo hoje: {amount}.",
  "Votre solde devrait passer sous zéro le {first}, et descendre à {amount} le {date}.":
    "O seu saldo deverá ficar abaixo de zero a {first} e descer para {amount} a {date}.",
  "Votre solde devrait descendre à {amount} le {date}.":
    "O seu saldo deverá descer para {amount} a {date}.",
  "Avec vos dépenses habituelles, votre solde pourrait descendre à {amount} le {date}.":
    "Com as suas despesas habituais, o seu saldo poderá descer para {amount} a {date}.",
  "Votre solde devrait descendre à {amount} le {date}, sous le seuil de {threshold} que vous avez choisi.":
    "O seu saldo deverá descer para {amount} a {date}, abaixo do limite de {threshold} que escolheu.",
  "Votre solde est de {amount} aujourd'hui, sous le seuil de {threshold} que vous avez choisi.":
    "O seu saldo é de {amount} hoje, abaixo do limite de {threshold} que escolheu."
};
export default messages;
