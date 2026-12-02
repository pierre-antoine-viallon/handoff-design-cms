// Lecture de handoff.config.json, partagée par tous les outils.
const fs = require('fs'), path = require('path');

const RACINE = path.resolve(__dirname, '..');
const brut = JSON.parse(fs.readFileSync(path.join(RACINE, 'handoff.config.json'), 'utf8'));

const ecrans = (brut.rubriques || []).flatMap((r) => r.ecrans || []);

module.exports = {
  RACINE,
  ...brut,
  ecrans,
  // Thème Drupal : drupal/<machine>, aperçu statique : drupal/apercu.
  dossierTheme: path.join(RACINE, 'drupal', brut.theme.machine),
  dossierApercu: path.join(RACINE, 'drupal', 'apercu'),
  // Captures de la maquette Figma, une par écran et par largeur.
  dossierFigma: path.join(RACINE, 'shots', 'figma'),
  // Serveur de test (tools/serveur.js) : racine du dépôt sur le port 8765.
  base: 'http://127.0.0.1:8765/',
  largeurs: brut.largeurs && brut.largeurs.length ? brut.largeurs : [390, 1440],
};
