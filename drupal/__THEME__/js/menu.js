/**
 * @file
 * Modèle de comportement : marque le lien de navigation de la page courante
 * (aria-current) quand le gabarit ne l'a pas déjà fait.
 */
(function (Drupal, once) {
  Drupal.behaviors.__THEME__Menu = {
    attach(context) {
      once('menu-courant', '.site-header__nav a', context).forEach((lien) => {
        const href = lien.getAttribute('href') || '';
        if (!href.startsWith('#') && !lien.hasAttribute('aria-current') && lien.pathname === window.location.pathname) {
          lien.setAttribute('aria-current', 'page');
        }
      });
    },
  };
})(Drupal, once);
