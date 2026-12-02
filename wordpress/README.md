# Branche WordPress (à venir)

Rien n'est encore outillé ici. Piste retenue pour rester au plus près du natif WordPress :

- thème en blocs (block theme) : les tokens de la maquette (couleurs, typographies, espacements, rayons) dans `theme.json`, qui alimente aussi les styles globaux de Gutenberg ;
- les sections de la maquette en compositions de blocs natifs (patterns) ; seuls les vrais composants sur mesure en blocs custom avec `block.json` ;
- des zones InnerBlocks là où le rédacteur doit éditer librement ;
- aperçu avec WordPress Playground (ou wp-env) à la place de l'aperçu Twig, puis les mêmes contrôles que la branche Drupal (`check`, `focus`, comparaison Figma) sur cet aperçu.

Option écartée pour l'instant : Timber + ACF Blocks (Twig dans WordPress), trop éloigné du natif.

En attendant, le pipeline agentique WordPress suit la branche WordPress du skill `hand-off-theme` (blocs SCSS, `_variables.scss`, `reference-blocks/`).
