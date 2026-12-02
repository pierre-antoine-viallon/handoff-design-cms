// Source Claude Design : compare les textes visibles (position, taille,
// graisse, couleur, police, nombre de lignes, écart vertical) entre la
// référence HTML (dossier source.reference de handoff.config.json, une page
// <écran>.html par écran) et l'aperçu du thème Drupal (drupal/apercu).
// Usage : node tools/claude-design/ecarts.js <largeur> [écran...]
// Sans écran : tous les écrans présents dans les deux aperçus.
// Écrit shots/ecarts-<largeur>.json. Attend le serveur de test sur le port 8765.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require("path");
const cfg = require("../config");
const RACINE = cfg.RACINE;
const REF = String(cfg.source.reference || "").replace(/^\/+|\/+$/g, "");
if (!REF) { console.error("source.reference est vide dans handoff.config.json (dossier des pages de référence Claude Design)."); process.exit(1); }
async function mesure(p, url, w) {
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(250);
  return p.evaluate((w) => {
    // Téléphone : on déplie les zones à défilement interne de l'ancien aperçu.
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) { el.style.overflow = 'visible'; el.style.flex = 'none'; el.style.height = 'auto'; el.style.maxHeight = 'none'; }
    }
    for (const el of document.querySelectorAll('body *')) { const h = el.getBoundingClientRect().height; if (h >= 840 && h <= 848 && w < 600) { el.style.height = 'auto'; el.style.minHeight = '844px'; } }
    const out = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.replace(/\s+/g, ' ').trim();
      if (t.length < 2) continue;
      const el = n.parentElement;
      if (el.closest('script,style,svg,template,[hidden],.visually-hidden')) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      const rects = [...r.getClientRects()].filter((x) => x.width > 0);
      if (!rects.length) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity === 0) continue;
      if (el.offsetParent === null && cs.position !== 'fixed') continue;
      const b = rects[0];
      out.push({ t, x: Math.round(b.left), y: Math.round(b.top + scrollY), w: Math.round(r.getBoundingClientRect().width), lignes: rects.length, fs: cs.fontSize, fw: cs.fontWeight, c: cs.color, lh: cs.lineHeight, ff: cs.fontFamily.split(',')[0].replace(/["']/g, '') });
    }
    return out;
  }, w);
}
(async () => {
  const [w, ...choix] = process.argv.slice(2);
  if (!w) { console.log("Usage : node tools/claude-design/ecarts.js <largeur> [écran...]"); process.exit(1); }
  const dans = (d) => fs.existsSync(d) ? fs.readdirSync(d).filter((f) => f.endsWith(".html") && f !== "index.html").map((f) => f.slice(0, -5)) : [];
  const pages = choix.length ? choix : dans(path.join(RACINE, "drupal/apercu")).filter((n) => dans(path.join(RACINE, REF)).includes(n));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +w < 600 ? 844 : 900 } });
  const res = {};
  for (const n of pages) {
    const a = await mesure(p, cfg.base + REF + '/' + n + '.html', +w);
    const d = await mesure(p, cfg.base + 'drupal/apercu/' + n + '.html', +w);
    // Appariement dans l'ordre : chaque texte de l'ancien cherche la prochaine occurrence dans le nouveau.
    const ecarts = [];
    let j = 0, prevA = null, prevD = null, manquants = [];
    for (const x of a) {
      let k = d.findIndex((y, i) => i >= j && y.t === x.t);
      if (k < 0) { manquants.push(x.t); continue; }
      const y = d[k]; j = k + 1;
      const pb = [];
      if (x.fs !== y.fs) pb.push('taille ' + x.fs + '>' + y.fs);
      if (x.fw !== y.fw) pb.push('graisse ' + x.fw + '>' + y.fw);
      if (x.c !== y.c) pb.push('couleur ' + x.c + '>' + y.c);
      if (x.ff !== y.ff) pb.push('police ' + x.ff + '>' + y.ff);
      if (x.lignes !== y.lignes) pb.push('lignes ' + x.lignes + '>' + y.lignes);
      if (Math.abs(x.x - y.x) > 2) pb.push('x ' + x.x + '>' + y.x);
      if (prevA) { const da = x.y - prevA.y, dd = y.y - prevD.y; if (Math.abs(da - dd) > 2) pb.push('écart vertical ' + da + '>' + dd); }
      prevA = x; prevD = y;
      if (pb.length) ecarts.push(x.t.slice(0, 50) + ' | ' + pb.join(', '));
    }
    res[n] = { ecarts, manquants, ajoutes: d.filter((y) => !a.some((x) => x.t === y.t)).map((y) => y.t) };
  }
  fs.mkdirSync(path.join(RACINE, "shots"), { recursive: true });
  fs.writeFileSync(path.join(RACINE, `shots/ecarts-${w}.json`), JSON.stringify(res, null, 1));
  for (const [n, r] of Object.entries(res)) console.log(n.padEnd(28), 'écarts', String(r.ecarts.length).padStart(3), 'manquants', String(r.manquants.length).padStart(3), 'ajoutés', r.ajoutes.length);
  await b.close();
})();
