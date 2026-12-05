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
