# Se connecter et sécuriser son compte

## Connexion
Saisissez votre identifiant et votre mot de passe. Le mot de passe provisoire donné par l'administrateur est **à changer tout de suite** : tant qu'il ne l'est pas, l'application n'ouvre que « Mon compte ».

Un nouveau mot de passe compte **10 caractères au minimum**.

## Double authentification (profils sensibles)
Les profils sensibles (administrateur, médecin, biologiste, caissier, direction, comptable, responsable RH) saisissent en plus un **code à 6 chiffres** :

1. À la première connexion, ajoutez un compte dans une application d'authentification (Google Authenticator, Microsoft Authenticator, FreeOTP…) en scannant le **code QR** affiché (dessiné sur votre appareil, rien n'est envoyé ailleurs) ou en saisissant la clé affichée.
2. Saisissez le code affiché pour activer la protection.
3. **Notez les 8 codes de secours** : chacun ne sert qu'une fois si vous perdez votre téléphone. Ils ne sont montrés qu'une fois.

Téléphone perdu et plus de codes de secours : demandez à un administrateur de **réinitialiser votre double authentification** ; vous recommencerez l'enrôlement.

## Enregistrer cet appareil
Cochez **« Enregistrer cet appareil »** sur votre poste ou votre téléphone personnel : pendant 30 jours, vous ne ressaisirez pas le code de double authentification, et une session inactive **se verrouille** au lieu de se fermer (le mot de passe seul la rouvre).

- Ne le cochez jamais sur un poste partagé.
- « Mon compte » liste vos appareils et permet de **les révoquer** un par un ou tous.
- Changer son mot de passe révoque tous les appareils enregistrés.

## Inactivité
Après **15 minutes sans action**, la session se ferme (ou se verrouille sur un appareil enregistré). Rien n'est perdu côté serveur.

## Notifications
La cloche de l'en-tête affiche les notifications de l'application (planning publié, demande d'absence, incident déclaré…). Elles ne contiennent jamais d'information médicale.

## Se repérer : la barre latérale
- **Votre menu s'adapte à ce que vous pouvez faire** : les écrans où vous pouvez **agir** (selon vos droits) sont en haut ; ceux que vous pouvez seulement **consulter** sont rangés, repliés, dans **« Autres écrans »** (avec leur domaine en légende). Rien n'est caché : Ctrl K les trouve tous. « Mes patients » et « Suivi des soins » n'apparaissent que pour un compte relié à une fiche de médecin.
- **Onglets** : les écrans voisins (rendez-vous, caisse, soins, pharmacie) sont aussi en onglets au-dessus de la page ; une pastille sur un onglet signale un travail en attente. En passant de Constantes à Courbes, le patient choisi est conservé.
- **Accueil** : la page d'accueil liste ce qui demande votre attention (rouge d'abord) et vos écrans du métier.
- **Chaque métier a sa pastille** : en plus des files d'attente classiques (rendez-vous, laboratoire, caisse, pharmacie, soins), le menu et l'accueil signalent ce qui attend **votre** décision, seulement si vous pouvez agir sur l'écran concerné :
  - **Direction générale** : les alertes à décider (stock critique, résultat critique non acquitté, écart de caisse, urgences en retard) ;
  - **Dépenses** : factures fournisseurs en retard ou proches de l'échéance ; **Absences et congés** : demandes à accepter ou refuser ; **Suivi des incidents** : incidents graves ou critiques non analysés dans les 7 jours ;
  - **Demandes d'imagerie** : examens à programmer, à rédiger ou à valider (les urgents d'abord) ; **Tableau des urgences** : patients au-delà du délai de leur niveau ; **Maternité** : surveillance post-partum en retard (mères accouchées depuis moins de 48 h) ; **Plan des lits** : séjours dont les 4 étapes de sortie sont faites et qui attendent la validation du médecin.
  - La ligne de l'accueil montre le premier élément (identité réduite, jamais de donnée médicale) et un bouton d'action. Les chiffres se relisent chaque minute ; pas de pastille = rien à faire. Un profil qui peut seulement consulter un écran n'y voit pas de pastille.
