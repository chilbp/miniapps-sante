/**
 * Procdeg - Application principale
 * Gestion des prescriptions médicales
 * Compatible avec file:// (pas de modules ES6)
 */

window.Procdeg = window.Procdeg || {};

// ==================== CONSTANTES ====================

const ICONS = {
    "Kinésithérapie": { icon: "fa-solid fa-person-walking", category: "rehab" },
    "Ergothérapie": { icon: "fa-solid fa-hand", category: "rehab" },
    "Orthophonie": { icon: "fa-solid fa-comment-medical", category: "rehab" },
    "Neuropsy": { icon: "fa-solid fa-brain", category: "rehab" },
    "APA": { icon: "fa-solid fa-person-running", category: "rehab" },
    "Diététique": { icon: "fa-solid fa-apple-whole", category: "rehab" },
    "Assistante sociale": { icon: "fa-solid fa-people-arrows", category: "rehab" },
    "Infirmier": { icon: "fa-solid fa-user-nurse", category: "nurse" },
    "Médicament": { icon: "fa-solid fa-pills", category: "medication" }
};

const INIT_MEDOC_DATA = {
    voies: [],
    voie: '',
    posologie_m: 0,
    posologie_a: 0,
    posologie_s: 0,
    posologie_n: 0,
    perf_volume: 0,
    perf_duree: 0,
    date_debut: '',
    date_fin: '',
    duree: 1,
    typefrequence: 'tous',
    frequence_jours: 1,
    frequence_duree: 1,
    lundi: false,
    mardi: false,
    mercredi: false,
    jeudi: false,
    vendredi: false,
    samedi: false,
    dimanche: false,
    commentaire: ""
};

// ==================== ÉTAT DE L'APPLICATION ====================

let currentPatientId = null;
let currentPage = 'prescrire';
let currentOrdonnanceSigne = false;

// ==================== INITIALISATION ====================

document.addEventListener('DOMContentLoaded', async function() {
    try {
        updateLoadingStatus('Vérification de la base de données...');

        const hasMeds = await database.hasMedications();
        const hasActes = await database.hasActes();

        if (!hasMeds || !hasActes) {
            showImportPage();
            return;
        }

        await finishInitialization();
    } catch (error) {
        console.error('Erreur d\'initialisation:', error);
        updateLoadingStatus(`Erreur: ${error.message}`);
    }
});

function updateLoadingStatus(message, progress = null) {
    const statusEl = document.getElementById('loading-status');
    const progressEl = document.getElementById('loading-progress');

    if (statusEl) statusEl.textContent = message;
    if (progressEl && progress !== null) progressEl.value = progress;
}

function showImportPage() {
    window.location.href = 'import.html';
}

async function finishInitialization() {
    await database.init();

    // Afficher le nom de l'utilisateur
    const user = await database.getSetting('currentUser');
    document.getElementById('user-name').textContent = `${user.nom} ${user.prenom}`;

    // Masquer la page de chargement
    document.getElementById('loading-page').classList.add('hidden');

    // Initialiser les composants
    initDialogs();
    initNavigation();
    initAutocomplete();
    initMedocForm();
    initPatientForm();
    initPatientsList();
    initCollapsibleForm();
    initSettings();
    initKeyboardShortcuts();
    initHelpPanel();

    // Afficher la page par défaut
    showPage('prescrire');
}

// ==================== DIALOGS ====================

function initDialogs() {
    // Fermer les dialogs avec les boutons [data-close]
    document.querySelectorAll('[data-close]').forEach(btn => {
        btn.addEventListener('click', () => {
            const dialog = btn.closest('dialog');
            if (dialog) Procdeg.Utils.closeDialog(dialog);
        });
    });

    // Fermer avec Escape
    document.querySelectorAll('dialog').forEach(dialog => {
        dialog.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                Procdeg.Utils.closeDialog(dialog);
            }
        });

        // Fermer en cliquant sur le backdrop
        dialog.addEventListener('click', (e) => {
            if (e.target === dialog) {
                Procdeg.Utils.closeDialog(dialog);
            }
        });
    });
}

// ==================== NAVIGATION ====================

function initNavigation() {
    document.querySelectorAll('[data-page]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const page = btn.dataset.page;
            showPage(page);
        });
    });
}

function showPage(page) {
    currentPage = page;

    // Masquer toutes les pages
    document.querySelectorAll('.page').forEach(p => {
        p.classList.remove('active');
        p.hidden = true;
    });

    // Afficher la page demandée
    const pageEl = document.getElementById(`page-${page}`);
    if (pageEl) {
        pageEl.classList.add('active');
        pageEl.hidden = false;
    }

    // Mettre à jour les boutons de navigation
    document.querySelectorAll('[data-page]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.page === page);
        btn.setAttribute('aria-current', btn.dataset.page === page ? 'page' : 'false');
    });

    // Mettre à jour la navbar
    updateNavbar(page);

    // Charger les données spécifiques
    if (page === 'imprimer') {
        loadImprimerPage();
    } else if (page === 'prescrire') {
        loadPatientsList();
        if (!currentPatientId) {
            resetPatientForm();
        }
    }
}

function updateNavbar(page) {
    const navLeft = document.getElementById('nav-left');
    navLeft.innerHTML = '';

    if (page === 'prescrire') {
        navLeft.innerHTML = `
            <button type="button" class="btn-icon" id="save_page" aria-label="Enregistrer">
                <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i>
            </button>
            <button type="button" class="btn-icon" id="sign_page" aria-label="Valider l'ordonnance">
                <i class="fa-solid fa-file-circle-check" aria-hidden="true"></i>
            </button>
        `;
        document.getElementById('save_page').addEventListener('click', () => savePrescription(false));
        document.getElementById('sign_page').addEventListener('click', () => savePrescription(true));
    } else if (page === 'imprimer') {
        navLeft.innerHTML = `
            <label for="datedebut" class="sr-only">Date de début</label>
            <input type="date" id="datedebut" style="width:auto; margin:0; padding:0.5rem;">
            <select id="print-type" style="width:auto; margin:0; padding:0.5rem;">
                <option value="7days">7 jours</option>
                <option value="3days-periods">3 jours détaillés</option>
            </select>
            <button type="button" class="btn-icon" id="print" aria-label="Imprimer">
                <i class="fa-solid fa-print" aria-hidden="true"></i>
            </button>
        `;
        document.getElementById('datedebut').valueAsDate = new Date();
        document.getElementById('print').addEventListener('click', printSelectedPatients);
    }
}

// ==================== KEYBOARD SHORTCUTS ====================

function initKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Ctrl+S - Sauvegarder
        if (e.ctrlKey && e.key === 's') {
            e.preventDefault();
            if (currentPage === 'prescrire') {
                savePrescription(false);
            }
        }

        // / - Focus sur la recherche médicament
        if (e.key === '/' && !isInputFocused()) {
            e.preventDefault();
            const searchInput = document.querySelector('#autocomplete-presc input');
            if (searchInput) searchInput.focus();
        }
    });
}

function isInputFocused() {
    const el = document.activeElement;
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

// ==================== HELP PANEL ====================

function initHelpPanel() {
    const helpContent = {
        'Aperçu': `
            <h3>Procdeg</h3>
            <p>Application de gestion d'ordonnances médicales. Fonctionne entièrement hors ligne (PWA).</p>
            <h3>Pages</h3>
            <ul>
                <li><strong>Prescrire</strong> : saisie des patients et prescriptions</li>
                <li><strong>Imprimer</strong> : édition et impression des plans de soins</li>
            </ul>
            <h3>Paramètres</h3>
            <p>Accessible via l'icône engrenage : prescripteur, base de médicaments, actes de soins, export/import des données patients.</p>
        `,
        'Patient': `
            <h3>Liste des patients</h3>
            <p>Les patients actifs sont affichés en haut de la page Prescrire. Cliquez sur <strong>Nouveau</strong> pour en ajouter un.</p>
            <h3>Formulaire patient</h3>
            <p>Le formulaire est repliable : cliquez sur l'en-tête pour le déplier/replier. Le bouton <strong>Modifier</strong> déverrouille les champs.</p>
            <h3>Historique</h3>
            <p>Le menu déroulant "Prescriptions" permet de charger une prescription précédente du patient.</p>
        `,
        'Prescription': `
            <h3>Recherche de médicaments</h3>
            <p>La barre de recherche propose plus de 15 700 médicaments (base BDPM). Tapez <kbd>/</kbd> pour la focus rapidement. Le bouton info ouvre la notice officielle.</p>
            <h3>Posologie</h3>
            <p>Grille <strong>M-A-S-N</strong> (Matin, Après-midi, Soir, Nuit). Pour les perfusions, volume et durée sont disponibles.</p>
            <h3>Fréquence</h3>
            <p>Trois modes : quotidien, intervalle personnalisé (tous les X jours), ou jours de la semaine.</p>
            <h3>Actes de soins</h3>
            <p>Kinésithérapie, ergothérapie, orthophonie, soins infirmiers... Personnalisables dans les paramètres.</p>
            <h3>Organisation</h3>
            <p>Glissez-déposez les éléments pour réordonner la prescription. Cliquez sur Valider pour signer l'ordonnance.</p>
        `,
        'Impression': `
            <h3>Tableaux de patients</h3>
            <ul>
                <li><strong>En cours</strong> : prescriptions non encore validées</li>
                <li><strong>Validé</strong> : prescriptions signées, prêtes à imprimer</li>
                <li><strong>Archivé</strong> : patients archivés</li>
            </ul>
            <h3>Plan de soins</h3>
            <p>Sélectionnez des patients (checkbox) puis choisissez le format :</p>
            <ul>
                <li><strong>7 jours</strong> : vue hebdomadaire compacte</li>
                <li><strong>3 jours détaillés</strong> : vue M-A-S-N sur 3 jours</li>
            </ul>
            <h3>Export / Import</h3>
            <p>Dans les paramètres, exportez ou importez les données patients au format JSON.</p>
        `,
        'Raccourcis': `
            <h3>Raccourcis clavier</h3>
            <ul>
                <li><kbd>Ctrl</kbd>+<kbd>S</kbd> : enregistrer la prescription</li>
                <li><kbd>/</kbd> : rechercher un médicament</li>
                <li><kbd>Escape</kbd> : fermer les dialogues / l'aide</li>
                <li><kbd>F1</kbd> : ouvrir / fermer l'aide</li>
            </ul>
        `
    };

    const panel = document.getElementById('helpPanel');
    const backdrop = document.getElementById('helpBackdrop');
    const nav = document.getElementById('helpNav');
    const body = document.getElementById('helpBody');
    const sections = Object.keys(helpContent);
    let currentSection = sections[0];

    // Build nav buttons
    sections.forEach(name => {
        const btn = document.createElement('button');
        btn.className = 'help-nav-btn';
        btn.textContent = name;
        btn.addEventListener('click', () => showSection(name));
        nav.appendChild(btn);
    });

    function showSection(name) {
        currentSection = name;
        body.innerHTML = helpContent[name];
        nav.querySelectorAll('.help-nav-btn').forEach(b => {
            b.classList.toggle('active', b.textContent === name);
        });
    }

    function openHelp() {
        showSection(currentSection);
        panel.classList.remove('closing');
        panel.classList.add('open');
        backdrop.classList.add('visible');
    }

    function closeHelp() {
        panel.classList.add('closing');
        panel.classList.remove('open');
        backdrop.classList.remove('visible');
        setTimeout(() => panel.classList.remove('closing'), 200);
    }

    function toggleHelp() {
        panel.classList.contains('open') ? closeHelp() : openHelp();
    }

    document.getElementById('btn-help').addEventListener('click', toggleHelp);
    document.getElementById('helpClose').addEventListener('click', closeHelp);
    backdrop.addEventListener('click', closeHelp);

    document.addEventListener('keydown', e => {
        if (e.key === 'F1') {
            e.preventDefault();
            toggleHelp();
        }
        if (e.key === 'Escape' && panel.classList.contains('open')) {
            e.stopPropagation();
            closeHelp();
        }
    });
}

// ==================== PATIENT FORM ====================

function initPatientForm() {
    // Majuscules automatiques
    document.getElementById('nom-patient').addEventListener('keypress', Procdeg.Validation.handleNameUppercase);
    document.getElementById('prenom-patient').addEventListener('keypress', Procdeg.Validation.handleNameCapitalize);

    // Mise à jour du titre
    ['nom-patient', 'prenom-patient'].forEach(id => {
        document.getElementById(id).addEventListener('input', updateTitrePatient);
    });

    // Sélection historique
    document.getElementById('historique').addEventListener('change', function() {
        const option = this.options[this.selectedIndex];
        if (option?.data) {
            fillPrescription(option.data);
        }
    });
}

// ==================== PATIENTS LIST ====================

function initPatientsList() {
    // Bouton nouveau patient
    document.getElementById('btn-new-patient').addEventListener('click', () => {
        resetPatientForm();
        expandPatientForm();
        document.getElementById('nom-patient').focus();
    });

    // Charger la liste initiale
    loadPatientsList();
}

async function loadPatientsList() {
    const { nonsigne, signe } = await database.getPatientsGrouped();
    const listContainer = document.getElementById('patients-list-items');
    const countSpan = document.getElementById('patients-count');

    // Combiner les patients en cours (non archivés avec ordonnance)
    const allPatients = [...nonsigne, ...signe];
    countSpan.textContent = allPatients.length;

    if (allPatients.length === 0) {
        listContainer.innerHTML = '<li class="patients-list-empty">Aucun patient en cours</li>';
        return;
    }

    listContainer.innerHTML = allPatients.map(item => {
        const patient = item.patient;
        const ordonnance = item.ordonnance;
        const isActive = patient.id === currentPatientId;

        // Compter les médicaments et ceux terminés
        let medsCount = 0;
        let medsTermines = 0;
        if (ordonnance?.elements) {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            ordonnance.elements.forEach(el => {
                if (el.cis) {
                    medsCount++;
                    if (el.date_fin) {
                        const dateFin = Procdeg.Utils.parseLocalDate(el.date_fin);
                        if (dateFin < today) {
                            medsTermines++;
                        }
                    }
                }
            });
        }

        const medsInfo = medsCount > 0
            ? `${medsCount} médoc${medsCount > 1 ? 's' : ''}${medsTermines > 0 ? ` (${medsTermines} terminé${medsTermines > 1 ? 's' : ''})` : ''}`
            : 'Aucun médicament';

        const statutBadge = ordonnance?.signe
            ? '<span class="badge badge-success">Validée</span>'
            : '<span class="badge badge-warning">Brouillon</span>';

        return `
            <li class="patients-list-item${isActive ? ' active' : ''}" data-patient-id="${patient.id}">
                <span class="patient-indicator"></span>
                <div class="patient-info">
                    <div class="patient-name">${Procdeg.Utils.escapeHtml(patient.nom)} ${Procdeg.Utils.escapeHtml(patient.prenom)}</div>
                    <div class="patient-details">${medsInfo}</div>
                </div>
                <div class="patient-status">${statutBadge}</div>
            </li>
        `;
    }).join('');

    // Event listeners pour les items
    listContainer.querySelectorAll('.patients-list-item').forEach(item => {
        item.addEventListener('click', async () => {
            const patientId = item.dataset.patientId;
            const patient = await database.getPatient(patientId);
            if (patient) {
                loadPatient(patient);
                collapsePatientForm();
                // Mettre à jour la sélection visuelle
                listContainer.querySelectorAll('.patients-list-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');
            }
        });
    });
}

// ==================== COLLAPSIBLE FORM ====================

function initCollapsibleForm() {
    const header = document.getElementById('patient-header');
    const editBtn = document.getElementById('btn-edit-patient');
    const formSection = document.getElementById('patient-form-section');

    // Clic sur le header pour toggle
    header.addEventListener('click', (e) => {
        // Ne pas toggle si on clique sur le bouton Modifier
        if (e.target === editBtn || editBtn.contains(e.target)) {
            return;
        }
        if (formSection.classList.contains('collapsed')) {
            expandPatientForm();
        } else {
            collapsePatientForm();
        }
    });

    // Bouton Modifier
    editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        expandPatientForm();
        document.getElementById('nom-patient').focus();
    });
}

