# Comptabilité

- **Dépenses et fournisseurs** : pièce jointe contrôlée ; règlements partiels possibles.
- **Tiers payants** : bordereaux, règlement, rejets (motif obligatoire).
- **Rapprochements** : caisse, banque, mobile money ; import d'un relevé CSV, justification des écarts.
- **Plan de comptes** : les comptes, la correspondance « où vont les écritures » (par exemple un compte de produits propre à la pharmacie) et les **soldes d'ouverture**. Les valeurs de départ sont des défauts à **faire valider par votre comptable**.
- **Exports** : écritures d'une période au format du logiciel du comptable (CSV générique, Excel, FEC, Sage 100, Odoo, ou **profil personnalisé** : colonnes, séparateur, encodage, dates). Les préréglages marqués « à valider » doivent être confirmés avec un fichier d'essai du comptable. Balance, grand livre et journaux en Excel ou PDF.
- **Charge de personnel** : enregistre une fois par mois les honoraires et gardes calculés par la RH (droits « dépenses » et « honoraires »).

Un export est refusé tant qu'une journée de caisse de la période n'est pas clôturée.

## TVA
Désactivée par défaut. Activée (Paramétrage → Règles), elle est **ventilée dans les écritures seulement** (comptes 443 et 445) pour les natures d'actes cochées ; les montants de facture ne changent pas. Une facture fournisseur peut porter sa TVA incluse (champ facultatif « dont TVA »). À valider avec le comptable.
