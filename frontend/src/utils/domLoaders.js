// Utilitaires de chargement dynamique de <script> et <link rel="stylesheet">.
// Utilisés par les composants de carte (MapLibre GL via CDN) pour éviter de
// recharger plusieurs fois le même script/style quand un composant est
// monté/démonté (ouverture/fermeture de modale, changement de page, etc.)
//
// Auparavant dupliqué à l'identique dans 5 fichiers :
// GoogleMapAteliers.jsx, LeafletGPSInterne.jsx, Ateliers.jsx,
// ModifierAtelier.jsx, Reserver.jsx.

export function ensureScript(src, id) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('window is undefined'));
    if (id) {
      const existing = document.getElementById(id);
      if (existing && existing.dataset.loaded === 'true') return resolve();
    }
    const existingBySrc = src ? document.querySelector(`script[src="${src}"]`) : null;
    if (existingBySrc && existingBySrc.dataset.loaded === 'true') return resolve();
    const s = document.createElement('script');
    if (id) s.id = id;
    if (src) s.src = src;
    s.async = true; s.defer = true;
    s.onload = () => { s.dataset.loaded = 'true'; resolve(); };
    s.onerror = () => reject(new Error(`Failed to load script: ${src || id}`));
    document.head.appendChild(s);
  });
}

export function ensureStyle(href, id) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('window is undefined'));
    if (id) { const existing = document.getElementById(id); if (existing) return resolve(); }
    const existingByHref = href ? document.querySelector(`link[href="${href}"]`) : null;
    if (existingByHref) return resolve();
    const l = document.createElement('link');
    if (id) l.id = id; l.rel = 'stylesheet'; l.href = href;
    l.onload = () => resolve();
    l.onerror = () => reject(new Error(`Failed to load css: ${href || id}`));
    document.head.appendChild(l);
  });
}
