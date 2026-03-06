/**
 * Procdeg - Database Layer
 * Gestion IndexedDB avec Dexie.js
 * Patients, médicaments, paramètres
 */

window.Procdeg = window.Procdeg || {};

// Initialisation de la base de données Dexie
const db = new Dexie('ProcdegDB');

db.version(2).stores({
    patients: 'id',
    medications: 'cis',
    autres: '++id',
    settings: 'key'
});

/**
 * Classe de gestion de la base de données
 */
Procdeg.Database = class Database {
    constructor() {
        this.db = db;
        this.initialized = false;
    }

    // ==================== INITIALIZATION ====================

    /**
     * Vérifie si les médicaments sont chargés
     * @returns {Promise<boolean>}
     */
    async hasMedications() {
        const count = await db.medications.count();
        return count > 0;
    }

    /**
     * Initialise la base de données
     */
    async init() {
        if (this.initialized) return;

        // Charger les paramètres par défaut
        const user = await this.getSetting('currentUser');
        if (!user) {
            await this.setSetting('currentUser', {
                nom: 'Prescripteur',
                prenom: 'Non configuré'
            });
        }

        this.initialized = true;
    }

    /**
     * Charge les médicaments depuis un objet JSON
     * @param {Object} data - Données {medications, version, generated}
     * @param {Function} progressCallback - Callback de progression (0-100)
     */
    async loadMedicationsFromData(data, progressCallback = null) {
        try {
            const total = data.medications.length;
            let processed = 0;

            await db.medications.clear();

            const batchSize = 1000;
            for (let i = 0; i < data.medications.length; i += batchSize) {
                const batch = data.medications.slice(i, i + batchSize);
                await db.medications.bulkAdd(batch);
                processed += batch.length;
                if (progressCallback) {
                    progressCallback(Math.round((processed / total) * 100));
                }
            }

            if (progressCallback) progressCallback(100);

            await this.setSetting('dataVersion', data.version);
            await this.setSetting('dataDate', data.generated);

            return { medications: data.medications.length };
        } catch (error) {
            console.error('Erreur lors du chargement des médicaments:', error);
            throw error;
        }
    }

    // ==================== ACTES DE SOINS ====================

    /**
     * Vérifie si les actes sont chargés
     * @returns {Promise<boolean>}
     */
    async hasActes() {
        const count = await db.autres.count();
        return count > 0;
    }

    /**
     * Charge les actes depuis un objet JSON {categories: [{nom, items: [string]}]}
     */
    async loadActesFromData(data) {
        const categories = data.categories || data;
        await db.autres.clear();

        const rows = [];
        for (const cat of categories) {
            for (const item of cat.items) {
                rows.push({
                    nom: item,
                    domaine: 'Autres',
                    subtitle: cat.nom,
                    search: (cat.nom + ' ' + item).toLowerCase()
                });
            }
        }

        await db.autres.bulkAdd(rows);
        return rows.length;
    }

    /**
     * Récupère les actes groupés par catégorie
     * @returns {Promise<Array>} - [{nom: string, items: [string]}]
     */
    async getActesGrouped() {
        const all = await db.autres.toArray();
        const map = {};
        const order = [];

        for (const a of all) {
            const cat = a.subtitle || 'Autre';
            if (!map[cat]) {
                map[cat] = [];
                order.push(cat);
            }
            map[cat].push(a.nom);
        }

        return order.map(nom => ({ nom, items: map[nom] }));
    }

    /**
     * Exporte les actes au format JSON
     * @returns {Promise<Object>}
     */
    async exportActes() {
        const categories = await this.getActesGrouped();
        return { version: '1.0', categories };
    }

    // ==================== PATIENTS ====================

    /**
     * Crée ou met à jour un patient
     * @param {Object} patient - Données patient
     * @returns {Promise<Object>} - Patient sauvegardé
     */
    async savePatient(patient) {
        if (!patient.id) {
            patient.id = Procdeg.Utils.generateId('patient');
        }
        await db.patients.put(patient);
        return patient;
    }

    /**
     * Récupère un patient par son ID
     * @param {string} id - ID du patient
     * @returns {Promise<Object|undefined>}
     */
    async getPatient(id) {
        return await db.patients.get(id);
    }

    /**
     * Récupère tous les patients
     * @returns {Promise<Array>}
     */
    async getAllPatients() {
        const patients = await db.patients.toArray();
        // Trier par nom, prénom
        patients.sort((a, b) => {
            const nomA = (a.identite?.nom || '').toLowerCase();
            const nomB = (b.identite?.nom || '').toLowerCase();
            if (nomA !== nomB) return nomA.localeCompare(nomB);
            const prenomA = (a.identite?.prenom || '').toLowerCase();
            const prenomB = (b.identite?.prenom || '').toLowerCase();
            return prenomA.localeCompare(prenomB);
        });
        return patients;
    }

    /**
     * Recherche des patients par nom ou prénom
     * @param {string} query - Terme de recherche
     * @returns {Promise<Array>}
     */
    async searchPatients(query) {
        const q = query.toLowerCase();
        return await db.patients
            .filter(p =>
                (p.identite?.nom || '').toLowerCase().includes(q) ||
                (p.identite?.prenom || '').toLowerCase().includes(q)
            )
            .toArray();
    }

    /**
     * Archive ou désarchive un patient
     * @param {string} id - ID du patient
     * @param {boolean} archived - État d'archivage
     * @returns {Promise<Object>}
     */
    async archivePatient(id, archived = true) {
        const patient = await db.patients.get(id);
        if (patient) {
            patient.archive = archived;
            await db.patients.put(patient);
        }
        return patient;
    }

    /**
     * Supprime un patient
     * @param {string} id - ID du patient
     */
    async deletePatient(id) {
        await db.patients.delete(id);
    }

    /**
     * Récupère les patients groupés par statut
     * @returns {Promise<Object>} - { nonsigne, signe, archive }
     */
    async getPatientsGrouped() {
        const patients = await this.getAllPatients();
        const currentUser = await this.getSetting('currentUser');
        const nomPrescripteur = `${currentUser.nom} ${currentUser.prenom}`;

        const nonsigne = [];
        const signe = [];
        const archive = [];

        for (const p of patients) {
            const ordonnance = p.historique?.[0] || null;
            let ordonnanceFormatted = null;

            if (ordonnance) {
                const date = new Date(ordonnance.date);
                ordonnanceFormatted = {
                    date_ori: date,
                    date: Procdeg.Utils.formatDateTime(date),
                    elements: ordonnance.elements,
                    prescripteur: ordonnance.prescripteur,
                    signe: ordonnance.signe
                };
            }

            const item = {
                patient: p.identite,
                ordonnance: ordonnanceFormatted,
                printable: ordonnanceFormatted?.prescripteur === nomPrescripteur
            };

            if (p.archive) {
                archive.push(item);
            } else if (ordonnance?.signe) {
                signe.push(item);
            } else {
                nonsigne.push(item);
            }
        }

        // Tri
        nonsigne.sort((a, b) => {
            if (a.ordonnance && b.ordonnance) {
                return b.ordonnance.date_ori - a.ordonnance.date_ori;
            }
            return (a.patient?.nom || '').localeCompare(b.patient?.nom || '');
        });

        signe.sort((a, b) => {
            if (a.printable !== b.printable) return a.printable ? -1 : 1;
            return (a.patient?.nom || '').localeCompare(b.patient?.nom || '');
        });

        archive.sort((a, b) => (a.patient?.nom || '').localeCompare(b.patient?.nom || ''));

        return { nonsigne, signe, archive };
    }

    // ==================== MÉDICAMENTS ====================

    /**
     * Recherche de médicaments et actes
     * @param {string} query - Terme de recherche (min 3 caractères)
     * @returns {Promise<Array>}
     */
    async searchMedications(query) {
        if (!query || query.length < 3) return [];

        const q = query.toLowerCase();
        const results = [];

        // Recherche dans les actes d'abord
        const autres = await db.autres
            .filter(a => (a.search || '').includes(q))
            .limit(10)
            .toArray();
        results.push(...autres);

        // Recherche dans les médicaments
        const meds = await db.medications
            .filter(m => (m.search || '').includes(q))
            .limit(50)
            .toArray();
        results.push(...meds);

        return results;
    }

    /**
     * Récupère un médicament par son CIS
     * @param {string} cis - Code CIS
     * @returns {Promise<Object|undefined>}
     */
    async getMedication(cis) {
        return await db.medications.get(cis);
    }

    /**
     * Compte le nombre de médicaments
     * @returns {Promise<number>}
     */
    async countMedications() {
        return await db.medications.count();
    }

    // ==================== PARAMÈTRES ====================

    /**
     * Récupère un paramètre
     * @param {string} key - Clé du paramètre
     * @returns {Promise<any>}
     */
    async getSetting(key) {
        const setting = await db.settings.get(key);
        return setting?.value;
    }

    /**
     * Définit un paramètre
     * @param {string} key - Clé du paramètre
     * @param {any} value - Valeur du paramètre
     */
    async setSetting(key, value) {
        await db.settings.put({ key, value });
    }

    // ==================== EXPORT/IMPORT ====================

    /**
     * Exporte toutes les données patients en JSON
     * @returns {Promise<Object>}
     */
    async exportPatients() {
        const patients = await this.getAllPatients();
        const settings = await db.settings.toArray();
        const currentUser = await this.getSetting('currentUser');

        return {
            version: '1.0',
            exported: new Date().toISOString(),
            prescripteur: currentUser,
            patients: patients,
            settings: settings.filter(s => s.key !== 'currentUser')
        };
    }

    /**
     * Importe des données patients depuis JSON
     * @param {Object} data - Données à importer
     * @param {boolean} merge - Fusionner avec les données existantes
     * @returns {Promise<number>} - Nombre de patients importés
     */
    async importPatients(data, merge = true) {
        if (!data.patients) throw new Error('Format de fichier invalide');

        if (!merge) {
            await db.patients.clear();
        }

        for (const patient of data.patients) {
            await db.patients.put(patient);
        }

        return data.patients.length;
    }

    /**
     * Efface toutes les données
     */
    async clearAll() {
        await db.patients.clear();
        await db.settings.clear();
    }
};

// Instance globale
window.database = new Procdeg.Database();
