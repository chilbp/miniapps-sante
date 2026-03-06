/**
 * Procdeg - Service Worker
 * Cache pour fonctionnement hors ligne
 */

const CACHE_NAME = 'procdeg-v2';

const STATIC_ASSETS = [
    './',
    './index.html',
    './manifest.json',
    // CSS
    './vendor/css/pico.min.css',
    './vendor/css/autocomplete.css',
    './css/variables.css',
    './css/components.css',
    './css/layout.css',
    './css/app.css',
    './css/print.css',
    // JS
    './vendor/js/dexie.min.js',
    './vendor/js/autocomplete.umd.js',
    './js/utils/dom-utils.js',
    './js/utils/validation.js',
    './js/db.js',
    './js/app.js',
    // Data
    './data/prescriptibles.json'
];

// External assets (Font Awesome CDN)
const EXTERNAL_ASSETS = [
    'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css'
];

// Installation - Cache les assets statiques
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[SW] Mise en cache des assets statiques');
                // Cache les assets locaux
                return cache.addAll(STATIC_ASSETS.filter(asset => !asset.startsWith('http')));
            })
            .then(() => {
                // Cache les assets externes (optionnel, en cas d'échec on continue)
                return caches.open(CACHE_NAME).then(cache => {
                    return Promise.allSettled(
                        EXTERNAL_ASSETS.map(url =>
                            fetch(url)
                                .then(response => {
                                    if (response.ok) {
                                        return cache.put(url, response);
                                    }
                                })
                                .catch(() => {
                                    console.log(`[SW] Impossible de mettre en cache: ${url}`);
                                })
                        )
                    );
                });
            })
            .then(() => self.skipWaiting())
    );
});

// Activation - Supprime les anciens caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames
                        .filter((name) => name !== CACHE_NAME)
                        .map((name) => {
                            console.log(`[SW] Suppression ancien cache: ${name}`);
                            return caches.delete(name);
                        })
                );
            })
            .then(() => self.clients.claim())
    );
});

// Fetch - Stratégie Cache First avec fallback réseau
self.addEventListener('fetch', (event) => {
    const { request } = event;

    // Ignorer les requêtes non-GET
    if (request.method !== 'GET') {
        return;
    }

    // Ignorer les requêtes vers d'autres domaines (sauf Font Awesome)
    const url = new URL(request.url);
    const isSameOrigin = url.origin === location.origin;
    const isAllowedExternal = EXTERNAL_ASSETS.some(asset => request.url.startsWith(asset.split('/').slice(0, 3).join('/')));

    if (!isSameOrigin && !isAllowedExternal) {
        return;
    }

    event.respondWith(
        caches.match(request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    // Retourner le cache et mettre à jour en arrière-plan
                    if (isSameOrigin) {
                        event.waitUntil(
                            fetch(request)
                                .then((response) => {
                                    if (response.ok) {
                                        return caches.open(CACHE_NAME)
                                            .then((cache) => cache.put(request, response));
                                    }
                                })
                                .catch(() => {})
                        );
                    }
                    return cachedResponse;
                }

                // Si pas en cache, aller chercher sur le réseau
                return fetch(request)
                    .then((response) => {
                        // Ne pas mettre en cache les réponses non-OK
                        if (!response.ok) {
                            return response;
                        }

                        // Cloner la réponse pour le cache
                        const responseToCache = response.clone();
                        caches.open(CACHE_NAME)
                            .then((cache) => {
                                cache.put(request, responseToCache);
                            });

                        return response;
                    })
                    .catch(() => {
                        // Fallback pour les pages HTML
                        if (request.headers.get('accept')?.includes('text/html')) {
                            return caches.match('./index.html');
                        }
                        return new Response('Offline', { status: 503 });
                    });
            })
    );
});

// Message pour forcer la mise à jour
self.addEventListener('message', (event) => {
    if (event.data === 'skipWaiting') {
        self.skipWaiting();
    }
});