function collapsePatientForm() {
    const formSection = document.getElementById('patient-form-section');
    const summary = document.getElementById('patient-summary');

    // Générer le résumé
    const nom = document.getElementById('nom-patient').value;
    const prenom = document.getElementById('prenom-patient').value;
    const sexe = document.getElementById('sexe').value;
    const ddn = document.getElementById('ddn').value;

    if (nom && prenom) {
        const ddnFormatted = ddn ? Procdeg.Utils.parseLocalDate(ddn).toLocaleDateString('fr-FR') : '';
        summary.textContent = `${nom} ${prenom} (${sexe}, né${sexe === 'Femme' ? 'e' : ''} le ${ddnFormatted})`;
    } else {
        summary.textContent = 'Nouveau Patient';
    }

    formSection.classList.add('collapsed');
}

function expandPatientForm() {
    const formSection = document.getElementById('patient-form-section');
    formSection.classList.remove('collapsed');
}

function updateTitrePatient() {
    const nom = document.getElementById('nom-patient').value;
    const prenom = document.getElementById('prenom-patient').value;
    document.getElementById('titre-patient').textContent = nom && prenom ? `${nom} ${prenom}` : 'Nouveau Patient';
}

function resetPatientForm() {
    currentPatientId = Procdeg.Utils.generateId('patient');
    currentOrdonnanceSigne = false;
    document.getElementById('patient_id').value = currentPatientId;
    document.getElementById('nom-patient').value = '';
    document.getElementById('prenom-patient').value = '';
    document.getElementById('ddn').value = '';
    document.getElementById('sexe').value = 'Homme';
    document.getElementById('commentaire-patient').value = '';
    document.getElementById('historique').innerHTML = '<option value="">Aucune prescription</option>';
    document.getElementById('presc-items').innerHTML = '';
    document.getElementById('statut-ordonnance').innerHTML = '';
    document.getElementById('titre-patient').textContent = 'Nouveau Patient';
    document.getElementById('patient-summary').textContent = 'Nouveau Patient';
    updatePrescriptionsCount();

    // Désélectionner dans la liste
    document.querySelectorAll('.patients-list-item').forEach(i => i.classList.remove('active'));

    // Déplier le formulaire pour un nouveau patient
    expandPatientForm();
}

function loadPatient(patient) {
    currentPatientId = patient.identite.id;
    document.getElementById('patient_id').value = patient.identite.id;
    document.getElementById('nom-patient').value = patient.identite.nom;
    document.getElementById('prenom-patient').value = patient.identite.prenom;
    document.getElementById('ddn').value = patient.identite.ddn;
    document.getElementById('sexe').value = patient.identite.sexe;
    document.getElementById('commentaire-patient').value = patient.identite.commentaire || '';
    document.getElementById('titre-patient').textContent = `${patient.identite.nom} ${patient.identite.prenom}`;

    // Charger l'historique
    const select = document.getElementById('historique');
    select.innerHTML = '';

    if (patient.historique && patient.historique.length > 0) {
        patient.historique.forEach((ordo, i) => {
            const option = document.createElement('option');
            option.data = ordo;
            const dateStr = Procdeg.Utils.formatDateTime(ordo.date);
            const statut = ordo.signe ? '✓ Validée' : '⏳ Brouillon';
            if (i === 0) {
                option.selected = true;
            }
            option.text = `[${statut}] ${dateStr} - ${ordo.prescripteur}`;
            select.appendChild(option);
        });
        fillPrescription(patient.ordonnance);
    } else {
        updatePrescriptionsCount();
    }

    // Replier le formulaire et mettre à jour le résumé
    collapsePatientForm();

    // Mettre à jour la sélection dans la liste
    document.querySelectorAll('.patients-list-item').forEach(item => {
        item.classList.toggle('active', item.dataset.patientId === currentPatientId);
    });
}

