/**
 * Procdeg - Validation Utilities
 * Formatage des noms, validation des formulaires
 */

window.Procdeg = window.Procdeg || {};

Procdeg.Validation = {
    /**
     * Map des accents minuscules vers majuscules
     */
    accentMap: {
        'à': 'À', 'â': 'Â', 'ä': 'Ä', 'á': 'Á',
        'é': 'É', 'è': 'È', 'ê': 'Ê', 'ë': 'Ë',
        'î': 'Î', 'ï': 'Ï', 'í': 'Í',
        'ô': 'Ô', 'ö': 'Ö', 'ó': 'Ó',
        'ù': 'Ù', 'û': 'Û', 'ü': 'Ü', 'ú': 'Ú',
        'ç': 'Ç', 'ñ': 'Ñ'
    },

    /**
     * Convertit une chaîne en majuscules (avec accents)
     * @param {string} str - Chaîne à convertir
     * @returns {string} - Chaîne en majuscules
     */
    toUpperCase(str) {
        return str.split('').map(char => {
            return this.accentMap[char] || char.toUpperCase();
        }).join('');
    },

    /**
     * Met en majuscule la première lettre de chaque mot
     * @param {string} str - Chaîne à formater
     * @returns {string} - Chaîne formatée
     */
    capitalizeWords(str) {
        return str.split(/\s+/).map(word => {
            if (word.length === 0) return '';
            const firstChar = word.charAt(0);
            const upper = this.accentMap[firstChar] || firstChar.toUpperCase();
            return upper + word.slice(1).toLowerCase();
        }).join(' ');
    },

    /**
     * Handler pour input nom (tout en majuscules)
     * @param {KeyboardEvent} e - Événement keypress
     */
    handleNameUppercase(e) {
        const el = e.target;
        const charInput = e.key;

        // Ignorer les touches de contrôle
        if (e.ctrlKey || e.metaKey || e.altKey || charInput.length !== 1) {
            return;
        }

        e.preventDefault();

        const newChar = Procdeg.Validation.accentMap[charInput] || charInput.toUpperCase();
        const start = el.selectionStart;
        const end = el.selectionEnd;

        el.value = el.value.substring(0, start) + newChar + el.value.substring(end);
        el.setSelectionRange(start + 1, start + 1);

        // Déclencher l'événement input pour les listeners
        el.dispatchEvent(new Event('input', { bubbles: true }));
    },

    /**
     * Handler pour input prénom (première lettre de chaque mot en majuscule)
     * @param {KeyboardEvent} e - Événement keypress
     */
    handleNameCapitalize(e) {
        const el = e.target;
        const charInput = e.key;

        // Ignorer les touches de contrôle
        if (e.ctrlKey || e.metaKey || e.altKey) {
            return;
        }

        // Seulement les lettres et espaces
        if (!/[a-zA-ZÀ-ÿ\s-]/.test(charInput)) {
            return;
        }

        e.preventDefault();

        const cursorPosition = el.selectionStart;
        const currentValue = el.value;

        // Insérer le caractère
        const newValue = currentValue.substring(0, cursorPosition) + charInput + currentValue.substring(el.selectionEnd);

        // Reformater tout le texte
        const formatted = Procdeg.Validation.capitalizeWords(newValue);
        el.value = formatted;

        // Replacer le curseur
        el.setSelectionRange(cursorPosition + 1, cursorPosition + 1);

        // Déclencher l'événement input
        el.dispatchEvent(new Event('input', { bubbles: true }));
    },

    /**
     * Valide un formulaire patient
     * @param {Object} data - Données du formulaire
     * @returns {Object} - { valid: boolean, errors: string[] }
     */
    validatePatient(data) {
        const errors = [];

        if (!data.nom_patient || data.nom_patient.trim() === '') {
            errors.push('Le nom du patient est requis');
        }

        if (!data.prenom_patient || data.prenom_patient.trim() === '') {
            errors.push('Le prénom du patient est requis');
        }

        if (!data.ddn) {
            errors.push('La date de naissance est requise');
        } else {
            const ddn = new Date(data.ddn);
            const now = new Date();
            if (ddn > now) {
                errors.push('La date de naissance ne peut pas être dans le futur');
            }
        }

        return {
            valid: errors.length === 0,
            errors
        };
    },

    /**
     * Valide un formulaire médicament
     * @param {Object} data - Données du formulaire
     * @returns {Object} - { valid: boolean, errors: string[] }
     */
    validateMedication(data) {
        const errors = [];

        if (!data.nom || data.nom.trim() === '') {
            errors.push('Le nom du médicament est requis');
        }

        if (!data.voie) {
            errors.push('La voie d\'administration est requise');
        }

        if (!data.date_debut) {
            errors.push('La date de début est requise');
        }

        const duree = parseInt(data.duree);
        if (isNaN(duree) || duree < 1) {
            errors.push('La durée doit être d\'au moins 1 jour');
        }

        // Vérifier qu'au moins une posologie est remplie (sauf perfusion)
        if (data.voie !== 'intraveineuse') {
            const posologie = [
                parseInt(data.posologie_m) || 0,
                parseInt(data.posologie_a) || 0,
                parseInt(data.posologie_s) || 0,
                parseInt(data.posologie_n) || 0
            ];
            if (posologie.every(p => p === 0)) {
                // Pas d'erreur car certains médicaments n'ont pas de posologie MASN
            }
        }

        return {
            valid: errors.length === 0,
            errors
        };
    },

    /**
     * Formatte les données d'un formulaire
     * @param {FormData|HTMLFormElement} form - Formulaire ou FormData
     * @returns {Object} - Données formatées
     */
    getFormData(form) {
        const formData = form instanceof FormData ? form : new FormData(form);
        const data = {};

        for (const [key, value] of formData.entries()) {
            // Gérer les checkboxes multiples
            if (data[key] !== undefined) {
                if (!Array.isArray(data[key])) {
                    data[key] = [data[key]];
                }
                data[key].push(value);
            } else {
                data[key] = value;
            }
        }

        return data;
    }
};
