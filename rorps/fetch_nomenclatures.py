#!/usr/bin/env python3
"""Télécharge les nomenclatures NOS nécessaires et produit nomenclatures.json."""

import json
import sys
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

# Mapping OID -> TRE name (vérifié sur mos.esante.gouv.fr)
OID_TO_TRE = {
    "1.2.250.1.213.1.1.4.344": "TRE_R283-NiveauConfidentialite",
    "1.2.250.1.213.1.6.1.8":   "TRE_R66-CategorieEtablissement",
    "1.2.250.1.213.1.6.1.44":  "TRE_R72-FinessStatutJuridique",
    "1.2.250.1.213.1.6.1.45":  "TRE_R73-ESPIC",
    "1.2.250.1.213.1.6.1.64":  "TRE_R69-FinessAgregatStatutJuridiqueNiv2",
    "1.2.250.1.213.1.6.1.104": "TRE_R88-TerritoireSante",
    "1.2.250.1.213.2.23":      "TRE_R13-CommuneOM",
    "1.2.250.1.213.3.3.1":     "TRE_R200-CanalCommunication",
    "1.2.250.1.213.3.3.2":     "TRE_R201-TypeDivisionTerritoriale",
    "1.2.250.1.213.3.3.3":     "TRE_R202-AccessibiliteLieu",
    "1.2.250.1.213.3.3.4":     "TRE_R203-StatutLieu",
    "1.2.250.1.213.3.3.7":     "TRE_R206-TypeContact",
    "1.2.250.1.213.3.3.8":     "TRE_R207-TypeOrganisationInterne",
    "1.2.250.1.213.3.3.12":    "TRE_R211-ActiviteOperationnelle",
    "1.2.250.1.213.3.3.13":    "TRE_R213-ModePriseEnCharge",
    "1.2.250.1.213.3.3.17":    "TRE_R227-ChampActivite",
    "1.2.250.1.213.3.3.23":    "TRE_R236-ModeGestion",
    "1.2.250.1.213.3.3.27":    "TRE_R238-OuvertureAnnuelle",
    "1.2.250.1.213.3.3.29":    "TRE_R239-PublicPrisEnCharge",
    "1.2.250.1.213.3.3.31":    "TRE_R240-TemporaliteAccueil",
    "1.2.250.1.213.3.3.33":    "TRE_R241-AideFinanciere",
    "1.2.250.1.213.3.3.35":    "TRE_R242-TypeHabitation",
    "1.2.250.1.213.3.3.39":    "TRE_R244-CategorieOrganisation",
    "1.2.250.1.213.3.3.50":    "TRE_R252-TypeHoraire",
    "1.2.250.1.213.3.3.52":    "TRE_R253-TypeMaternite",
    "1.2.250.1.213.3.3.67":    "TRE_R287-NatureContact",
}

BASE_URL = "https://mos.esante.gouv.fr/NOS"


def fetch_tre(tre_name):
    """Télécharge un TRE XML et retourne {code: displayName}."""
    url = f"{BASE_URL}/{tre_name}/{tre_name}.xml"
    resp = urllib.request.urlopen(url, timeout=30)
    content = resp.read()
    root = ET.fromstring(content)

    values = {}
    for elem in root.iter():
        if elem.tag.endswith("Concept"):
            code = elem.get("code")
            display = elem.get("displayName")
            if code and display:
                values[code] = display
    return values


def main():
    output = {}
    total = len(OID_TO_TRE)

    for i, (oid, tre_name) in enumerate(OID_TO_TRE.items(), 1):
        print(f"[{i}/{total}] {tre_name}...", end=" ", flush=True)
        try:
            values = fetch_tre(tre_name)
            output[oid] = {"name": tre_name, "values": values}
            print(f"{len(values)} codes")
        except Exception as e:
            print(f"ERREUR: {e}")
            output[oid] = {"name": tre_name, "values": {}}

    out_path = Path(__file__).parent / "nomenclatures.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"\n=> {out_path} ({len(output)} nomenclatures)")


if __name__ == "__main__":
    main()
