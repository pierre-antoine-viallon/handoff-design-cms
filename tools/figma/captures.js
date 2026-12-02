// Captures de référence de la maquette Figma : une image PNG par écran et
// par largeur, dans shots/figma/<écran>-<largeur>.png, à l'échelle 1 (la
// largeur de l'image est celle de la frame).
//
// Les frames sont celles de handoff.config.json (ecrans[].figma, une clé de
// nœud par largeur, par exemple { "390": "12:345", "1440": "12:300" }).
// Usage : FIGMA_TOKEN=... node tools/figma/captures.js [écran ...]
//
// Sans jeton (ou sans accès réseau à api.figma.com), deux autres voies
// donnent le même résultat :
// - Claude, avec le serveur MCP Figma : get_screenshot de chaque frame,
//   enregistrée sous le même nom ;
// - à la main dans Figma : sélectionner la frame, Export PNG 1x, renommer.
const fs = require('fs'), path = require('path');
const cfg = require('../config');

const jeton = process.env.FIGMA_TOKEN;
const m = String(cfg.source.figma || '').match(/figma\.com\/(?:design|file)\/([A-Za-z0-9]+)(?:\/branch\/([A-Za-z0-9]+))?/);
if (!jeton) { console.error('FIGMA_TOKEN manquant (jeton personnel Figma, droit de lecture des fichiers).'); process.exit(1); }
if (!m) { console.error('source.figma ne contient pas d\'adresse de fichier Figma valide.'); process.exit(1); }
const cle = m[2] || m[1];

(async () => {
  const choix = process.argv.slice(2);
  const demandes = [];
  for (const e of cfg.ecrans) {
    if (choix.length && !choix.includes(e.nom)) continue;
    for (const [largeur, noeud] of Object.entries(e.figma || {})) if (noeud) demandes.push({ nom: e.nom, largeur, noeud: noeud.replace('-', ':') });
  }
  if (!demandes.length) { console.error('Aucune frame renseignée dans ecrans[].figma.'); process.exit(1); }
  fs.mkdirSync(cfg.dossierFigma, { recursive: true });
  const ids = [...new Set(demandes.map((d) => d.noeud))].join(',');
  const rep = await fetch(`https://api.figma.com/v1/images/${cle}?ids=${encodeURIComponent(ids)}&format=png&scale=1`, { headers: { 'X-Figma-Token': jeton } });
  if (!rep.ok) { console.error('API Figma : ' + rep.status + ' ' + (await rep.text())); process.exit(1); }
  const { images = {}, err } = await rep.json();
  if (err) { console.error('API Figma : ' + err); process.exit(1); }
  for (const d of demandes) {
    const url = images[d.noeud];
    if (!url) { console.log('sans image : ' + d.nom + ' ' + d.largeur + ' (' + d.noeud + ')'); continue; }
    const png = Buffer.from(await (await fetch(url)).arrayBuffer());
    const fichier = path.join(cfg.dossierFigma, `${d.nom}-${d.largeur}.png`);
    fs.writeFileSync(fichier, png);
    console.log(path.relative(cfg.RACINE, fichier));
  }
})();
