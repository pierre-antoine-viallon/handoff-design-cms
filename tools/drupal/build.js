// Export Drupal : compile le Bootstrap du thème, puis génère l'aperçu
// statique (drupal/apercu) avec Twig 3, le moteur de Drupal 11, et son
// sommaire d'après les rubriques de handoff.config.json.
// Usage : node tools/drupal/build.js [écran ...]
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const sass = require('sass');
const cfg = require('../config');

const THEME = cfg.dossierTheme, OUT = cfg.dossierApercu;
if (!fs.existsSync(THEME)) {
  console.error('Thème introuvable : ' + path.relative(cfg.RACINE, THEME) + '. Lancer d\'abord node tools/init.js.');
  process.exit(1);
}

// 1. Styles : les sources sont toutes en SCSS, le CSS est généré.
//    scss/bootstrap.scss       -> css/bootstrap.css
//    scss/<dossier>/<nom>.scss -> css/<dossier>/<nom>.css
//    components/<c>/<c>.scss   -> components/<c>/<c>.css
//    Les fichiers commençant par _ sont des partiels (pas de sortie).
const ENTETE = "/* Généré depuis le SCSS par tools/drupal/build.js : ne pas modifier à la main. */\n";
const lister = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? lister(path.join(d, e.name)) : [path.join(d, e.name)]) : [];
const sources = [...lister(path.join(THEME, "scss")), ...lister(path.join(THEME, "components"))]
  .filter((f) => f.endsWith(".scss") && !path.basename(f).startsWith("_"));
for (const src of sources) {
  const rel = path.relative(THEME, src);
  const cible = rel.startsWith("scss" + path.sep)
    ? path.join(THEME, "css", rel.slice(5).replace(/\.scss$/, ".css"))
    : src.replace(/\.scss$/, ".css");
  const r = sass.compile(src, {
    style: "expanded", quietDeps: true, loadPaths: [path.join(cfg.RACINE, "node_modules"), path.join(THEME, "scss")],
    silenceDeprecations: ["import", "global-builtin", "color-functions", "mixed-decls"],
  });
  fs.mkdirSync(path.dirname(cible), { recursive: true });
  // @charset doit rester en tête du fichier.
  const css = r.css.startsWith("@charset") ? r.css.replace(/^(@charset[^;]*;\n)/, "$1" + ENTETE) : ENTETE + r.css;
  fs.writeFileSync(cible, css + "\n");
}
console.log("styles : " + sources.length + " fichier(s) SCSS compilé(s)");

// 2. Pages de l'aperçu, régénérées entièrement sauf si des écrans sont donnés.
fs.mkdirSync(OUT, { recursive: true });
const seules = process.argv.slice(2);
if (!seules.length) for (const f of fs.readdirSync(OUT)) if (f.endsWith('.html')) fs.unlinkSync(path.join(OUT, f));
execFileSync('php', [path.join(__dirname, 'apercu.php'), THEME, OUT, ...seules], {
  stdio: 'inherit', env: { ...process.env, HANDOFF_SITE: cfg.theme.site || cfg.theme.label },
});

// 3. Sommaire (apercu/index.html) : une rubrique par entrée de la config,
// une carte par écran ; les gabarits absents de la config vont dans
// « Autres écrans ».
const pages = fs.readdirSync(OUT).filter((f) => f.endsWith('.html') && f !== 'index.html').map((f) => f.slice(0, -5));
const rubriques = (cfg.rubriques || []).map((r) => ({ ...r, ecrans: (r.ecrans || []).map((e) => [e.nom, e.titre || e.nom]) }));
const rangees = new Set(rubriques.flatMap((r) => r.ecrans.map((e) => e[0])));
const oublies = pages.filter((p) => !rangees.has(p));
if (oublies.length) rubriques.push({ titre: 'Autres écrans', texte: 'Gabarits présents dans le thème mais pas encore rangés dans handoff.config.json.', couleur: '#8C96B5', ecrans: oublies.map((p) => [p, p]) });
const manquants = [...rangees].filter((n) => !pages.includes(n));

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const fleche = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="sommaire__fleche"><path d="M9 18l6-6-6-6"/></svg>';
let total = 0;
const sections = rubriques.map((r, k) => {
  const ecrans = r.ecrans.filter((e) => pages.includes(e[0]));
  total += ecrans.length;
  if (!ecrans.length) return '';
  return `<section class="sommaire__rubrique" aria-labelledby="r${k}">
  <div class="sommaire__tete">
    <span class="sommaire__barre" style="background: ${esc(r.couleur || '#8C96B5')}"></span>
    <div class="sommaire__intitule">
      <h2 id="r${k}">${esc(r.titre)} <span>(${ecrans.length})</span></h2>
      ${r.texte ? '<p>' + esc(r.texte) + '</p>' : ''}
    </div>
  </div>
  <ul class="sommaire__liste">
${ecrans.map(([n, label]) => `    <li><a href="${n}.html"><span class="sommaire__texte"><strong>${esc(label)}</strong><span>${n}.html.twig</span></span>${fleche}</a></li>`).join('\n')}
  </ul>
</section>`;
}).join('\n');
fs.writeFileSync(path.join(OUT, 'index.html'), `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sommaire des écrans | ${esc(cfg.theme.label)}</title>
<link rel="stylesheet" href="sommaire.css">
</head>
<body class="sommaire">
<header class="sommaire__bandeau">
  <div class="sommaire__conteneur sommaire__bandeau-contenu">
    <div class="sommaire__presentation">
      <span class="sommaire__surtitre">Thème Drupal 11 ${esc(cfg.theme.label)}</span>
      <h1>Sommaire des écrans</h1>
      ${cfg.projet && cfg.projet.description ? '<p>' + esc(cfg.projet.description) + '</p>' : ''}
    </div>
    <dl class="sommaire__chiffres">
      <div><dt>Écrans</dt><dd>${total}</dd></div>
      <div><dt>Rubriques</dt><dd>${rubriques.filter((r) => r.ecrans.some((e) => pages.includes(e[0]))).length}</dd></div>
    </dl>
  </div>
</header>
<main class="sommaire__conteneur sommaire__corps">
${sections}
<p class="sommaire__note">Données de démonstration. Thème ${esc(cfg.theme.machine)} : Bootstrap 5.3, composants SDC, une page responsive par écran.</p>
</main>
</body>
</html>
`);
console.log('sommaire : ' + total + ' écran(s)' + (manquants.length ? ' ; prévus dans la config mais sans gabarit : ' + manquants.join(', ') : ''));
