# RORPS — Repertoire Operationnel des Ressources / Professionnels de Sante

Consultation des offres de sante (ROR) et des professionnels de sante (PS Libre Acces). Deux pages : `import.html` pour charger les donnees, `consultation.html` pour les consulter.

## Fonctionnalites

- Consultation des organisations de sante, offres de soins et services (ROR)
- Consultation des professionnels de sante en exercice (PS Libre Acces)
- Recherche textuelle (nom, ville, adresse, FINESS, code postal)
- Filtres a facettes dynamiques
- Vue tableau avec tri, filtres par colonne, pagination, export CSV
- Fiches detaillees avec arborescence navigable (ROR) et fil d'Ariane
- Favoris (stockes dans localStorage)
- Filtrage PS configurable par prefixes de code commune (ex : 972 pour Martinique)
- Fonctionne entierement hors ligne apres import
- **Compatible avec `file://`**

## Import des donnees ROR

1. Ouvrir `import.html` dans le navigateur
2. **Nomenclatures** : `nomenclatures.json` se charge automatiquement (fourni dans le depot). Si le chargement echoue (Chrome en `file://`), le charger manuellement via l'input fichier
3. **Region** : choisir la region dans la liste deroulante (alimentee depuis data.gouv.fr)
4. Cliquer **Telecharger et importer** — le ZIP est telecharge, le XML extrait et importe dans IndexedDB
5. Un lien permet de **sauvegarder le XML** localement pour un reimport ulterieur hors-ligne

Source : [data.gouv.fr — ROR](https://www.data.gouv.fr/datasets/offres-de-sante-sanitaire-medico-social-et-de-ville-en-france-metropolitaine-et-drom-1)

## Import des donnees PS Libre Acces

1. Ouvrir `import.html`, onglet **PS Libre Acces**
2. Configurer les **prefixes de code commune** (defaut : `972`, modifiable pour d'autres departements/regions, separes par des virgules)
3. Cliquer **Telecharger et importer** — le fichier PS national (~760 Mo) est telecharge depuis data.gouv.fr et filtre a la volee
4. Un lien permet de **sauvegarder le fichier filtre** pour un reimport hors-ligne

Source : [data.gouv.fr — Annuaire PS](https://www.data.gouv.fr/datasets/annuaire-sante-extractions-des-donnees-en-libre-acces-des-professionnels-intervenant-dans-le-systeme-de-sante-rpps)

## Consultation

Ouvrir `consultation.html` pour rechercher dans les donnees importees. La barre de navigation permet de choisir la source (ROR / PS) et la vue (Recherche / Tableau).

## Import depuis des fichiers locaux

L'import via des fichiers deja telecharges reste possible (boutons "Importer le fichier local" dans chaque onglet).

## Mise a jour des nomenclatures

Le fichier `nomenclatures.json` est versionne dans le depot. Pour le regenerer (si les nomenclatures NOS evoluent) :

```bash
python3 fetch_nomenclatures.py   # telecharge depuis mos.esante.gouv.fr
```

## Raccourcis clavier

| Raccourci | Action |
|-----------|--------|
| `Ctrl+1` | Aller a la Recherche |
| `Ctrl+2` | Aller au Tableau |
| `Entree` | Ouvrir le premier resultat |
| `Fleches` | Naviguer dans les resultats |
| `Escape` | Effacer la recherche / fermer l'aide |
| `F1` | Aide en ligne |

## Structure

```
rorps/
├── import.html             # Import des donnees dans IndexedDB
├── consultation.html       # Consultation / recherche
├── fetch_nomenclatures.py  # Mise a jour de nomenclatures.json
├── nomenclatures.json      # Nomenclatures NOS (versionne)
└── vendor/
    └── jszip.min.js        # Extraction des ZIP ROR
```

## Technologies

- IndexedDB (stockage local)
- JSZip (extraction des archives ROR)
- Streaming fetch (filtrage PS a la volee)
