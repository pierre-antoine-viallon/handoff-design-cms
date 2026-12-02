# Consignes pour Claude

Ce dépôt suit le skill `hand-off-theme` (lecture de la maquette, détection cross-page, oneshot Figma, éléments répétés, auto-vérification). Le README décrit les commandes.

## Dans le modèle lui-même (dépôt handoff-design-cms)

Ne pas y intégrer de projet client. On n'y améliore que l'outillage et le thème de départ, qui doivent rester génériques : aucun nom de client, de thème ou d'écran en dur dans `tools/`. Après toute modification, tester sur une copie : config remplie, `npm run init`, `npm run build:drupal`, serveur, `npm run check:drupal`, `npm run focus:drupal -- 1440` et `-- 390`.

## Dans un projet créé depuis le modèle

Le thème `drupal/__THEME__` n'est pas généré : chaque modification d'écran se reporte dans son gabarit dans la même session. Pierre-Antoine ne le redemande pas à chaque fois.

1. Lire la maquette selon le skill : `get_metadata` pour l'inventaire, `get_variable_defs` pour la charte, détection cross-page avant chaque bloc, un `get_design_context` par frame, second appel seulement ciblé.
2. Un écran = `drupal/__THEME__/templates/maquettes/<écran>.html.twig`, même nom que dans `handoff.config.json` ; en tête `{% set site_profil = '...' %}`, `{% set site_titre = '...' %}` et les données de démonstration en `{% set %}` ; commentaire d'en-tête avec la frame source et l'intégration Drupal prévue.
3. Conventions :
   - une seule page qui s'adapte (rupture à 768 px) ; texte différent entre téléphone et ordinateur avec `d-md-none` / `d-none d-md-inline`, ordre différent en CSS (`display: contents`, `order`) sans dupliquer le contenu ;
   - Bootstrap d'abord (grille, `btn`, `form-control`, `card`), CSS écrit à la main ensuite avec les variables `--__PREFIX__-*` ; une couleur de la charte va dans `scss/bootstrap.scss` ;
   - un composant Figma réutilisé devient un composant SDC (variantes en props, instances imbriquées en slots) ; un bloc partagé sans props devient un partiel ;
   - jamais de valeur brute quand une variable existe ; jamais de valeur inventée ;
   - ne jamais affaiblir l'anneau de focus de `css/base/base.css` ; un nouveau conteneur sombre s'ajoute à sa liste.
4. Références Figma : capture `shots/figma/<écran>-<largeur>.png` et relevé des textes `shots/figma/<écran>-<largeur>.json` pour chaque frame intégrée.
5. `npm run build:drupal`, serveur de test (`npm run serveur`), puis `npm run check:drupal`, `npm run focus:drupal -- 1440` et `-- 390`, `npm run figma:comparer`, `npm run figma:mesures`, et regarder les captures de `shots/cote-a-cote/`, en particulier au focus.
6. Tenir à jour `drupal/README.md` (tableau des écrans et des composants) et `handoff.config.json` (rubriques, nœuds Figma).
7. Résumé à Pierre-Antoine : écarts corrigés par familles (boutons, champs, colonnes, espacements, couleurs), état des contrôles, écarts restants assumés. Commiter et pousser ; ne rien déployer sans sa demande.
