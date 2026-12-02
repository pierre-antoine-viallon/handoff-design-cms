// Source Claude Design : captures côte à côte, à gauche la référence HTML
// (source.reference), à droite l'aperçu du thème Drupal (drupal/apercu),
// aux largeurs de handoff.config.json. Pour une source Figma, voir
// tools/figma/comparer.js.
// Usage : node tools/claude-design/cote-a-cote.js écran [écran...]
// Écrit shots/cote-a-cote/<écran>-<largeur>.png. Attend le serveur de test sur le port 8765.
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const fs = require('fs'), path = require('path');
const cfg = require('../config');
const DOSSIER = path.join(cfg.RACINE, 'shots/cote-a-cote');
const BASE = cfg.base;
const REF = String(cfg.source.reference || '').replace(/^\/+|\/+$/g, '');
async function capture(p, url) {
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(250);
  return PNG.sync.read(await p.screenshot({ fullPage: true }));
}
(async () => {
  const pages = process.argv.slice(2);
  if (!pages.length) { console.log('Usage : node tools/claude-design/cote-a-cote.js écran [écran...]'); process.exit(1); }
  fs.mkdirSync(DOSSIER, { recursive: true });
  const b = await chromium.launch();
  for (const w of cfg.largeurs) {
    const p = await b.newPage({ viewport: { width: w, height: w < 600 ? 844 : 900 } });
    for (const n of pages) {
      const A = await capture(p, BASE + REF + '/' + n + '.html');
      const B = await capture(p, BASE + 'drupal/apercu/' + n + '.html');
      const gap = 20, o = new PNG({ width: A.width + gap + B.width, height: Math.max(A.height, B.height) });
      o.data.fill(200);
      PNG.bitblt(A, o, 0, 0, A.width, A.height, 0, 0);
      PNG.bitblt(B, o, 0, 0, B.width, B.height, A.width + gap, 0);
      fs.writeFileSync(path.join(DOSSIER, `${n}-${w}.png`), PNG.sync.write(o));
      console.log(path.relative(process.cwd(), path.join(DOSSIER, `${n}-${w}.png`)));
    }
    await p.close();
  }
  await b.close();
})();
