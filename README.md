# handoff-design-cms

Modèle de dépôt pour le hand-off design vers intégration chez ads-COM : une maquette Figma (ou Claude Design) devient un thème de CMS, avec un aperçu statique, des contrôles automatiques et une comparaison chiffrée à la maquette.

Un dépôt par projet : créer le projet depuis ce modèle (bouton « Use this template » sur GitHub), jamais par une branche de celui-ci. Les améliorations de l'outillage se font ici puis se reportent dans les projets qui en ont besoin.

Méthode complète : skill Claude `hand-off-theme`.

| Cible | État |
| --- | --- |
| Drupal 11 (SDC + Bootstrap 5.3) | prêt : dossier `drupal/`, outils `tools/drupal/` |
| WordPress | à venir : voir `wordpress/README.md` |

## Démarrer un projet

1. Créer le dépôt du projet depuis ce modèle, puis `npm install` (Node 18 ou plus, PHP 8.1 ou plus pour l'aperçu Twig).
2. Remplir `handoff.config.json` :
   - `theme.machine` (nom machine Drupal, par exemple `via_am`), `theme.label`, `theme.prefixe` (préfixe des variables CSS, par exemple `via`), `theme.site` ;
   - `source.figma` : adresse du fichier Figma ; `source.reference` : dossier des pages HTML de référence si la source est Claude Design ;
   - `rubriques` : les écrans, rangés par rubrique, avec pour chacun les nœuds des frames Figma par largeur (`"figma": { "390": "12:345", "1440": "12:300" }`).
3. `npm run init` : renomme le thème de départ `drupal/__THEME__` en `drupal/<machine>` et remplace les marqueurs. Une seule fois.
4. `npm run build:drupal` : compile Bootstrap aux couleurs de la charte et rend l'aperçu dans `drupal/apercu/` (sommaire dans `index.html`).

## Styles : SCSS seulement

Les sources de style sont en SCSS : `scss/` (palette, socle, Bootstrap, thèmes, base, mise en page, pages) et `components/<c>/<c>.scss`. `npm run build:drupal` les compile toutes ; les fichiers `.css` sont générés et ne se modifient pas à la main. Les couleurs passent par des thèmes de section (`data-bs-theme`) : un composant prend seul les couleurs de la section qui le contient.

## Contrôler

Lancer d'abord le serveur de test dans un terminal à part : `npm run serveur` (http://127.0.0.1:8765/drupal/apercu/).

| Commande | Ce qu'elle vérifie | Objectif |
| --- | --- | --- |
| `npm run check:drupal` | erreurs JS, débordement horizontal, liens internes, identifiants en double, axe-core WCAG 2.1 A et AA, à chaque largeur de la config | zéro |
| `npm run focus:drupal -- 1440` puis `-- 390` | parcours au Tab : contour visible d'au moins 2 px ou anneau, non rogné | zéro |
| `npm run figma:comparer [écran]` | écart pixel avec les captures Figma, côte à côte (`shots/cote-a-cote/`), carte des écarts (`shots/figma-ecarts/`) | écarts limités aux adaptations voulues |
| `npm run figma:mesures [écran]` | taille, graisse, interligne, couleur, police et position des textes, contre le relevé `shots/figma/<écran>-<largeur>.json` | zéro écart au-delà de 2 px |
| `npm run cd:ecarts -- <largeur>` et `npm run cd:cote-a-cote -- <écran>` | source Claude Design : mêmes mesures contre les pages HTML de référence | zéro écart au-delà de 2 px |

### Captures et relevés Figma

Les références sont rangées dans `shots/figma/` (versionnées) :

- `<écran>-<largeur>.png` : capture de la frame à l'échelle 1. Trois façons de l'obtenir : `FIGMA_TOKEN=... npm run figma:captures` (API Figma, d'après les nœuds de la config), `get_screenshot` du serveur MCP Figma depuis Claude, ou Export PNG 1x dans Figma.
- `<écran>-<largeur>.json` : relevé des textes tiré de `get_design_context`, une entrée par texte : `{ "t": "Texte exact", "fs": 16, "fw": 700, "lh": 24, "c": "#1A1F36", "ff": "Inter", "x": 120, "y": 340 }` (champs facultatifs sauf `t`).

## Organisation

```
handoff.config.json        projet, thème, source, largeurs, écrans
drupal/__THEME__/          thème de départ (renommé par npm run init)
drupal/apercu/             aperçu statique généré (+ drupal-shim.js, sommaire.css)
drupal/README.md           README du thème, à compléter pendant le projet
tools/config.js            lecture de la config
tools/init.js              initialisation du thème
tools/serveur.js           serveur de test (port 8765)
tools/drupal/              build, aperçu Twig 3 (apercu.php + Twig vendu dans vendor/), check, focus
tools/figma/               captures, comparaison pixel, mesures de texte
tools/claude-design/       écarts et côte à côte contre une référence HTML
shots/                     rendus de contrôle (générés), références Figma dans shots/figma/
wordpress/                 branche WordPress (à venir)
```

## Livrer

Zip du dossier `drupal/` (README.md, thème, aperçu) pour l'équipe Drupal. Le thème s'installe avec `drush theme:install <machine>` ; `drupal/apercu/` et `drupal-shim.js` ne vont pas sur le site.
