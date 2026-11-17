# Accueil et dossiers patients

## Rechercher
La recherche ignore les accents, la casse et les espaces ; elle trouve par nom, téléphone ou identifiant (`MED-000000`).

**Depuis n'importe quel écran**, la barre de l'en-tête (Ctrl K, ou la touche **/**) fait la même recherche sans changer de page : tapez, regardez le numéro du jour et l'étape en cours de chaque patient, **Entrée** ouvre sa fiche rapide. **« #42 »** retrouve le patient dont le numéro du jour est 42 (le patient dit « j'ai le numéro 42 »). Si personne ne correspond, « Créer le dossier » reprend ce que vous avez tapé.

## Le dossier d'un patient : quatre vues, un seul fil
Un patient existe dans plusieurs modules (rendez-vous, médecin, soins, laboratoire, caisse…). Pour ne pas chercher où est quoi, **tous les écrans centrés sur un patient portent la même barre de vues**, sous le même nom, en haut de la page :

- **Historique** : le fil de tout ce qui lui est arrivé, du plus récent au plus ancien, jour par jour (rendez-vous, consultations, analyses, imagerie, ordonnances, factures, séjours, urgences, bloc, maternité, domicile). Ouvert à tout profil qui lit au moins un module.
- **Administratif** : coordonnées, couverture, rendez-vous, factures (droit « Dossier administratif · voir »).
- **Médical** : le dossier du médecin (droit « Dossier médical · voir »).
- **Soins** : l'écran de l'infirmier (soins, constantes, courbes, transmissions).

Une vue que votre profil ne peut pas lire n'apparaît pas ; s'il n'en reste qu'une, la barre disparaît. On y arrive depuis la fiche rapide (boutons du bas), la recherche (**Maj + Entrée** ouvre la vue de votre métier, ou l'Historique) ou l'adresse `/patients/MED-…/historique`.

**Dans l'Historique** : les puces (Rendez-vous, Analyses, Factures…) filtrent par type, et ne proposent que les types que vous avez le droit de lire. Chaque ligne donne le type, un titre, l'étape (« Validé », « Reste dû 4 000 FCFA »…) et l'heure ; **cliquer une ligne ouvre l'écran du module concerné** (la facture à la caisse, la demande au laboratoire, le séjour…) si vous pouvez le lire, sinon la ligne reste un simple résumé. Le fil se charge par pages en défilant. Le bandeau rappelle les allergies (profils médicaux) et l'étape du parcours du jour.

Ce que l'Historique **ne montre jamais** : valeurs de résultats, comptes rendus, montants autres que le reste dû, noms de caissiers ou de soignants exécutants. Ce sont des résumés ; le détail reste dans l'écran du module, derrière son propre droit. L'ouverture de l'Historique est tracée dans le journal d'audit.

## Créer un dossier
Renseignez l'identité, la date de naissance (ou l'âge estimé) et un téléphone. Si un dossier ressemble (même nom proche ou même téléphone), l'application **le signale** : vous décidez de créer quand même ou d'ouvrir l'existant.

## Corriger une fiche
Sur la fiche d'un patient, **« Corriger la fiche »** (droit « Dossier administratif · modifier ») rouvre le formulaire pré-rempli : nom, prénoms, sexe, naissance ou âge, téléphone, adresse, contact d'urgence, couverture. L'identifiant (MED-…) ne change jamais. La correction est tracée dans le journal d'audit. Le **sexe n'est plus pré-sélectionné** à la création : il faut le choisir, sinon le dossier ne s'enregistre pas.

## Fusionner deux dossiers
Réservé au droit « fusion ». Choisissez le dossier conservé (A) et, groupe de champs par groupe de champs, les valeurs à garder. Les rendez-vous, factures, séjours, consultations… passent sur le dossier conservé et l'ancien identifiant y redirige.

- Si **les deux dossiers ont un compte du portail**, celui du dossier conservé reste actif et l'autre est **désactivé** (jamais supprimé).
- Si un seul en a un, il suit le dossier conservé.
- La fusion est refusée si les deux dossiers ont chacun un séjour en cours ou une grossesse en cours.

## Portail du patient
- **Identité vérifiée** : contrôlez une pièce d'identité puis confirmez.
- **Code portail** : après vérification, remettez en main propre le code qui active l'accès aux résultats (valable 72 h, affiché une seule fois).
- **Mot de passe oublié** : remettez le **code de nouveau mot de passe** (valable 24 h, usage unique) ; le patient le saisit lui-même.
- Un **accompagnant** invité par le patient se confirme au guichet : le code d'accès qui s'affiche lui est remis en main propre (le téléphone de l'accompagnant est obligatoire).

## Impressions
La fiche et la feuille d'admission s'impriment en PDF.

## Accompagnants invités depuis le portail
La fiche du patient liste ses accompagnants. **Confirmer l'accompagnant** (pièce d'identité contrôlée, numéro de téléphone obligatoire) fait apparaître son **code d'accès** une seule fois : remettez-le en main propre (valable 72 h). L'accompagnant n'a jamais accès aux résultats.