function fillPrescription(ordonnance) {
    const container = document.getElementById('presc-items');
    container.innerHTML = '';

    currentOrdonnanceSigne = ordonnance.signe || false;
    updateStatutOrdonnance();

    if (ordonnance.elements) {
        ordonnance.elements.forEach(element => {
            addPrescriptionItem(element, element.subtitle, false);
        });
    }

    updatePrescriptionsCount();
}

function updateStatutOrdonnance() {
    let statutHtml = '';
    if (currentOrdonnanceSigne) {
        statutHtml = '<span class="badge badge-success">Validée</span>';
    } else {
        statutHtml = '<span class="badge badge-warning">En cours de saisie</span>';
    }
    document.getElementById('statut-ordonnance').innerHTML = statutHtml;
}

function markAsDraft() {
    if (currentOrdonnanceSigne) {
        currentOrdonnanceSigne = false;
        updateStatutOrdonnance();
        toast('Ordonnance repassée en brouillon', 'info');
    }
}

async function savePrescription(signe = false) {
    const nomPatient = document.getElementById('nom-patient').value;
    const prenomPatient = document.getElementById('prenom-patient').value;
    const ddn = document.getElementById('ddn').value;

    if (!nomPatient || !prenomPatient || !ddn) {
        toast('Données patient incomplètes', 'warning');
        return;
    }

    // Collecter les éléments de prescription
    const items = document.getElementById('presc-items').children;
    const elements = [];
    for (const item of items) {
        if (item.data) {
            elements.push(item.data);
        }
    }

    if (signe && elements.length === 0) {
        toast('Pas de prescription à valider', 'warning');
        return;
    }

    try {
        let patient = await database.getPatient(currentPatientId);
        if (!patient) {
            patient = { identite: {}, ordonnance: {}, historique: [] };
        }

        const user = await database.getSetting('currentUser');
        const nomPrescripteur = `${user.nom} ${user.prenom}`;

        // Mettre à jour l'identité
        patient.id = currentPatientId;
        patient.identite = {
            id: currentPatientId,
            nom: nomPatient,
            prenom: prenomPatient,
            ddn: ddn,
            sexe: document.getElementById('sexe').value,
            commentaire: document.getElementById('commentaire-patient').value
        };

        // Mettre à jour l'ordonnance
        if (elements.length > 0) {
            const ordonnance = {
                prescripteur: nomPrescripteur,
                signe: signe,
                date: new Date().toISOString(),
                elements: elements
            };
            patient.ordonnance = ordonnance;

            // Gérer l'historique
            if (patient.historique.length === 0) {
                patient.historique.push(Procdeg.Utils.deepClone(ordonnance));
            } else {
                if (!patient.historique[0].signe) {
                    patient.historique[0] = Procdeg.Utils.deepClone(ordonnance);
                } else {
                    patient.historique.unshift(Procdeg.Utils.deepClone(ordonnance));
                }
            }
        }

        patient.archive = false;
        await database.savePatient(patient);

        let message = 'Patient enregistré';
        if (elements.length > 0) {
            message = signe ? 'Ordonnance validée' : 'Ordonnance enregistrée';
        }
        toast(message, 'success');

        loadPatient(patient);
        loadPatientsList();

    } catch (error) {
        console.error('Erreur sauvegarde:', error);
        toast(`Erreur: ${error.message}`, 'danger');
    }
}

// ==================== AUTOCOMPLETE ====================

function initAutocomplete() {
    const { autocomplete } = window['@algolia/autocomplete-js'];

    // Autocomplete patients
    autocomplete({
        container: '#autocomplete-patient',
        placeholder: 'Rechercher un patient...',
        getSources({ query }) {
            return [{
                sourceId: 'patient-search',
                async getItems() {
                    if (query.length < 2) return [];
                    return await database.searchPatients(query);
                },
                templates: {
                    item({ item, html }) {
                        const ordoDate = item.ordonnance?.date
                            ? ` (Dernière ordonnance le ${Procdeg.Utils.formatDateTime(item.ordonnance.date)})`
                            : '';
                        return html`<div class="autocomplete-item">
                            <div class="result-item"><span>${item.identite.nom} ${item.identite.prenom}</span></div>
                            <div class="result-item-sub">${item.identite.sexe} - né(e) le ${item.identite.ddn}${ordoDate}</div>
                        </div>`;
                    }
                },
                onSelect({ item }) {
                    loadPatient(item);
                }
            }];
        }
    });

    // Autocomplete médicaments
    autocomplete({
        container: '#autocomplete-presc',
        placeholder: 'Rechercher un médicament ou acte...',
        getSources({ query }) {
            return [{
                sourceId: 'medoc-search',
                async getItems() {
                    if (query.length < 3) return [];
                    return await database.searchMedications(query);
                },
                templates: {
                    item({ item, html }) {
                        if (item.alerte) {
                            return html`<div class="autocomplete-item">
                                <div class="result-item"><span>${item.nom}</span></div>
                                <div class="result-item-sub">${item.subtitle}</div>
                                <div class="result-item-alerte">
                                    <span class="badge badge-${item.alerte_class === 'danger' ? 'danger' : 'warning'}">${item.alerte}</span>
                                </div>
                            </div>`;
                        }
                        return html`<div class="autocomplete-item">
                            <div class="result-item"><span>${item.nom}</span></div>
                            <div class="result-item-sub">${item.subtitle}</div>
                        </div>`;
                    }
                },
                onSelect({ item }) {
                    if (item.cis) {
                        const data = { ...INIT_MEDOC_DATA, nom: item.nom, cis: item.cis, voies: item.voies };
                        document.getElementById('item_id').value = '';
                        initMedocModal(data);
                        Procdeg.Utils.openDialog('medocModal');
                    } else {
                        addPrescriptionItem(item, item.subtitle);
                    }
                }
            }];
        }
    });
}

// ==================== MEDICATION FORM ====================

