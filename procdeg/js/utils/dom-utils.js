/**
 * Procdeg - DOM Utilities
 * Toasts, dialogs, formatage dates, debounce
 */

// Namespace global
window.Procdeg = window.Procdeg || {};

Procdeg.Utils = {
    // ==================== TOAST NOTIFICATIONS ====================

    /**
     * Affiche une notification toast
     * @param {string} message - Le message à afficher
     * @param {string} type - Type: 'success', 'warning', 'danger', 'info'
     * @param {number} duration - Durée en ms (default: 3000)
     */
    toast(message, type = 'info', duration = 3000) {
        const container = document.getElementById('toast-container');
        const template = document.getElementById('template-toast');

        if (!container || !template) {
            console.warn('Toast: container ou template non trouvé');
            return;
        }

        const toast = template.content.cloneNode(true).querySelector('.toast');
        toast.classList.add(`toast-${type}`);

        // Icon selon le type
        const iconMap = {
            success: 'fa-circle-check',
            warning: 'fa-triangle-exclamation',
            danger: 'fa-circle-xmark',
            info: 'fa-circle-info'
        };
        toast.querySelector('.toast-icon').classList.add('fa-solid', iconMap[type] || iconMap.info);
        toast.querySelector('.toast-message').textContent = message;

        // Close button
        toast.querySelector('.toast-close').addEventListener('click', () => {
            this.closeToast(toast);
        });

        container.appendChild(toast);

        // Auto-close
        if (duration > 0) {
            setTimeout(() => this.closeToast(toast), duration);
        }

        return toast;
    },

    closeToast(toast) {
        toast.classList.add('toast-exit');
        toast.addEventListener('animationend', () => toast.remove());
    },

    // ==================== DIALOGS ====================

    /**
     * Ouvre un dialog HTML5 natif
     * @param {string|HTMLDialogElement} dialog - ID ou élément dialog
     */
    openDialog(dialog) {
        const el = typeof dialog === 'string' ? document.getElementById(dialog) : dialog;
        if (el && typeof el.showModal === 'function') {
            el.showModal();
        }
    },

    /**
     * Ferme un dialog HTML5 natif
     * @param {string|HTMLDialogElement} dialog - ID ou élément dialog
     */
    closeDialog(dialog) {
        const el = typeof dialog === 'string' ? document.getElementById(dialog) : dialog;
        if (el && typeof el.close === 'function') {
            el.close();
        }
    },

    /**
     * Affiche un dialog de confirmation
     * @param {string} message - Message de confirmation
     * @returns {Promise<boolean>} - true si confirmé, false sinon
     */
    confirm(message) {
        return new Promise((resolve) => {
            const modal = document.getElementById('confirmModal');
            const messageEl = document.getElementById('confirm-message');
            const okBtn = document.getElementById('confirm-ok');

            if (!modal || !messageEl || !okBtn) {
                resolve(window.confirm(message));
                return;
            }

            messageEl.textContent = message;

            const handleOk = () => {
                cleanup();
                this.closeDialog(modal);
                resolve(true);
            };

            const handleCancel = () => {
                cleanup();
                resolve(false);
            };

            const cleanup = () => {
                okBtn.removeEventListener('click', handleOk);
                modal.removeEventListener('close', handleCancel);
            };

            okBtn.addEventListener('click', handleOk);
            modal.addEventListener('close', handleCancel);

            this.openDialog(modal);
        });
    },

    /**
     * Affiche une alerte (dialog informatif)
     * @param {string} message - Message à afficher
     */
    async alert(message) {
        const modal = document.getElementById('confirmModal');
        const messageEl = document.getElementById('confirm-message');
        const okBtn = document.getElementById('confirm-ok');

        if (!modal || !messageEl) {
            window.alert(message);
            return;
        }

        messageEl.textContent = message;
        okBtn.textContent = 'OK';

        return new Promise((resolve) => {
            const handleClose = () => {
                okBtn.textContent = 'Confirmer';
                modal.removeEventListener('close', handleClose);
                resolve();
            };

            modal.addEventListener('close', handleClose);
            okBtn.addEventListener('click', () => this.closeDialog(modal), { once: true });

            this.openDialog(modal);
        });
    },

    // ==================== DATE FORMATTING ====================

    /**
     * Formate une date ISO en format français
     * @param {string|Date} date - Date à formater
     * @returns {string} - Date formatée
     */
    formatDate(date) {
        const d = this.parseLocalDate(date);
        return d.toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
    },

    /**
     * Parse une date en heure locale (évite le décalage UTC)
     * @param {string|Date} date - Date à parser
     * @returns {Date} - Date en heure locale
     */
    parseLocalDate(date) {
        if (date instanceof Date) return date;
        if (typeof date === 'string') {
            // Extraire YYYY-MM-DD du début de la chaîne (gère aussi YYYY-MM-DDTHH:MM:SS)
            const match = date.match(/^(\d{4})-(\d{2})-(\d{2})/);
            if (match) {
                return new Date(parseInt(match[1]), parseInt(match[2]) - 1, parseInt(match[3]));
            }
        }
        return new Date(date);
    },

    /**
     * Formate une date ISO en format court avec heure
     * @param {string|Date} date - Date à formater
     * @returns {string} - Date formatée
     */
    formatDateTime(date) {
        const d = date instanceof Date ? date : new Date(date);
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const year = d.getFullYear();
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        return `${day}/${month}/${year} à ${hours}:${minutes}`;
    },

    /**
     * Formate une date en format YYYY-MM-DD pour les inputs date
     * @param {Date} date - Date à formater
     * @returns {string} - Date au format YYYY-MM-DD
     */
    formatDateInput(date) {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    // ==================== UTILITIES ====================

    /**
     * Debounce une fonction
     * @param {Function} func - Fonction à debouncer
     * @param {number} wait - Délai en ms
     * @returns {Function} - Fonction debouncée
     */
    debounce(func, wait = 300) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    /**
     * Génère un ID unique
     * @param {string} prefix - Préfixe de l'ID
     * @returns {string} - ID unique
     */
    generateId(prefix = 'id') {
        return `${prefix}_${Math.random().toString(36).substr(2, 9)}`;
    },

    /**
     * Échappe le HTML pour éviter les injections XSS
     * @param {string} str - Chaîne à échapper
     * @returns {string} - Chaîne échappée
     */
    escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    },

    /**
     * Clone un objet en profondeur
     * @param {Object} obj - Objet à cloner
     * @returns {Object} - Clone de l'objet
     */
    deepClone(obj) {
        return JSON.parse(JSON.stringify(obj));
    }
};

// Raccourci global
window.toast = Procdeg.Utils.toast.bind(Procdeg.Utils);