- **Principal** : en haut, les 4 écrans de votre métier (selon vos droits), puis les **sections** (Laboratoire, Pharmacie, Caisse…). La section de la page où vous êtes est ouverte ; cliquez sur un titre pour ouvrir ou replier les autres (votre choix est retenu sur cet appareil).
- L'écran où vous êtes est **surligné**, même sur une page de détail (dossier, séjour, intervention…).
- **Pied de barre** (toujours visible) : **Replier**. Replié, le menu n'affiche que les icônes ; survolez-en une pour lire son nom. Une pastille rouge signale un critique ou un retard, une pastille orangée un travail à traiter, une pastille grise une simple information.
- **Menu du compte** : cliquez sur vos initiales, en haut à droite. Vous y trouvez **Mon compte**, **Aide**, le **mode clair ou sombre** et **Quitter**. Le mode sombre se règle aussi par la lune de l'en-tête ; votre choix est retenu sur votre compte (voir « Mon espace »). Les impressions (étiquettes, reçus) restent toujours sur fond blanc.
- **La barre de recherche de l'en-tête** (ou **Ctrl K**, ou la touche **/**) est un point d'entrée unique : tapez un **nom de patient**, un **téléphone**, un identifiant **MED-…**, le **numéro du jour** précédé de `#` (« #42 » : le numéro que le patient lit sur son ticket), une **facture** (`FAC-…`) ou une **demande d'analyses** (`DEM-…`), ou simplement le **nom d'un écran**. Les résultats sont rangés par famille (Patients, Documents, Écrans) et seules celles que vous avez le droit de voir apparaissent.
  - **Patient** : chaque ligne montre le numéro du jour, l'**étape où il se trouve maintenant** (« Attente médecin · 09:42 », si vous avez le droit de voir cette étape), l'identifiant, l'âge et le téléphone (si vous lisez les dossiers administratifs). **Entrée** ouvre sa **fiche rapide** sans quitter l'écran ; **Maj + Entrée** (ou le bouton à droite de la ligne) ouvre directement son **dossier** : dossier médical si vous le lisez, sinon la fiche administrative, sinon l'écran de soins.
  - **Avant la première lettre**, la barre propose les patients que vous venez d'ouvrir, puis **« Reprendre »** (les cinq derniers écrans ou pages de détail que vous avez ouverts : dossier, séjour, facture… ; Entrée y retourne tel que vous l'aviez laissé), puis tous vos écrans. Ces deux listes sont gardées en mémoire de cet onglet seulement, vidées au verrouillage et à la déconnexion.
  - **Aucun patient trouvé ?** Si vous pouvez créer des dossiers, la ligne « Créer le dossier « … » » ouvre le formulaire avec le nom déjà saisi. Quand il y a plus de 6 patients, « Voir tous les patients correspondants » ouvre la liste complète.
  - Les lignes grisées datent de la lettre d'avant : **Entrée ne les ouvre pas** tant que la réponse à votre saisie n'est pas arrivée (jamais le mauvais patient).
  - Sans réseau, la recherche de patients dit qu'elle est indisponible ; les écrans restent atteignables.