function initMedocForm() {
    const dateDebutInput = document.getElementById('date-debut');
    const dateFinInput = document.getElementById('date-fin');
    const dureeInput = document.getElementById('duree');
    const frequenceJoursInput = document.getElementById('frequence-jours');
    const frequenceDureeInput = document.getElementById('frequence-duree');
    const joursemaineDiv = document.getElementById('joursemaine');
    const frequenceDiv = document.getElementById('frequence');
    const voieSelect = document.getElementById('voie');

    // Gestion des dates
    dateDebutInput.addEventListener('change', updateDateFin);
    dateFinInput.addEventListener('change', updateDuree);
    dureeInput.addEventListener('input', updateDateFin);

    // Gestion de la fréquence
    document.querySelectorAll('input[name="typefrequence"]').forEach(radio => {
        radio.addEventListener('change', () => {
            const value = document.querySelector('input[name="typefrequence"]:checked').value;
            joursemaineDiv.classList.toggle('visible', value === 'semaine');
            frequenceDiv.classList.toggle('visible', value === 'frequence');
        });
    });

    // Gestion voie intraveineuse
    voieSelect.addEventListener('change', togglePosologieElements);

    // Fréquence jours
    frequenceJoursInput.addEventListener('input', function() {
        const max = parseInt(this.value);
        frequenceDureeInput.max = max;
        if (parseInt(frequenceDureeInput.value) > max) {
            frequenceDureeInput.value = max;
        }
    });

    // Bouton info - ouvre dans un nouvel onglet (iframe bloquée par X-Frame-Options)
    document.getElementById('btn-info-medoc').addEventListener('click', () => {
        const cis = document.getElementById('cis').value;
        if (cis) {
            window.open(`https://base-donnees-publique.medicaments.gouv.fr/affichageDoc.php?specid=${cis}&typedoc=N`, '_blank');
        }
    });

    // Bouton enregistrer
    document.getElementById('save_medoc').addEventListener('click', saveMedoc);

    function updateDateFin() {
        const startDate = new Date(dateDebutInput.value);
        const duree = parseInt(dureeInput.value) || 1;
        // Date fin = début + (durée - 1) car le dernier jour est inclus
        const endDate = new Date(startDate.getTime() + ((duree - 1) * 86400000));
        dateFinInput.valueAsDate = endDate;
        dateFinInput.min = Procdeg.Utils.formatDateInput(startDate);
    }

    function updateDuree() {
        const startDate = new Date(dateDebutInput.value);
        const endDate = new Date(dateFinInput.value);
        // Durée = différence + 1 car la date de fin est inclusive
        const dureeInDays = Math.round((endDate - startDate) / 86400000) + 1;
        dureeInput.value = dureeInDays > 0 ? dureeInDays : 1;
    }
}

function togglePosologieElements() {
    const voie = document.getElementById('voie').value.toLowerCase();
    const posologieDiv = document.getElementById('posologie');
    const posologiePerfDiv = document.getElementById('posologie_perf');

    if (voie === 'intraveineuse') {
        posologieDiv.style.display = 'none';
        posologiePerfDiv.style.display = 'block';
    } else {
        posologieDiv.style.display = 'block';
        posologiePerfDiv.style.display = 'none';
    }
}

function initMedocModal(data) {
    const dateDebutInput = document.getElementById('date-debut');
    const dureeInput = document.getElementById('duree');

    dateDebutInput.valueAsDate = data.date_debut ? new Date(data.date_debut) : new Date();
    dureeInput.value = data.duree || 1;

    document.getElementById('posologie-m').value = data.posologie_m || 0;
    document.getElementById('posologie-a').value = data.posologie_a || 0;
    document.getElementById('posologie-s').value = data.posologie_s || 0;
    document.getElementById('posologie-n').value = data.posologie_n || 0;
    document.getElementById('perf-volume').value = data.perf_volume || 0;
    document.getElementById('perf-duree').value = data.perf_duree || 0;

    // Fréquence
    const typefrequence = data.typefrequence || 'tous';
    document.querySelector(`input[name="typefrequence"][value="${typefrequence}"]`).checked = true;

    const joursemaineDiv = document.getElementById('joursemaine');
    const frequenceDiv = document.getElementById('frequence');
    joursemaineDiv.classList.toggle('visible', typefrequence === 'semaine');
    frequenceDiv.classList.toggle('visible', typefrequence === 'frequence');

    // Jours de la semaine
    ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].forEach(jour => {
        document.getElementById(`chk-${jour}`).checked = data[jour] || false;
    });

    document.getElementById('frequence-jours').value = data.frequence_jours || 1;
    document.getElementById('frequence-duree').value = data.frequence_duree || 1;
    document.getElementById('commentaire').value = data.commentaire || '';

    document.getElementById('specialite').textContent = data.nom;
    document.getElementById('cis').value = data.cis;
    document.getElementById('nom').value = data.nom;

    // Mise à jour date fin
    const startDate = new Date(dateDebutInput.value);
    const duree = parseInt(dureeInput.value) || 1;
    // Date fin = début + (durée - 1) car le dernier jour est inclus
    document.getElementById('date-fin').valueAsDate = new Date(startDate.getTime() + ((duree - 1) * 86400000));


    // Voies d'administration
    const select = document.getElementById('voie');
    select.innerHTML = '';
    (data.voies || []).forEach(voie => {
        const option = document.createElement('option');
        option.value = voie;
        option.text = voie;
        select.appendChild(option);
    });
    if (data.voie) select.value = data.voie;

    togglePosologieElements();
}

function saveMedoc() {
    Procdeg.Utils.closeDialog('medocModal');

    const formData = new FormData(document.getElementById('medocForm'));
    const data = Procdeg.Validation.getFormData(formData);

    // Récupérer les voies
    data.voies = Array.from(document.getElementById('voie').options).map(o => o.value);

    // Récupérer les checkboxes des jours
    ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].forEach(jour => {
        data[jour] = document.getElementById(`chk-${jour}`).checked;
    });

    // Générer le sous-titre
    const subtitle = genMedSub(data);
    data.subtitle = subtitle;

    // Mise à jour ou ajout
    const itemId = data.item_id;
    if (itemId) {
        const item = document.getElementById(itemId);
        if (item) {
            item.querySelector('.card-subtitle').innerHTML = subtitle;
            item.querySelector('.card-comment').textContent = data.commentaire;
            item.querySelector('.card-status').innerHTML = setLabelFin(data.date_fin);
            item.data = data;
            markAsDraft();
            return;
        }
    }

    addPrescriptionItem(data, subtitle);
}

function genMedSub(data) {
    const posologie = `${data.posologie_m || 0}-${data.posologie_a || 0}-${data.posologie_s || 0}-${data.posologie_n || 0}`;
    let frequence = '';

    if (data.typefrequence === 'tous') {
        frequence = "tous les jours";
    } else if (data.typefrequence === 'frequence') {
        frequence = `tous les ${data.frequence_jours} jours pendant ${data.frequence_duree} jour(s)`;
    } else if (data.typefrequence === 'semaine') {
        const jours = [];
        if (data.lundi) jours.push('Lundi');
        if (data.mardi) jours.push('Mardi');
        if (data.mercredi) jours.push('Mercredi');
        if (data.jeudi) jours.push('Jeudi');
        if (data.vendredi) jours.push('Vendredi');
        if (data.samedi) jours.push('Samedi');
        if (data.dimanche) jours.push('Dimanche');
        frequence = `les ${jours.join(', ')}`;
    }

    const formattedDate = Procdeg.Utils.formatDate(data.date_debut);
    return `${posologie} Voie ${data.voie} pendant ${data.duree} jour(s)<br>${frequence} à partir du ${formattedDate}`;
}

