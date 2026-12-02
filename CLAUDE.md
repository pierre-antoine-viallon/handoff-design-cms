# Consignes pour Claude

Ce dépôt suit le skill `hand-off-theme` (lecture de la maquette, détection cross-page, oneshot Figma, éléments répétés, auto-vérification). Le README décrit les commandes.

## Dans le modèle lui-même (dépôt handoff-design-cms)

Ne pas y intégrer de projet client. On n'y améliore que l'outillage et le thème de départ, qui doivent rester génériques : aucun nom de client, de thème ou d'écran en dur dans `tools/`. Après toute modification, tester sur une copie : config remplie, `npm run init`, `npm run build:drupal`, serveur, `npm run check:drupal`, `npm run focus:drupal -- 1440` et `-- 390`.

## Dans un projet créé depuis le modèle

Le thème `drupal/__THEME__` n'est pas généré : chaque modification d'écran se reporte dans son gabarit dans la même session. Pierre-Antoine ne le redemande pas à chaque fois.

1. Lire la maquette selon le skill : `get_metadata` pour l'inventaire, `get_variable_defs` pour la charte, détection cross-page avant chaque bloc, un `get_design_context` par frame, second appel seulement ciblé.
2. Un écran = `drupal/__THEME__/templates/maquettes/<écran>.html.twig`, même nom que dans `handoff.config.json` ; en tête `{% set site_profil = '...' %}`, `{% set site_titre = '...' %}` et les données de démonstration en `{% set %}` ; commentaire d'en-tête avec la frame source et l'intégration Drupal prévue.
3. Conventions :
   - les sources de style sont toutes en SCSS (`scss/`, `components/<c>/<c>.scss`), chacune commençant par `@import` du socle `_outils.scss` ; les fichiers CSS sont générés par le build et ne se modifient jamais ;
   - couleurs : palette dans `scss/_variables.scss` seulement ; chaque section porte un thème (`data-bs-theme`, déclaré dans `scss/bootstrap.scss`) et les composants ne lisent que des rôles (`--bs-body-color`, `--bs-secondary-color`, `--bs-border-color`, `--<prefixe>-surface`, `--<prefixe>-focus`…), jamais une couleur de section ;
   - Bootstrap d'abord pour chaque motif (accordion, carousel, navbar, form-floating, form-check, card, row/col, btn + button-variant), avec les attributs ARIA de la table du skill ; tout écart à Bootstrap est noté dans `drupal/README.md` ;
   - points de rupture par les mixins `media-breakpoint-up/down`, jamais de `@media` en pixels ;
   - une seule page qui s'adapte (rupture à 768 px) ; texte différent entre téléphone et ordinateur avec `d-md-none` / `d-none d-md-inline`, ordre différent en CSS (`display: contents`, `order`) sans dupliquer le contenu ;
   - un composant Figma réutilisé devient un composant SDC (variantes en props, instances imbriquées en slots) ; un bloc partagé sans props devient un partiel ;
   - jamais de valeur brute quand une variable existe ; jamais de valeur inventée ;
   - ne jamais affaiblir l'anneau de focus de `scss/base/base.scss` ; sa couleur vient du thème.
4. Références Figma : capture `shots/figma/<écran>-<largeur>.png` et relevé des textes `shots/figma/<écran>-<largeur>.json` pour chaque frame intégrée.
5. `npm run build:drupal`, serveur de test (`npm run serveur`), puis `npm run check:drupal`, `npm run focus:drupal -- 1440` et `-- 390`, `npm run figma:comparer`, `npm run figma:mesures`, et regarder les captures de `shots/cote-a-cote/`, en particulier au focus.
6. Tenir à jour `drupal/README.md` (tableau des écrans et des composants) et `handoff.config.json` (rubriques, nœuds Figma).
7. Résumé à Pierre-Antoine : écarts corrigés par familles (boutons, champs, colonnes, espacements, couleurs), état des contrôles, écarts restants assumés. Commiter et pousser ; ne rien déployer sans sa demande.
