# Relève des équipes

## À quoi ça sert
À chaque changement d’équipe, la nouvelle équipe doit savoir **ce qui s’est passé** chez les patients présents (hospitalisés et aux urgences) : un soin non fait, une constante hors norme, une allergie ajoutée, un résultat critique, un traitement modifié, un nouvel admis, une sortie prévue. L’écran **Relève** le rassemble, patient par patient, le plus urgent d’abord, au lieu de parcourir cinq écrans.

## Lire la relève
- **Depuis** : « Équipe précédente » (la nuit si vous arrivez le matin), « 12 dernières heures », « 24 dernières heures », ou « Depuis ma dernière relève » dès que vous en avez pris une. La fenêtre est calculée par le serveur.
- Chaque carte porte le **lit**, le nom (cliquez pour la fiche rapide), l’âge, les **allergies** et des **drapeaux** : rouge = alerte (constantes hors norme, résultat critique non acquitté, allergie nouvelle, urgence en retard), orange = à surveiller (soins en retard ou non faits, constantes anciennes), bleu = information (transmissions, résultats validés, traitement modifié, nouvel admis, sortie prévue).
- Dépliez une carte pour le détail par famille. Les cartes en alerte ou à surveiller s’ouvrent d’elles-mêmes. Les valeurs des résultats et les comptes rendus ne sont **jamais** affichés ici : ouvrez le dossier.
- Les familles affichées dépendent de **vos droits** : soins (`prescriptions_soins.voir`), constantes, transmissions, résultats et traitement (`dossier_medical.voir`), mouvements de lit (`hospitalisation.voir`). Sans le droit, la famille n’apparaît pas.

## Relever et prendre la relève
1. **Relever** un patient : vous marquez que vous en avez pris connaissance. C’est personnel (vos collègues ne le voient pas). Si un fait nouveau arrive ensuite, le patient redevient « à relever ».
2. **J’ai pris la relève** marque tous les patients à relever d’un coup, après confirmation, et enregistre l’heure (tracée dans le journal d’audit). La prochaine fois, « Depuis ma dernière relève » repart de là.
3. Un médecin voit d’abord **ses** patients (« Mes patients ») et peut passer à « Tous ».

## Imprimer
Le bouton **Imprimer** déplie tout et lance l’impression du navigateur : utile pour la relève sur papier.

## Bon à savoir
- L’écran se met à jour chaque minute ; seule l’ouverture ou un changement de fenêtre est tracé.
- Pour écrire une transmission, ouvrez « Soins et transmissions » dans la carte du patient.
