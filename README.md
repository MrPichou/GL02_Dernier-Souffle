# GL02_Dernier-Souffle

https://docs.google.com/document/d/1Jmur5UPwHRaF6O1T7HRexiFkk0rJv954r6c-_080Gd8/edit?usp=sharing

## Importer les contacts (EF02)

```sh
node bin/syncprospect.js importer export.txt contacts.vcf --commercial JDU [-o sortie.txt]
```

Le code commercial comporte 2 à 4 lettres majuscules. Le terminal demande un domaine si nécessaire et présente les conflits de coordonnées. Par défaut, le fichier créé s’appelle `export_AAAA-MM-JJ.txt`.

## Traiter les doublons (EF03)

```sh
node bin/syncprospect.js doublons export.txt [-o sortie.txt]
```

Saisissez le numéro de la fiche à garder ou `p` pour passer au doublon suivant. La fiche choisie garde les notes du groupe. Ctrl+C interrompt le traitement sans écrire l’export. Le fichier de sortie par défaut est `export_doublons.txt`.

## Exporter des domaines vers un smartphone (EF04)

```sh
node bin/syncprospect.js exporter export.txt --domaine "Boissons et fontaine à eau" [--domaine <nom> ...] [-o prospects.vcf]
```

Crée un fichier vCard 4.0 (UTF-8, fins de ligne CRLF, lignes coupées à 75 octets) avec les prospects des domaines demandés et leurs notes. `--domaine` se répète ; le nom du domaine est comparé en entier, sans tenir compte des majuscules ni des accents. Un domaine inconnu arrête la commande (la liste des domaines existants est affichée). S'il n'y a aucun prospect, aucun fichier n'est créé. Un fichier de sortie existant n'est jamais écrasé.

## Chronologie des contacts (EF07)

```sh
node bin/syncprospect.js chronologie export.txt clearwater [--domaine <nom>] [-o chronologie.html]
```

Affiche les contacts datés des prospects trouvés (même recherche qu'EF05), du plus ancien au plus récent, puis crée une frise Vega-Lite : une ligne par prospect, un point par note, une couleur par commercial (le survol d'un point affiche la note). Les fiches en doublon sont regroupées en un seul prospect. La page HTML charge Vega, Vega-Lite et Vega-Embed depuis jsDelivr, comme dans le tutoriel du cours : il faut une connexion pour l'ouvrir.
