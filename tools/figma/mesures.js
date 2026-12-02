// Comparaison des mesures de texte entre la maquette Figma et l'aperçu.
//
// Entrée : shots/figma/<écran>-<largeur>.json, relevé des textes de la frame
// tiré de get_design_context (serveur MCP Figma), au format :
//   [{ "t": "Texte exact", "fs": 16, "fw": 700, "lh": 24, "c": "#1A1F36",
//      "ff": "Inter", "x": 120, "y": 340 }]
// fs, fw, lh en px ou valeur numérique, c en hexadécimal, x et y facultatifs
// (position dans la frame). Chaque champ absent n'est pas comparé.
//
// Sortie : écarts par texte (taille, graisse, interligne, couleur, police,
// position au-delà de 2 px), textes introuvables, dans
// shots/mesures-<écran>-<largeur>.json et à l'écran.
// Usage : node tools/figma/mesures.js [écran ...]
// Attend le serveur de test (node tools/serveur.js).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const cfg = require('../config');

const hex = (rgb) => {
  const s = String(rgb).trim();
  if (s.startsWith('#')) {
    const h = s.slice(1, 7).toUpperCase();
    return '#' + (h.length === 3 ? h.split('').map((x) => x + x).join('') : h);
  }
  const m = s.match(/\d+(\.\d+)?/g);
  if (!m) return String(rgb).toUpperCase();
  return '#' + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, '0')).join('').toUpperCase();
};
const norm = (s) => String(s).replace(/\s+/g, ' ').trim();

(async () => {
  if (!fs.existsSync(cfg.dossierFigma)) { console.error('shots/figma/ est vide.'); process.exit(1); }
  const choix = process.argv.slice(2);
  const releves = fs.readdirSync(cfg.dossierFigma).map((f) => f.match(/^(.+)-(\d+)\.json$/)).filter(Boolean)
    .filter(([, nom]) => !choix.length || choix.includes(nom));
  if (!releves.length) { console.log('Aucun relevé shots/figma/<écran>-<largeur>.json à comparer.'); return; }
  const b = await chromium.launch();
  let total = 0;
  for (const [fichier, nom, largeur] of releves) {
    const attendus = JSON.parse(fs.readFileSync(path.join(cfg.dossierFigma, fichier), 'utf8'));
    const p = await b.newPage({ viewport: { width: +largeur, height: +largeur < 600 ? 844 : 900 } });
    await p.goto(cfg.base + 'drupal/apercu/' + nom + '.html', { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts && document.fonts.ready);
    const vus = await p.evaluate(() => {
      const out = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = walker.nextNode())) {
        const t = n.textContent.replace(/\s+/g, ' ').trim();
        if (t.length < 2) continue;
        const el = n.parentElement;
        if (el.closest('script,style,svg,template,[hidden],.visually-hidden')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const r = document.createRange(); r.selectNodeContents(n);
        const b = r.getBoundingClientRect();
        if (!b.width) continue;
        out.push({ t, fs: parseFloat(cs.fontSize), fw: +cs.fontWeight, lh: cs.lineHeight === 'normal' ? null : parseFloat(cs.lineHeight), c: cs.color, ff: cs.fontFamily.split(',')[0].replace(/["']/g, '').trim(), x: Math.round(b.left), y: Math.round(b.top + scrollY) });
      }
      return out;
    });
    await p.close();
    const ecarts = [], introuvables = [];
    let j = 0;
    for (const a of attendus) {
      const k = vus.findIndex((v, i) => i >= j && norm(v.t) === norm(a.t));
      const v = k >= 0 ? vus[k] : vus.find((x) => norm(x.t) === norm(a.t));
      if (!v) { introuvables.push(a.t); continue; }
      if (k >= 0) j = k + 1;
      const pb = [];
      if (a.fs != null && Math.abs(a.fs - v.fs) > 0.5) pb.push(`taille ${a.fs}>${v.fs}`);
      if (a.fw != null && +a.fw !== v.fw) pb.push(`graisse ${a.fw}>${v.fw}`);
      if (a.lh != null && v.lh != null && Math.abs(a.lh - v.lh) > 1) pb.push(`interligne ${a.lh}>${v.lh}`);
      if (a.c && hex(a.c) !== hex(v.c)) pb.push(`couleur ${hex(a.c)}>${hex(v.c)}`);
      if (a.ff && a.ff.toLowerCase() !== v.ff.toLowerCase()) pb.push(`police ${a.ff}>${v.ff}`);
      if (a.x != null && Math.abs(a.x - v.x) > 2) pb.push(`x ${a.x}>${v.x}`);
      if (a.y != null && Math.abs(a.y - v.y) > 2) pb.push(`y ${a.y}>${v.y}`);
      if (pb.length) ecarts.push(a.t.slice(0, 50) + ' | ' + pb.join(', '));
    }
    total += ecarts.length + introuvables.length;
    fs.writeFileSync(path.join(cfg.RACINE, 'shots', `mesures-${nom}-${largeur}.json`), JSON.stringify({ ecarts, introuvables }, null, 1));
    console.log(`${nom} ${largeur} px : ${ecarts.length} écart(s), ${introuvables.length} texte(s) introuvable(s)`);
    for (const e of ecarts) console.log('  ' + e);
    for (const t of introuvables) console.log('  introuvable : ' + t.slice(0, 60));
  }
  await b.close();
  process.exitCode = total ? 1 : 0;
})();
