// Initialisation d'un projet à partir du modèle : renomme le thème de départ
// (drupal/__THEME__) d'après handoff.config.json et remplace les marqueurs
// __THEME__, __LABEL__, __PREFIX__ et __SITE__ dans ses fichiers.
// Usage : node tools/init.js   (une seule fois, après avoir rempli la config)
const fs = require('fs'), path = require('path');
const cfg = require('./config');

const source = path.join(cfg.RACINE, 'drupal', '__THEME__');
const { machine, label, prefixe, site } = cfg.theme;

if (!/^[a-z][a-z0-9_]*$/.test(machine) || machine === 'mon_theme') {
  console.error('theme.machine doit être renseigné dans handoff.config.json (minuscules, chiffres, soulignés), par exemple via_am.');
  process.exit(1);
}
if (!/^[a-z][a-z0-9-]*$/.test(prefixe)) {
  console.error('theme.prefixe doit être court, en minuscules (préfixe des variables CSS --<prefixe>-*).');
  process.exit(1);
}
if (!fs.existsSync(source)) {
  console.error('Le thème de départ drupal/__THEME__ n\'existe plus : le projet est déjà initialisé (' + path.relative(cfg.RACINE, cfg.dossierTheme) + ').');
  process.exit(1);
}

const remplacer = (texte) => texte
  .split('__THEME__').join(machine)
  .split('__LABEL__').join(label)
  .split('__PREFIX__').join(prefixe)
  .split('__SITE__').join(site || label);

const TEXTE = /\.(yml|theme|php|twig|scss|css|js|md|json|txt|svg)$/;
function parcourir(dossier) {
  for (const nom of fs.readdirSync(dossier)) {
    const chemin = path.join(dossier, nom);
    if (fs.statSync(chemin).isDirectory()) { parcourir(chemin); continue; }
    if (TEXTE.test(nom) && !chemin.includes(path.join('js', 'vendor'))) {
      fs.writeFileSync(chemin, remplacer(fs.readFileSync(chemin, 'utf8')));
    }
    if (nom.includes('__THEME__')) fs.renameSync(chemin, path.join(dossier, nom.split('__THEME__').join(machine)));
  }
}
parcourir(source);
fs.renameSync(source, cfg.dossierTheme);

// README du thème et CLAUDE.md du projet portent aussi les marqueurs.
for (const f of ['drupal/README.md', 'CLAUDE.md']) {
  const p = path.join(cfg.RACINE, f);
  if (fs.existsSync(p)) fs.writeFileSync(p, remplacer(fs.readFileSync(p, 'utf8')));
}
console.log('Thème créé : drupal/' + machine + ' (variables CSS --' + prefixe + '-*).');
console.log('Étapes suivantes : npm run build:drupal, puis node tools/serveur.js et npm run check:drupal.');