- **Savoir où l'on est, revenir d'où l'on vient** : sur une **page de détail** (dossier médical, fiche patient, séjour, intervention, facture ouverte depuis une liste…), ou sur un écran ouvert par un lien d'un autre écran, une barre apparaît sous l'en-tête. À gauche, **« Retour à … »** vous ramène à l'écran **d'où vous venez**, tel que vous l'aviez laissé (onglet, recherche, filtre de l'adresse) ; à droite, le **fil d'Ariane** (domaine › écran › page) dont l'écran est cliquable. Passer d'un onglet à l'autre d'un patient (Historique, Médical, Soins) ne change pas l'endroit d'où vous venez. Après un rechargement de la page ou un lien reçu, « Retour » monte à l'écran dont dépend la page (ou à l'accueil si vous n'avez pas le droit de l'ouvrir). Les boutons **Précédent / Suivant** du navigateur restent cohérents. Un écran ouvert depuis le menu ou le saut rapide n'a pas de barre : son titre suffit.
- **Titre de l'onglet du navigateur** : il nomme l'endroit précis (« Dossier médical MED-000123 · Polyclinique Hèrè », « Facture FAC-… »), jamais le nom d'un patient, pour retrouver le bon onglet quand plusieurs sont ouverts. L'écran verrouillé le remet au nom de l'application.
- **Épingler un écran** : dans le saut rapide, **Ctrl Entrée** sur l'écran choisi (ou la punaise à droite de la ligne, au toucher et à la souris) l'épingle en tête de « Principal » ; refaites le geste pour le retirer. Jusqu'à 8 écrans ; les épinglés sont **un réglage de votre compte** (ils vous suivent sur tous vos appareils, voir « Mon espace »), et « Principal » se complète avec vos écrans par défaut jusqu'à 4.
- **Tablette** (largeur de 720 à 1099 px) : le menu reste en icônes ; « Déplier » l'ouvre par-dessus la page. **Téléphone** : bouton « menu » en haut à gauche ; Échap ou un toucher à côté referme le menu.
- Au clavier, le premier arrêt de tabulation est « Aller au contenu » : il évite de parcourir tout le menu.

