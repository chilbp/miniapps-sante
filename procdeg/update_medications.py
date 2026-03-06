#!/usr/bin/env python3
"""
Script de mise à jour des médicaments depuis la BDPM (Base de Données Publique des Médicaments).
Télécharge les fichiers officiels et les convertit en JSON pour IndexedDB.

Usage:
    python3 update_medications.py              # Utilise les fichiers locaux
    python3 update_medications.py --download   # Télécharge depuis la BDPM

Source: https://base-donnees-publique.medicaments.gouv.fr/
"""
import argparse
import csv
import json
import urllib.request
import ssl
import sys
from pathlib import Path
from datetime import datetime


# URLs officielles de la BDPM
BDPM_URLS = {
    "CIS_bdpm": "https://base-donnees-publique.medicaments.gouv.fr/index.php/download/file/CIS_bdpm.txt",
    "CIS_CIP_bdpm": "https://base-donnees-publique.medicaments.gouv.fr/index.php/download/file/CIS_CIP_bdpm.txt",
}


def download_file(url, dest_path):
    """Télécharge un fichier depuis une URL."""
    print(f"  Téléchargement: {url[:70]}...")
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
        req = urllib.request.Request(url, headers=headers)
        # Contexte SSL permissif (le site BDPM a parfois des problèmes de certificat)
        ctx = ssl.create_default_context()
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        with urllib.request.urlopen(req, timeout=120, context=ctx) as response:
            content = response.read()
            with open(dest_path, 'wb') as f:
                f.write(content)
        size_kb = dest_path.stat().st_size / 1024
        print(f"  OK ({size_kb:.0f} KB)")
        return True
    except Exception as e:
        print(f"  ERREUR: {e}")
        return False


def read_csv_file(filename, headers, encoding='ISO-8859-15'):
    """Lit un fichier CSV/TSV."""
    data = []
    try:
        with open(filename, 'r', newline='', encoding=encoding) as file:
            reader = csv.reader(file, delimiter='\t')
            for row in reader:
                if len(row) >= len(headers):
                    item = dict(zip(headers, row[:len(headers)]))
                    data.append(item)
    except UnicodeDecodeError:
        with open(filename, 'r', newline='', encoding='utf-8') as file:
            reader = csv.reader(file, delimiter='\t')
            for row in reader:
                if len(row) >= len(headers):
                    item = dict(zip(headers, row[:len(headers)]))
                    data.append(item)
    return data


def get_dispo_alerts(local_file):
    """Charge les alertes de disponibilité depuis le fichier local."""
    if not local_file.exists():
        print("  Fichier de disponibilité non trouvé, alertes ignorées")
        return {}

    print(f"  Lecture: {local_file.name}")
    dispo = read_csv_file(
        local_file,
        ['cis', 'cip13', 'code_dispo', 'dispo', 'date_debut', 'date_maj', 'date_fin', 'url']
    )

    dispo_dict = {}
    for d in dispo:
        cis = d['cis']
        if cis not in dispo_dict:
            dispo_dict[cis] = d
    return dispo_dict


def get_medications(cis_file, dispo_file=None):
    """Charge et formate les médicaments."""
    print(f"  Lecture: {cis_file.name if hasattr(cis_file, 'name') else cis_file}")
    medocs = read_csv_file(cis_file, ['cis', 'nom', 'forme', 'voies'])

    dispo_dict = {}
    if dispo_file and dispo_file.exists():
        dispo_dict = get_dispo_alerts(dispo_file)

    result = []
    for m in medocs:
        voies = [v.strip() for v in m['voies'].split(';') if v.strip()]

        med = {
            'cis': m['cis'],
            'nom': m['nom'],
            'forme': m['forme'],
            'voies': voies,
            'search': m['nom'].lower(),
            'subtitle': m['forme'],
            'domaine': 'Spécialités pharmaceutiques'
        }

        if m['cis'] in dispo_dict:
            mdispo = dispo_dict[m['cis']]
            try:
                code = int(mdispo['code_dispo'])
                if code <= 3:
                    med['alerte'] = mdispo['dispo']
                    med['alerte_class'] = 'warning' if code == 2 else 'danger'
            except (ValueError, KeyError):
                pass

        result.append(med)

    return result


def main():
    parser = argparse.ArgumentParser(
        description='Mise à jour des médicaments depuis la BDPM'
    )
    parser.add_argument(
        '--download', '-d',
        action='store_true',
        help='Télécharger les fichiers depuis la BDPM (sinon utilise les fichiers locaux)'
    )
    args = parser.parse_args()

    print("=" * 60)
    print("Mise à jour des données BDPM pour Procdeg")
    print("=" * 60)

    base_dir = Path(__file__).parent / "data" / "sources"
    output_file = Path(__file__).parent / "data" / "prescriptibles.json"

    if args.download:
        print("\nMode: TÉLÉCHARGEMENT depuis la BDPM")
        print("-" * 40)

        # Créer les dossiers si nécessaire
        medic_dir = base_dir / "medicaments"
        medic_dir.mkdir(parents=True, exist_ok=True)

        # Télécharger CIS_bdpm.txt
        cis_file = medic_dir / "CIS_bdpm.txt"
        if not download_file(BDPM_URLS["CIS_bdpm"], cis_file):
            print("Échec du téléchargement. Abandon.")
            sys.exit(1)

        # Fichier local pour les alertes de disponibilité (non disponible en téléchargement)
        dispo_file = medic_dir / "CIS_CIP_Dispo_Spec.txt"

        print("\n1. Chargement des médicaments...")
        medications = get_medications(cis_file, dispo_file)
        print(f"   {len(medications)} médicaments chargés")

        generate_output(medications, output_file)
    else:
        print("\nMode: FICHIERS LOCAUX")
        print("-" * 40)

        cis_file = base_dir / "medicaments" / "CIS_bdpm.txt"
        dispo_file = base_dir / "medicaments" / "CIS_CIP_Dispo_Spec.txt"

        if not cis_file.exists():
            print(f"ERREUR: {cis_file} non trouvé")
            print("Utilisez --download pour télécharger depuis la BDPM")
            sys.exit(1)

        print("\n1. Chargement des médicaments...")
        medications = get_medications(cis_file, dispo_file)
        print(f"   {len(medications)} médicaments chargés")

        generate_output(medications, output_file)


def generate_output(medications, output_file):
    """Génère le fichier JSON final."""
    output = {
        'version': '1.0',
        'generated': datetime.now().isoformat(),
        'medications': medications
    }

    output_file.parent.mkdir(parents=True, exist_ok=True)

    print("\n2. Génération du fichier JSON...")
    with open(output_file, 'w', encoding='utf-8') as f:
        json.dump(output, f, ensure_ascii=False, separators=(',', ':'))

    size_mb = output_file.stat().st_size / (1024 * 1024)
    print(f"\n{'=' * 60}")
    print(f"Fichier généré: {output_file}")
    print(f"Taille: {size_mb:.2f} MB")
    print(f"{len(medications)} médicaments")
    print(f"{'=' * 60}")


if __name__ == '__main__':
    main()
