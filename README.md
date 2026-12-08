# SyncProspect (GL02 - Projet A26 - Sujet B)

Outil en ligne de commande qui synchronise les contacts vCard des smartphones des commerciaux avec l'export texte de BaseProspect (client : RegistreTPE). Cahier des charges : `MoneyMoney - sujetB.pdf`. Spécification en ligne : https://docs.google.com/document/d/1Jmur5UPwHRaF6O1T7HRexiFkk0rJv954r6c-_080Gd8/edit?usp=sharing

L'outil travaille uniquement sur des fichiers, en local (UTF-8). Il ne se connecte à rien, ne modifie jamais un fichier d'entrée et n'écrase jamais un fichier existant.

## Installation

Prérequis : [Node.js](https://nodejs.org) 18 ou plus (Windows, macOS, Linux).

```sh
git clone https://github.com/MrPichou/GL02_Dernier-Souffle.git
cd GL02_Dernier-Souffle
npm install
```

Lancement : `node bin/syncprospect.js <commande> [options]` (ou `syncprospect <commande>` après `npm link`).

Dépendances : `colors`, ainsi que `vega`, `vega-lite` et `vega-embed` pour les graphiques (EF06, EF07), le tout installé par `npm install`. Ces trois bibliothèques sont recopiées dans chaque page HTML produite : elle s'ouvre sans connexion Internet et les données ne sont envoyées nulle part (ENF06).

## Aide

```sh
node bin/syncprospect.js              # liste des commandes
node bin/syncprospect.js <commande> --help
```

Les dates s'écrivent JJ/MM/AA. Toutes les commandes vérifient d'abord leur export avec `verifier` (EF01) et s'arrêtent à la première erreur.

## Commandes

| Commande | Exigence | Rôle |
|---|---|---|
| `verifier <fichier>` | EF01 | Vérifie un export BaseProspect ou un fichier vCard, avec le numéro de chaque ligne en erreur |
| `importer <export.txt> <contacts.vcf> --commercial <code> [-o sortie.txt]` | EF02 | Intègre les contacts d'un smartphone dans un export |
| `doublons <export.txt> [-o sortie.txt]` | EF03 | Traite les doublons, le responsable choisit la fiche à garder |
| `exporter <export.txt> --domaine <nom> [--domaine <nom> ...] [-o sortie.vcf]` | EF04 | Crée un fichier vCard 4.0 pour un téléphone |
| `chercher <export.txt> <texte> [--domaine <nom>]` | EF05 | Recherche par nom, prénom ou entreprise |
| `synthese <export.txt> [-o sortie.html]` | EF06 | Graphique des prospects par domaine et date du dernier contact |
| `chronologie <export.txt> <texte> [--domaine <nom>] [-o sortie.html]` | EF07 | Frise des contacts de un ou plusieurs prospects |
| `paralleles <export.txt> [--jours <N>]` | EF08 | Entreprises contactées par plusieurs commerciaux (90 jours par défaut) |

Exemples :

```sh
node bin/syncprospect.js verifier export.txt
node bin/syncprospect.js importer export.txt contacts.vcf --commercial JDU
node bin/syncprospect.js doublons export.txt -o export_sans_doublons.txt
node bin/syncprospect.js exporter export.txt --domaine "Boissons et fontaine à eau" -o prospects.vcf
node bin/syncprospect.js chercher export.txt clear
node bin/syncprospect.js synthese export.txt
node bin/syncprospect.js chronologie export.txt clearwater
node bin/syncprospect.js paralleles export.txt --jours 60
```

Détails utiles :

- **importer** : le code commercial comporte 2 à 4 lettres majuscules. Le terminal demande un domaine quand il ne peut pas le déduire, et présente les conflits de coordonnées (passage par `doublons`). Sortie par défaut : `export_AAAA-MM-JJ.txt`.
- **doublons** : saisir le numéro de la fiche à garder, ou `p` pour passer au doublon suivant. La fiche choisie garde les notes du groupe. Ctrl+C interrompt sans écrire de fichier. Sortie par défaut : `export_doublons.txt`.
- **exporter** : fichier vCard 4.0, lignes coupées à 75 octets. `--domaine` se répète. Domaine inconnu : arrêt avec la liste des domaines. Aucun prospect : aucun fichier créé. Sortie par défaut : `prospects.vcf`.
- **synthese** et **chronologie** : pages HTML Vega-Lite (`synthese.html`, `chronologie.html` par défaut), avec un résumé dans le terminal.

## Organisation du code

- `src/core`, `src/formats`, `src/services` : lecture/écriture des formats et traitements, sans accès au terminal (réutilisables dans le portail web, ENF02).
- `src/cli` : lecture des arguments et affichage uniquement. `bin/syncprospect.js` est le point d'entrée.

## Tests et jeux de données

```sh
npm test
```

Utilise le lanceur de tests intégré de Node (`node --test`). Les tests sont dans `test/`, avec leurs données dans `test/data/` (`export_exemple.txt` et `contacts_exemple.vcf`, tirés de l'extrait du sujet).

Les jeux de données de référence fournis par RegistreTPE sont dans `data_SujetB/` (un fichier `prosp_1.bp` par domaine). Pour les utiliser :

```sh
node bin/syncprospect.js verifier data_SujetB/BoissonsEtFontaineAEau/prosp_1.bp
```

Le fichier `BoissonsEtFontaineAEau` contient volontairement (ou par erreur) un téléphone à 11 chiffres (ligne 21) : `verifier` le signale, et les autres commandes s'arrêtent dessus, comme le demande le sujet. Corrigez la donnée dans une copie pour continuer.


## Écarts et choix par rapport au cahier des charges

- **Tolérances de `verifier`** : certains écarts à la grammaire présents dans les données de référence ne sont pas des erreurs mais des avertissements (domaine sans fiche, espace après un champ vide comme `Téléphone2 :`).
- **Un export par fichier** : les données de référence sont réparties en un fichier par domaine (`.bp`), alors que le sujet parle d'un seul `export.txt`. Chaque fichier est vérifié et traité séparément ; fusionner plusieurs fichiers en un seul export est à faire à la main.
- **Données personnelles (ENF06)** : tout reste local, rien n'est envoyé sur Internet. Les pages HTML des graphiques (EF06, EF07) contiennent les bibliothèques Vega, Vega-Lite et Vega-Embed (installées avec `npm install`) et s'ouvrent donc sans connexion.
- **Ajouts mineurs** : `importer` accepte `-o` pour le fichier de sortie, la commande `doublons` affiche aussi la ligne « Domaine » dans la comparaison, et les fiches en doublon sont regroupées en un seul prospect dans la chronologie.
- **Points de l'annexe A** (à confirmer avec RegistreTPE) : nous suivons les hypothèses du sujet. 13 domaines (« Transport » et « Transport (fret et express) » sont distincts), ordre des champs de l'extrait du sujet avec seul Nom obligatoire, code commercial accepté entre crochets à la fin d'une note, vCard 3.0 ou 4.0 acceptés en lecture. Les 13 noms sont ceux cités dans l'introduction du sujet ; les données de référence n'en contiennent que 6.
- **EF04, format vCard produit** : vCard 4.0, fins de ligne CRLF (RFC 6350), lignes pliées à 75 octets, `TEL;TYPE=cell` pour les deux premiers numéros, `N:Nom;Prénom;;;`. Les notes d'une fiche sont écrites sur une seule ligne `NOTE`, séparées par `\n`, comme dans l'exemple de Dan Smith ; le tableau du sujet parle d'une ligne par note, l'exemple et le tableau se contredisent (constante `NOTES_SUR_UNE_LIGNE` dans `src/formats/vcard.js`). Les noms de domaine de `--domaine` sont comparés sans tenir compte des accents ni de la casse, sur le nom entier.
- **EF07, frise** : les prospects sans note datée sont listés « aucun contact daté » sur la frise et dans la console ; les notes sans code commercial sont en gris.
- **Couleurs des graphiques** : elles reprennent les maquettes du sujet (figure 1 : noir, gris, gris très clair ; figure 2 : les deux premiers commerciaux en noir et gris, les notes sans code en gris très clair). Comme le sujet demande une couleur par commercial, les commerciaux suivants reçoivent d'autres couleurs, toutes différentes, pour distinguer un nombre quelconque de codes.
- **Aller-retour EF04 puis EF02** : une note déjà terminée par un code `[XXX]` (par exemple venue d'un export) garde ce code à l'import, et les notes identiques (même date et même texte) ne sont pas dupliquées, ni à l'import ni lors de la fusion des doublons (EF03).
- **Vega-Lite hors ligne** : le tutoriel du cours charge les trois bibliothèques depuis un CDN. Pour respecter ENF06, nous gardons la même structure de page (trois scripts, `<div id="vis">`, `vegaEmbed('#vis', vlSpec)`, mêmes versions) mais les bibliothèques sont recopiées dans la page. Contrepartie : chaque page HTML pèse environ 840 Ko.
