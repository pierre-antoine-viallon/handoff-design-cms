# Thème Drupal __LABEL__

Thème Drupal 11 `__THEME__` : Bootstrap 5.3, composants SDC, une page responsive par écran. Issu du modèle handoff-design-cms.

## Installation

1. Copier `__THEME__/` dans `web/themes/custom/` du site.
2. `drush theme:install __THEME__ && drush config:set system.theme default __THEME__ -y`
3. `drush cr`

Le dossier `apercu/` n'est pas à installer : c'est l'aperçu statique des gabarits, rendu hors Drupal.

## Organisation

```
__THEME__.info.yml          régions : header, hero, highlighted, content, footer
__THEME__.libraries.yml     global, bootstrap, page-<profil>, un comportement JS par bibliothèque
__THEME__.theme             variables communes (site_*), profil, suggestion page--<profil>
scss/bootstrap.scss         variables Bootstrap de la charte (seul fichier compilé)
css/bootstrap.css           compilé, jamais modifié à la main
css/base, css/layout, css/pages   CSS écrit à la main, variables --__PREFIX__-*
js/                         Drupal.behaviors + once, un fichier par comportement
fonts/, images/             polices et images hébergées avec le thème
components/                 composants SDC
templates/layout/           _shell (coque commune), page, page--front, page--<profil>
templates/partials/         blocs partagés entre écrans
templates/maquettes/        un gabarit par écran, données de démonstration
```

## Composants

| Composant | Rôle | Props | Slots |
| --- | --- | --- | --- |
| site-header | en-tête, navigation | home_url, logo, site_name, nav, active | actions |
| site-footer | pied de page | footer | |
| carte | carte de contenu (modèle) | titre, texte, url, variant | pied |

## Écrans

| Écran | Frame ordinateur | Frame téléphone | Gabarit | Intégration Drupal prévue |
| --- | --- | --- | --- | --- |
| Écran d'exemple | | | maquettes/exemple.html.twig | à définir |

## Bibliothèques JS

| Bibliothèque | Rôle | En production |
| --- | --- | --- |
| bootstrap | JavaScript de Bootstrap 5.3.3 | à garder |
| menu | lien courant de la navigation | à garder |

## Points à trancher

- 
