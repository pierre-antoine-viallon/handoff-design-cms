// Comparaison visuelle de l'aperçu du thème avec les captures Figma.
// Pour chaque image shots/figma/<écran>-<largeur>.png : capture pleine page
// de drupal/apercu/<écran>.html à la largeur de l'image, puis
// - écart pixel (pixelmatch), écrit dans shots/figma-ecarts/<écran>-<largeur>.png ;
// - côte à côte (Figma à gauche, thème à droite) dans shots/cote-a-cote/.
// Le pourcentage de pixels différents et l'écart de hauteur s'affichent par écran.
// Usage : node tools/figma/comparer.js [écran ...]
// Attend le serveur de test (node tools/serveur.js).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const { PNG } = require('pngjs');
const pixelmatch = require('pixelmatch');
const cfg = require('../config');

const ECARTS = path.join(cfg.RACINE, 'shots', 'figma-ecarts');
const COTE = path.join(cfg.RACINE, 'shots', 'cote-a-cote');

// Agrandit une image à la taille donnée (fond gris clair), sans la déformer.
function cadrer(img, w, h) {
  if (img.width === w && img.height === h) return img;
  const o = new PNG({ width: w, height: h });
  o.data.fill(235);
  PNG.bitblt(img, o, 0, 0, Math.min(img.width, w), Math.min(img.height, h), 0, 0);
  return o;
}

(async () => {
  if (!fs.existsSync(cfg.dossierFigma)) { console.error('Aucune capture Figma : shots/figma/ est vide (voir tools/figma/captures.js).'); process.exit(1); }
  const choix = process.argv.slice(2);
  const cibles = fs.readdirSync(cfg.dossierFigma)
    .map((f) => f.match(/^(.+)-(\d+)\.png$/)).filter(Boolean)
    .map(([fichier, nom, largeur]) => ({ fichier, nom, largeur: +largeur }))
    .filter((c) => !choix.length || choix.includes(c.nom));
  fs.mkdirSync(ECARTS, { recursive: true });
  fs.mkdirSync(COTE, { recursive: true });
  const b = await chromium.launch();
  const bilan = [];
  for (const c of cibles) {
    const page = path.join(cfg.dossierApercu, c.nom + '.html');
    if (!fs.existsSync(page)) { bilan.push(`${c.nom} ${c.largeur} : pas de gabarit rendu (drupal/apercu/${c.nom}.html)`); continue; }
    const figma = PNG.sync.read(fs.readFileSync(path.join(cfg.dossierFigma, c.fichier)));
    const p = await b.newPage({ viewport: { width: figma.width, height: c.largeur < 600 ? 844 : 900 }, deviceScaleFactor: 1 });
    await p.goto(cfg.base + 'drupal/apercu/' + c.nom + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts && document.fonts.ready);
    // Images en loading="lazy" : parcourir la page pour les charger avant la capture.
    await p.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); }
      await Promise.race([
        Promise.all([...document.images].map((i) => i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))),
        new Promise((r) => setTimeout(r, 5000)),
      ]);
      scrollTo(0, 0);
    });
    await p.waitForTimeout(250);
    const theme = PNG.sync.read(await p.screenshot({ fullPage: true }));
    await p.close();

    const w = Math.max(figma.width, theme.width), h = Math.max(figma.height, theme.height);
    const A = cadrer(figma, w, h), B = cadrer(theme, w, h);
    const diff = new PNG({ width: w, height: h });
    const n = pixelmatch(A.data, B.data, diff.data, w, h, { threshold: 0.1, includeAA: false });
    fs.writeFileSync(path.join(ECARTS, `${c.nom}-${c.largeur}.png`), PNG.sync.write(diff));

    const gap = 20, o = new PNG({ width: w * 2 + gap, height: h });
    o.data.fill(200);
    PNG.bitblt(A, o, 0, 0, w, h, 0, 0);
    PNG.bitblt(B, o, 0, 0, w, h, w + gap, 0);
    fs.writeFileSync(path.join(COTE, `${c.nom}-${c.largeur}.png`), PNG.sync.write(o));

    const pct = (100 * n / (w * h)).toFixed(2);
    bilan.push(`${c.nom.padEnd(28)} ${String(c.largeur).padStart(5)} px  ${pct.padStart(6)} % de pixels différents  hauteur Figma ${figma.height} / thème ${theme.height} (${theme.height - figma.height >= 0 ? '+' : ''}${theme.height - figma.height})`);
  }
  await b.close();
  console.log(bilan.length ? bilan.join('\n') : 'Aucune capture à comparer.');
  console.log('Écarts : shots/figma-ecarts/  Côte à côte : shots/cote-a-cote/');
})();