## Votre première journée : une liste de gestes qui se coche toute seule
En haut de l'accueil, tant que le **mode découverte** est actif, la carte **« Votre première journée »** propose les quelques gestes qui font entrer dans votre métier : réserver un rendez-vous, encaisser une facture, valider un résultat, délivrer une ordonnance… La liste est **choisie d'après vos droits** (jamais d'après un nom de profil) : on ne vous propose que ce que vous avez le droit de faire. Un profil qui ne fait que consulter n'a que « Régler votre espace ».
- **Rien ne se coche à la main** : un geste est « fait » quand l'application voit que **votre compte** l'a réellement fait (par exemple « Fait le 17 nov. »). Ce que font les autres comptes ne compte jamais.
- Le premier geste pas encore fait est mis en avant avec **Commencer** ; les suivants ont **Ouvrir**. Le bouton n'apparaît que si vous pouvez ouvrir l'écran concerné ; chaque ligne dit en une phrase où cliquer et ce qu'il faut savoir.
- **Repères de votre métier** (sous la liste) reprend les trois repères de l'aide ; « Guide complet » ouvre le chapitre du métier.
- Quand « À traiter maintenant » est vide, l'accueil ne vous laisse pas devant un écran creux : il vous propose **la prochaine étape** de la liste.
- Tout fait ? La carte le dit ; **Masquer** la retire (réaffichage : « Réafficher les premiers pas » en bas de l'accueil, ou Mon compte → Mon espace). Il n'y a rien à ressaisir : la liste se relit à chaque ouverture de l'accueil.

## Ma situation : les chiffres de votre unité sur l'accueil
Sous « À traiter maintenant », le bloc **« Ma situation »** répond à « où en est mon service ? » avec quelques chiffres vivants (six au plus), **choisis d'après vos droits de lecture** : la caisse voit l'encaissé du jour et les impayés, le laboratoire les demandes reçues et les résultats critiques à acquitter, les urgences les patients présents, la pharmacie les produits sous le seuil, un médecin ses propres patients vus, la direction patients, recettes, impayés et lits… Un profil qui ne lit aucune unité n'a pas ce bloc.
- **Chaque chiffre se compare à la veille à la même heure** (« +25 % », « −3 », « = »), pas à la journée entière d'hier : à 10 h on compare 10 h avec 10 h. La flèche est verte ou rouge selon ce qui est une bonne nouvelle (plus d'encaissé = bien, plus d'impayés = mal) ; elle reste grise quand la hausse n'est ni l'un ni l'autre (nombre de rendez-vous). Un état à l'instant (impayés, patients présents, résultats critiques) n'a **pas** de comparaison inventée.
- Une **bordure orange ou rouge** signale ce qui demande attention (résultat critique non acquitté, rupture de stock, urgences au-delà du délai, analyse d'incident en retard).
- **Cliquez un chiffre** pour ouvrir l'écran où l'on creuse (si vous pouvez l'ouvrir ; sinon il reste lisible, sans lien).
- Que des **agrégats** : jamais le nom ni le code d'un patient. Les chiffres se relisent chaque minute (« Mis à jour à … »), et un calcul est partagé entre tous les postes pendant 45 secondes au plus.
- Le bloc se **monte, se descend ou se masque** comme les autres (« Personnaliser ») ; masqué, il ne coûte rien et ne cache jamais une urgence (« À traiter maintenant » garde son rappel rouge).
## Mon espace : un accueil à votre façon, sur tous vos appareils
Vos réglages personnels sont **enregistrés sur votre compte**, pas sur l'ordinateur : ouvrez l'application sur le poste de l'accueil, sur votre téléphone ou sur un poste de garde, vous retrouvez la même chose. Ils ne changent **jamais vos droits** (un écran épinglé ou choisi au démarrage que vous ne pouvez plus ouvrir est simplement ignoré).
- **Personnaliser l'accueil** : bouton « Personnaliser » en haut de l'accueil. Chaque bloc (**À votre poste**, **À traiter maintenant**, **Ma situation**, **Vos écrans**) se monte, se descend ou se masque. Si vous masquez « À traiter maintenant » alors qu'une pastille rouge existe, l'accueil vous le rappelle en une ligne : personnaliser n'efface jamais une urgence.
- **Vos écrans** : en mode « Personnaliser », chaque carte a un bouton **Épingler** (puis ◀ ▶ pour l'ordre) et la liste « Ajouter un écran » propose les autres écrans que vous pouvez ouvrir. Jusqu'à 8 épinglés.
- **Ouvrir l'application sur…** : choisissez l'écran où vous arrivez à la connexion (la caisse, le planning, le suivi du laboratoire…). Une seule fois par session : le lien « Accueil » du menu mène ensuite à l'accueil.
- **Mémoire des écrans** : l'étendue du Parcours (« Mes voies » ou « Tout l'établissement ») et la file choisie au Suivi des demandes du laboratoire (À prélever / À saisir / À valider) sont retrouvées telles que vous les avez laissées. « Mon compte » permet de les oublier.
- **Confort d'affichage (Dense · Normal · Grand)** : change l'échelle de **toute l'application** d'un coup (texte, espacements, hauteur des boutons et des lignes de liste). **Dense** : environ un tiers de lignes en plus à l'écran, pour la souris (sur un écran tactile il est ignoré : les boutons gardent leur taille tactile). **Grand** : texte agrandi, boutons de 52 px, bordures et textes secondaires plus contrastés, appui plus franc : pour les gants, une tablette de salle, une pièce très lumineuse ; associé au mode sombre, il sert de « poste de garde de nuit ». Deux endroits : **Mon compte → Mon espace** (le réglage suit votre compte sur tous vos appareils, plus un réglage **« Sur cet appareil »** qui le remplace : une tablette de salle reste en « Grand » quel que soit le compte qui s'y connecte) et le **menu de vos initiales** (« Affichage sur cet appareil », changement immédiat).
- **Mon compte → Mon espace** réunit tout : apparence (clair, sombre, automatique), confort d'affichage, écran de démarrage, mode découverte, mémoire des écrans et **« Rétablir tous mes réglages »**. Si le réseau coupe, vos changements restent à l'écran et partent dès son retour.

## Ce que montre « À votre poste »
La liste de l'accueil est **la file de « Suivant »** : mêmes patients, même ordre, et « Commencer par … » ouvre le premier de la liste. Elle n'apparaît que si vous agissez à une étape (le secrétariat, qui n'agit pas à la prise de constantes, ne l'a pas).

## « Suivant » : enchaîner les patients de votre poste
Si vous agissez à un poste (constantes, consultation, examens, pharmacie, caisse), l'en-tête porte un bouton **« Suivant »** avec le nombre de patients qui vous attendent. Un clic, ou **Alt + S**, ouvre directement l'écran du prochain patient : plus besoin de revenir à la liste.

- **L'ordre est celui du poste** : les patients prioritaires, puis ceux qui attendent depuis trop longtemps, puis les plus anciens. Un médecin ne se voit proposer que **ses** patients, dans l'ordre de « Appeler le patient suivant ».
- **Quand l'étape est faite** (constantes enregistrées, facture réglée, demande validée…), une carte **« Étape terminée »** apparaît en bas de l'écran et nomme le suivant, avec le bouton pour l'ouvrir. Rien ne s'ouvre tout seul.
- **« Passer »** propose le patient d'après sans rien modifier : le patient passé reste dans la file de vos collègues et vous est reproposé à la prochaine connexion.
- Les **urgences** n'y figurent pas (le niveau de triage décide : utilisez le tableau des urgences). À la **pharmacie**, le bouton ouvre la dispensation mais la carte « Étape terminée » n'apparaît pas encore.
- Deux personnes au même poste peuvent se voir proposer le même patient : la seconde trouve l'étape déjà faite et sa file se met à jour.

## Annoncer un patient en salle d'attente
Chaque patient arrivé a un **numéro du jour**. Là où vous agissez (constantes, consultation, examens, pharmacie, caisse), le **porte-voix « Annoncer »** affiche son numéro sur l'écran de la salle d'attente : dans l'en-tête à côté de « Suivant », dans la carte « Étape terminée », et sur chaque ligne du Parcours (le bouton porte le numéro ; il se teinte une fois le patient appelé, et vous pouvez rappeler).

- L'écran de la salle d'attente affiche le numéro et la destination pendant 10 minutes. **Ouvrir un patient ne l'appelle jamais** : c'est toujours un geste de votre part.
- Un patient **sans numéro** (venu sans rendez-vous) : le bouton d'imprimante lui en donne un et propose d'imprimer son ticket.
- On ne peut appeler que vers une étape où l'on agit, et seulement un patient qui s'y trouve.

## Fiche rapide d'un patient
- **Cliquez sur le nom d'un patient** (souligné en pointillés) dans une liste ou un en-tête : une fiche s'ouvre sur le côté, **sans quitter l'écran où vous travaillez**. Échap ou le fond grisé la referme ; au téléphone elle occupe tout l'écran.
- Elle montre **seulement ce que votre profil a le droit de voir** : coordonnées et couverture, prochain rendez-vous, reste à payer et factures ouvertes, puis, pour le personnel médical, les allergies (bande rouge), antécédents, traitements en cours et dernières constantes (valeurs hors norme signalées). Une section absente n'est pas une erreur : votre profil n'y a pas accès.
- Les boutons du bas dépendent de vos droits : **Prendre un rendez-vous** (le panneau de réservation s'ouvre avec le patient déjà choisi, depuis n'importe quel écran), puis les **vues du patient**, toujours sous le même nom : **Historique**, **Médical**, **Soins**, **Administratif** (seulement celles que vous pouvez lire), et **Voir les factures** (ouvre la facture dans « À encaisser »). Voir « Le dossier d'un patient : quatre vues, un seul fil » dans l'aide « Accueil et dossiers patients ».
- La fiche est en **lecture seule** ; l'ouverture d'une fiche est tracée comme la consultation du dossier. Elle demande une connexion : hors ligne, elle le dit et propose de réessayer.
- Dans les listes où une ligne entière est cliquable (tableau des urgences, plan des lits, planning du bloc, agenda), ouvrez d'abord la ligne : la fiche rapide se trouve sur le nom du patient de la page de détail.

## Travailler sans réseau
L'application peut s'**installer** (menu du navigateur, « Installer l'application »). Sans réseau, l'écran se recharge ; la pastille « Hors ligne » s'affiche. Seuls les soins infirmiers et les visites à domicile se saisissent hors ligne (file d'envoi) ; les autres actions demandent une connexion et le disent clairement.