function setLabelFin(dateFin) {
    if (!dateFin) return '<span class="badge badge-success">Actif</span>';
    const date1 = Procdeg.Utils.parseLocalDate(dateFin);
    const date2 = new Date();
    date2.setHours(0, 0, 0, 0);

    if (date1.getTime() < date2.getTime()) {
        return '<span class="badge badge-danger">Terminé</span>';
    } else if (date1.getTime() === date2.getTime()) {
        return '<span class="badge badge-warning">Dernier jour</span>';
    }
    return '<span class="badge badge-success">Actif</span>';
}

function updatePrescriptionsCount() {
    const items = document.getElementById('presc-items').children;
    let total = 0;
    let termines = 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (const item of items) {
        if (item.data?.cis) {
            total++;
            if (item.data.date_fin) {
                const dateFin = Procdeg.Utils.parseLocalDate(item.data.date_fin);
                if (dateFin < today) {
                    termines++;
                }
            }
        }
    }

    const countSpan = document.getElementById('prescriptions-count');
    if (total === 0) {
        countSpan.textContent = 'Prescriptions (0 médicament)';
    } else if (termines === 0) {
        countSpan.textContent = `Prescriptions (${total} médicament${total > 1 ? 's' : ''})`;
    } else {
        countSpan.textContent = `Prescriptions (${total} médicament${total > 1 ? 's' : ''}, ${termines} terminé${termines > 1 ? 's' : ''})`;
    }
}

function addPrescriptionItem(data, subtitle, triggerDraft = true) {
    const template = document.getElementById('template-prescription-item');
    const container = document.getElementById('presc-items');

    const item = template.content.cloneNode(true).querySelector('li');
    const uniqueId = Procdeg.Utils.generateId('item');
    item.id = uniqueId;

    // Déterminer l'icône et la catégorie
    const iconInfo = ICONS[subtitle] || ICONS['Médicament'];
    item.setAttribute('data-category', iconInfo.category);
    item.classList.add(`col-${iconInfo.category === 'medication' ? 'prescription' : (iconInfo.category === 'nurse' ? 'infirmier' : 'reeduc')}`);

    // Remplir le contenu
    item.querySelector('.card-icon').className = `card-icon ${iconInfo.icon}`;
    item.querySelector('.card-name').textContent = data.nom;
    item.querySelector('.card-subtitle').innerHTML = subtitle;
    item.querySelector('.card-comment').textContent = data.commentaire || '';
    item.querySelector('.card-status').innerHTML = setLabelFin(data.date_fin);

    // Cacher le bouton d'édition si ce n'est pas un médicament
    if (!data.cis) {
        item.querySelector('.btn-edit').style.display = 'none';
    }

    // Stocker les données
    data.subtitle = subtitle;
    item.data = data;

    container.appendChild(item);

    // Marquer comme brouillon si c'est un ajout utilisateur
    if (triggerDraft) {
        markAsDraft();
    }

    // Event listeners
    if (data.cis) {
        item.querySelector('.btn-edit').addEventListener('click', () => {
            document.getElementById('item_id').value = uniqueId;
            initMedocModal(item.data);
            Procdeg.Utils.openDialog('medocModal');
        });
    }

    item.querySelector('.btn-delete').addEventListener('click', () => {
        item.remove();
        markAsDraft();
        updatePrescriptionsCount();
    });

    // Mettre à jour le compteur
    if (triggerDraft) {
        updatePrescriptionsCount();
    }
}

// ==================== PAGE IMPRIMER ====================

async function loadImprimerPage() {
    const { nonsigne, signe, archive } = await database.getPatientsGrouped();

    // Patients non signés
    const tableNonsigne = document.getElementById('table-nonsigne');
    tableNonsigne.innerHTML = nonsigne.map(item => `
        <tr>
            <td><a href="#" class="patient-link load-patient" data-id="${item.patient.id}">
                ${Procdeg.Utils.escapeHtml(item.patient.nom)} / ${Procdeg.Utils.escapeHtml(item.patient.prenom)}
                <small>(${item.patient.sexe} né(e) le ${item.patient.ddn})</small>
            </a></td>
            <td>${item.ordonnance?.date || 'pas de prescriptions'}</td>
            <td class="text-right">
                <button type="button" class="btn-icon archive-btn" data-id="${item.patient.id}" aria-label="Archiver">
                    <i class="fa-solid fa-box-archive" aria-hidden="true"></i>
                </button>
            </td>
        </tr>
    `).join('');

    // Patients signés
    const tableSigne = document.getElementById('table-signe');
    tableSigne.innerHTML = signe.map(item => `
        <tr>
            <td>${item.printable ? `<input type="checkbox" class="patient-checkbox" name="check-${item.patient.id}">` : ''}</td>
            <td><a href="#" class="patient-link load-patient" data-id="${item.patient.id}">
                ${Procdeg.Utils.escapeHtml(item.patient.nom)} / ${Procdeg.Utils.escapeHtml(item.patient.prenom)}
                <small>(${item.patient.sexe} né(e) le ${item.patient.ddn})</small>
            </a></td>
            <td>${item.ordonnance?.date}${!item.printable ? `<br><strong>${Procdeg.Utils.escapeHtml(item.ordonnance?.prescripteur || '')}</strong>` : ''}</td>
            <td class="text-right">
                <button type="button" class="btn-icon archive-btn" data-id="${item.patient.id}" aria-label="Archiver">
                    <i class="fa-solid fa-box-archive" aria-hidden="true"></i>
                </button>
            </td>
        </tr>
    `).join('');

    // Patients archivés
    const tableArchive = document.getElementById('table-archive');
    tableArchive.innerHTML = archive.map(item => `
        <tr>
            <td>${Procdeg.Utils.escapeHtml(item.patient.nom)} / ${Procdeg.Utils.escapeHtml(item.patient.prenom)}
                <small>(${item.patient.sexe} né(e) le ${item.patient.ddn})</small></td>
            <td>${item.ordonnance ? `${item.ordonnance.date} par ${Procdeg.Utils.escapeHtml(item.ordonnance.prescripteur)}` : 'pas de prescriptions'}</td>
            <td class="text-right">
                <button type="button" class="btn-icon unarchive-btn" data-id="${item.patient.id}" aria-label="Désarchiver">
                    <i class="fa-solid fa-box-open" aria-hidden="true"></i>
                </button>
            </td>
        </tr>
    `).join('');

    // Event listeners
    document.querySelectorAll('.load-patient').forEach(link => {
        link.addEventListener('click', async (e) => {
            e.preventDefault();
            const patient = await database.getPatient(link.dataset.id);
            if (patient) {
                loadPatient(patient);
                showPage('prescrire');
            }
        });
    });

    document.querySelectorAll('.archive-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            await database.archivePatient(btn.dataset.id, true);
            loadImprimerPage();
        });
    });

    document.querySelectorAll('.unarchive-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            await database.archivePatient(btn.dataset.id, false);
            loadImprimerPage();
        });
    });

    // Select all
    const selectAll = document.getElementById('select-all');
    selectAll.checked = false;
    selectAll.addEventListener('change', function() {
        document.querySelectorAll('.patient-checkbox').forEach(cb => {
            cb.checked = this.checked;
        });
    });
}

