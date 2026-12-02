// Aperçu seulement : remplace core/drupal et core/once hors de Drupal.
// Ne pas charger dans le site.
(function () {
  const Drupal = window.Drupal = window.Drupal || { behaviors: {} };
  Drupal.t = (s, args) => { if (args) for (const k in args) s = s.split(k).join(args[k]); return s; };
  Drupal.attachBehaviors = (context = document, settings = {}) => {
    for (const b of Object.values(Drupal.behaviors)) if (b && typeof b.attach === 'function') b.attach(context, settings);
  };
  const vus = new WeakMap();
  window.once = (id, selecteur, context = document) => {
    const els = typeof selecteur === 'string' ? [...context.querySelectorAll(selecteur)] : [].concat(selecteur);
    return els.filter(el => { const s = vus.get(el) || new Set(); if (s.has(id)) return false; s.add(id); vus.set(el, s); return true; });
  };
  window.drupalSettings = window.drupalSettings || {};
  document.addEventListener('DOMContentLoaded', () => Drupal.attachBehaviors(document, window.drupalSettings));
})();
