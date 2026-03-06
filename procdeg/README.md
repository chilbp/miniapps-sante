# Procdeg — Prescriptions médicales

Application de gestion des prescriptions médicales fonctionnant entièrement dans le navigateur. Recherche parmi ~15 700 médicaments (base BDPM), posologie MASN (Matin-Après-midi-Soir-Nuit), actes de soins paramédicaux, impression directe.

## Fonctionnalités

- Gestion des patients (création, modification, archivage)
- Prescriptions de médicaments avec posologie MASN
- Actes de soins paramédicaux (Kiné, Ergo, Orthophonie, Infirmier…)
- Recherche rapide dans 15 700+ médicaments (base BDPM)
- Fréquence personnalisable (quotidien, intervalle, jours de la semaine)
- Glisser-déposer pour réordonner les prescriptions
- Impression : plan de soins 7 jours ou 3 jours détaillés (M-A-S-N)
- Export/Import des données patients en JSON
- Mode hors-ligne (PWA avec Service Worker si serveur)
- **Compatible avec `file://`** (ouverture directe dans le navigateur)

## Premier lancement

1. Ouvrir `import.html` dans le navigateur
2. **Onglet Médicaments** : les ~15 700 médicaments se chargent automatiquement depuis `data/prescriptibles.json`. Si le chargement échoue (Chrome en `file://`), sélectionner le fichier manuellement ou glisser un `CIS_bdpm.txt` téléchargé depuis la BDPM
3. **Onglet Actes de soins** : les actes par défaut se chargent depuis `data/actes.json`. L'éditeur intégré permet de personnaliser les catégories et actes
4. Ouvrir `index.html` pour utiliser l'application
5. Configurer le nom du prescripteur dans les paramètres (icône engrenage)

## Utilisation

1. **Créer un patient** : cliquer Nouveau sur la page Prescrire, remplir le formulaire
2. **Ajouter des prescriptions** : rechercher dans la barre (`/` pour focus), configurer posologie et fréquence
3. **Sauvegarder** : icône disquette (brouillon) ou icône validation (signer l'ordonnance)
4. **Imprimer** : page Imprimer, sélectionner les patients, choisir le format, imprimer

## Mise à jour des médicaments

**Depuis le navigateur** : télécharger `CIS_bdpm.txt` depuis [la BDPM](https://base-donnees-publique.medicaments.gouv.fr/), puis le charger dans l'onglet Médicaments de `import.html`.

**Via le script** (pour régénérer `prescriptibles.json` dans le dépôt) :

```bash
python3 update_medications.py --download
```

## Raccourcis clavier

| Raccourci | Action |
|-----------|--------|
| `Ctrl+S` | Enregistrer la prescription |
| `/` | Rechercher un médicament |
| `Escape` | Fermer les dialogues |
| `F1` | Aide en ligne |

## Structure

```
procdeg/
├── import.html             # Import des données dans IndexedDB
├── index.html              # Application principale (SPA)
├── update_medications.py   # Mise à jour de prescriptibles.json
├── manifest.json           # Manifest PWA
├── sw.js                   # Service Worker (offline, si serveur)
├── css/
│   ├── variables.css       # Variables CSS
│   ├── components.css      # Composants réutilisables
│   ├── layout.css          # Mise en page
│   ├── app.css             # Styles application
│   └── print.css           # Styles impression
├── js/
│   ├── app.js              # Logique applicative
│   ├── db.js               # Couche IndexedDB (Dexie.js)
│   └── utils/              # Utilitaires (DOM, validation)
├── vendor/                 # Libs tierces (Dexie, Pico CSS, Autocomplete)
└── data/
    ├── prescriptibles.json # Base médicaments (~4 Mo)
    ├── actes.json          # Actes de soins par défaut
    └── sources/            # Fichiers BDPM bruts (non versionnés)
```

## Technologies

- Pico CSS (framework CSS)
- Algolia Autocomplete (recherche)
- Dexie.js (wrapper IndexedDB)
- Font Awesome (icônes, CDN)
- Service Worker (PWA, si serveur HTTP)