async function printSelectedPatients() {
    const checkboxes = document.querySelectorAll('.patient-checkbox:checked');
    if (checkboxes.length === 0) {
        toast('Sélectionnez au moins un patient', 'warning');
        return;
    }

    const patientIds = Array.from(checkboxes).map(cb => cb.name.split('-')[1]);
    // Parser la date en heure locale (évite le décalage UTC)
    const [year, month, day] = document.getElementById('datedebut').value.split('-');
    const dateDebut = new Date(year, month - 1, day);
    const user = await database.getSetting('currentUser');
    const printType = document.getElementById('print-type').value;

    const printArea = document.getElementById('print-area');
    printArea.innerHTML = '';

    for (const id of patientIds) {
        const patient = await database.getPatient(id);
        if (patient && patient.ordonnance?.elements) {
            const html = printType === '3days-periods'
                ? generatePrintHTML3Days(patient, dateDebut, user)
                : generatePrintHTML(patient, dateDebut, user);
            printArea.innerHTML += html;
        }
    }

    printArea.style.display = 'block';
    window.print();
    printArea.style.display = 'none';
}

function generatePrintHTML(patient, dateDebut, prescripteur) {
    const elements = patient.ordonnance.elements || [];
    const medications = elements.filter(e => e.cis);
    const soins = elements.filter(e => !e.cis);

    const days = [];
    for (let i = 0; i < 7; i++) {
        const d = new Date(dateDebut);
        d.setDate(d.getDate() + i);
        days.push({
            date: d,
            dayName: d.toLocaleDateString('fr-FR', { weekday: 'short' }),
            dayNum: d.getDate()
        });
    }

    const commentairePatient = patient.identite.commentaire ? `<p><em>Commentaire: ${Procdeg.Utils.escapeHtml(patient.identite.commentaire)}</em></p>` : '';

    let html = `
    <div class="print-page">
        <div class="print-header">
            <h2>Plan de soins - ${Procdeg.Utils.escapeHtml(patient.identite.nom)} ${Procdeg.Utils.escapeHtml(patient.identite.prenom)}</h2>
            <p>${patient.identite.sexe} - Né(e) le ${patient.identite.ddn}</p>
            <p>Prescripteur: ${Procdeg.Utils.escapeHtml(prescripteur.nom)} ${Procdeg.Utils.escapeHtml(prescripteur.prenom)} - Date: ${new Date().toLocaleDateString('fr-FR')}</p>
            ${commentairePatient}
        </div>`;

    if (medications.length > 0) {
        html += `
        <h3>Médicaments</h3>
        <table class="print-table">
            <thead><tr>
                <th>Médicament</th>
                <th>Posologie</th>
                ${days.map(d => `<th class="day-col">${d.dayName}<br>${d.dayNum}</th>`).join('')}
            </tr></thead>
            <tbody>`;

        for (const med of medications) {
            const posologie = `${med.posologie_m}-${med.posologie_a}-${med.posologie_s}-${med.posologie_n}`;
            const details = formatMedDetails(med);
            const isEnded = isMedicationEnded(med, dateDebut);
            const endedBadge = isEnded ? '<span class="badge-ended">Terminé</span>' : '';
            html += `<tr class="${isEnded ? 'med-ended' : ''}">
                <td><strong>${Procdeg.Utils.escapeHtml(med.nom)}</strong>${endedBadge}<br><small>${details}</small></td>
                <td>${posologie}</td>`;

            for (const day of days) {
                const isActive = shouldAdminister(med, day.date);
                html += `<td class="day-cell ${isActive ? 'active' : 'inactive'}">${isActive ? posologie : '-'}</td>`;
            }
            html += '</tr>';
        }
        html += '</tbody></table>';
    }

    if (soins.length > 0) {
        html += `<h3>Soins</h3><ul>
            ${soins.map(s => `<li><strong>${Procdeg.Utils.escapeHtml(s.subtitle)}:</strong> ${Procdeg.Utils.escapeHtml(s.nom)}</li>`).join('')}
        </ul>`;
    }

    html += '</div>';
    return html;
}

function generatePrintHTML3Days(patient, dateDebut, prescripteur) {
    const elements = patient.ordonnance.elements || [];
    const medications = elements.filter(e => e.cis);
    const soins = elements.filter(e => !e.cis);

    // Générer 3 jours
    const days = [];
    for (let i = 0; i < 3; i++) {
        const d = new Date(dateDebut);
        d.setDate(d.getDate() + i);
        days.push({
            date: d,
            dayName: d.toLocaleDateString('fr-FR', { weekday: 'long' }),
            fullDate: d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' })
        });
    }

    const commentairePatient = patient.identite.commentaire ? `<p><em>Commentaire: ${Procdeg.Utils.escapeHtml(patient.identite.commentaire)}</em></p>` : '';

    let html = `
    <div class="print-page">
        <div class="print-header">
            <h2>Plan de soins - ${Procdeg.Utils.escapeHtml(patient.identite.nom)} ${Procdeg.Utils.escapeHtml(patient.identite.prenom)}</h2>
            <p>${patient.identite.sexe} - Né(e) le ${patient.identite.ddn}</p>
            <p>Prescripteur: ${Procdeg.Utils.escapeHtml(prescripteur.nom)} ${Procdeg.Utils.escapeHtml(prescripteur.prenom)} - Date: ${new Date().toLocaleDateString('fr-FR')}</p>
            ${commentairePatient}
        </div>`;

    if (medications.length > 0) {
        // En-tête avec jours (colspan=4 pour M, A, S, N)
        html += `
        <h3>Médicaments</h3>
        <table class="print-table print-table-3days">
            <thead>
                <tr>
                    <th rowspan="2" class="med-col">Médicament</th>
                    ${days.map(d => `<th colspan="4" class="day-header">${d.dayName}<br>${d.fullDate}</th>`).join('')}
                </tr>
                <tr>
                    ${days.map(() => '<th class="period-col">M</th><th class="period-col">A</th><th class="period-col">S</th><th class="period-col">N</th>').join('')}
                </tr>
            </thead>
            <tbody>`;

        for (const med of medications) {
            const details = formatMedDetails(med);
            const posM = parseInt(med.posologie_m) || 0;
            const posA = parseInt(med.posologie_a) || 0;
            const posS = parseInt(med.posologie_s) || 0;
            const posN = parseInt(med.posologie_n) || 0;
            const isEnded = isMedicationEnded(med, dateDebut);
            const endedBadge = isEnded ? '<span class="badge-ended">Terminé</span>' : '';

            html += `<tr class="${isEnded ? 'med-ended' : ''}">
                <td class="med-name"><strong>${Procdeg.Utils.escapeHtml(med.nom)}</strong>${endedBadge}<br><small>${details}</small></td>`;

            for (const day of days) {
                const isActive = shouldAdminister(med, day.date);
                html += `<td class="period-cell ${isActive && posM > 0 ? 'active' : ''}">${isActive && posM > 0 ? posM : ''}</td>`;
                html += `<td class="period-cell ${isActive && posA > 0 ? 'active' : ''}">${isActive && posA > 0 ? posA : ''}</td>`;
                html += `<td class="period-cell ${isActive && posS > 0 ? 'active' : ''}">${isActive && posS > 0 ? posS : ''}</td>`;
                html += `<td class="period-cell ${isActive && posN > 0 ? 'active' : ''}">${isActive && posN > 0 ? posN : ''}</td>`;
            }
            html += '</tr>';
        }
        html += '</tbody></table>';
    }

    if (soins.length > 0) {
        html += `<h3>Soins</h3><ul>
            ${soins.map(s => `<li><strong>${Procdeg.Utils.escapeHtml(s.subtitle)}:</strong> ${Procdeg.Utils.escapeHtml(s.nom)}</li>`).join('')}
        </ul>`;
    }

    html += '</div>';
    return html;
}

function formatMedDetails(med) {
    let line = '';
    if (med.voie) line += 'Voie ' + Procdeg.Utils.escapeHtml(med.voie);

    if (med.date_debut) {
        line += (line ? ', ' : '') + 'à partir du ' + Procdeg.Utils.formatDate(med.date_debut);
    }
    if (med.duree) {
        line += ' pendant ' + med.duree + ' jour(s)';
    }

    let frequence = '';
    if (med.typefrequence === 'tous') {
        frequence = 'tous les jours';
    } else if (med.typefrequence === 'frequence') {
        frequence = 'tous les ' + med.frequence_jours + ' jour(s) pendant ' + med.frequence_duree + ' jour(s)';
    } else if (med.typefrequence === 'semaine') {
        const jours = [];
        if (med.lundi) jours.push('lundi');
        if (med.mardi) jours.push('mardi');
        if (med.mercredi) jours.push('mercredi');
        if (med.jeudi) jours.push('jeudi');
        if (med.vendredi) jours.push('vendredi');
        if (med.samedi) jours.push('samedi');
        if (med.dimanche) jours.push('dimanche');
        if (jours.length) frequence = jours.join(', ');
    }
    if (frequence) line += ', ' + frequence;

    if (med.commentaire) {
        line += (line ? ' — ' : '') + '<em>' + Procdeg.Utils.escapeHtml(med.commentaire) + '</em>';
    }
    return line;
}

function isMedicationEnded(med, dateDebut) {
    const fin = Procdeg.Utils.parseLocalDate(med.date_fin);
    const debut = dateDebut instanceof Date ? dateDebut : Procdeg.Utils.parseLocalDate(dateDebut);
    return fin < debut;
}

function shouldAdminister(med, date) {
    const debut = Procdeg.Utils.parseLocalDate(med.date_debut);
    const fin = Procdeg.Utils.parseLocalDate(med.date_fin);
    const checkDate = date instanceof Date ? date : Procdeg.Utils.parseLocalDate(date);

    if (checkDate < debut || checkDate > fin) return false;
    if (med.typefrequence === 'tous') return true;

    if (med.typefrequence === 'semaine') {
        const jours = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
        const jour = jours[checkDate.getDay()];
        return med[jour] === '1' || med[jour] === true;
    }

    if (med.typefrequence === 'frequence') {
        const daysDiff = Math.floor((checkDate - debut) / 86400000);
        const freq = parseInt(med.frequence_jours) || 1;
        return daysDiff % freq === 0;
    }

    return true;
}

// ==================== PARAMÈTRES ====================

function initSettings() {
    document.getElementById('btn-settings').addEventListener('click', async () => {
        const user = await database.getSetting('currentUser');
        document.getElementById('settings-nom').value = user.nom;
        document.getElementById('settings-prenom').value = user.prenom;

        const medsCount = await database.countMedications();
        const dataDate = await database.getSetting('dataDate');
        document.getElementById('data-info').textContent =
            `${medsCount} médicaments chargés${dataDate ? ` (${new Date(dataDate).toLocaleDateString('fr-FR')})` : ''}`;

        const actesGrouped = await database.getActesGrouped();
        const actesTotal = actesGrouped.reduce((sum, c) => sum + c.items.length, 0);
        document.getElementById('actes-info').textContent =
            `${actesTotal} actes dans ${actesGrouped.length} catégories`;

        Procdeg.Utils.openDialog('settingsModal');
    });

    document.getElementById('save-settings').addEventListener('click', async () => {
        await database.setSetting('currentUser', {
            nom: document.getElementById('settings-nom').value,
            prenom: document.getElementById('settings-prenom').value
        });
        const user = await database.getSetting('currentUser');
        document.getElementById('user-name').textContent = `${user.nom} ${user.prenom}`;
        Procdeg.Utils.closeDialog('settingsModal');
        toast('Paramètres enregistrés', 'success');
    });

    document.getElementById('btn-reload-meds').addEventListener('click', () => {
        document.getElementById('import-meds-file').click();
    });

    document.getElementById('import-meds-file').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const progress = document.getElementById('data-info');
        progress.textContent = 'Importation...';

        try {
            const text = await file.text();
            const data = JSON.parse(text);

            if (!data.medications) throw new Error('Format invalide');

            await database.loadMedicationsFromData(data, (p) => {
                progress.textContent = `Importation... ${p}%`;
            });

            const medsCount = await database.countMedications();
            progress.textContent = `${medsCount} médicaments chargés`;
            toast('Médicaments rechargés', 'success');
        } catch (error) {
            progress.textContent = `Erreur: ${error.message}`;
        }
        e.target.value = '';
    });

    document.getElementById('btn-export').addEventListener('click', async () => {
        const data = await database.exportPatients();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `procdeg-export-${new Date().toISOString().split('T')[0]}.json`;
        a.click();
        URL.revokeObjectURL(url);
    });

    document.getElementById('btn-import').addEventListener('click', () => {
        document.getElementById('import-file').click();
    });

    document.getElementById('import-file').addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const text = await file.text();
            const data = JSON.parse(text);
            const count = await database.importPatients(data);
            toast(`${count} patients importés`, 'success');
        } catch (error) {
            toast(`Erreur d'import: ${error.message}`, 'danger');
        }
        e.target.value = '';
    });
}
