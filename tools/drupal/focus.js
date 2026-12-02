// Contrôle du focus clavier : parcourt chaque page à la touche Tab et
// vérifie que l'élément actif porte un contour visible (outline d'au moins
// 2 px, ou anneau box-shadow) et que ce contour n'est pas rogné par un
// parent en overflow hidden.
// Usage : node tools/drupal/focus.js [largeur] [page...]
// Attend le serveur de test (node tools/serveur.js).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const cfg = require("../config");
const OUT = cfg.dossierApercu;
const BASE = cfg.base + "drupal/apercu/";
(async () => {
  const largeur = +(process.argv[2] || 1440);
  const pages = process.argv.slice(3).length ? process.argv.slice(3) : fs.readdirSync(OUT).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: largeur, height: 900 } });
  let total = 0;
  for (const n of pages) {
    await p.goto(BASE + n + '.html', { waitUntil: 'networkidle' });
    const vus = new Set(), pb = [];
    for (let i = 0; i < 120; i++) {
      await p.keyboard.press('Tab');
      const r = await p.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const c = getComputedStyle(e);
        const nom = (e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + '.' + [...e.classList].slice(0, 2).join('.') + ' «' + (e.innerText || e.value || e.getAttribute('aria-label') || '').trim().slice(0, 30) + '»');
        const ow = parseFloat(c.outlineWidth) || 0;
        const contour = (c.outlineStyle !== 'none' && ow >= 2) ? ow + +parseFloat(c.outlineOffset || 0) : 0;
        const anneau = c.boxShadow !== 'none' && /\d+px \d*px?/.test(c.boxShadow) ? 3 : 0;
        const visible = contour > 0 || anneau > 0;
        // Rognage : parent en overflow non visible dont la boîte coupe le contour.
        const marge = Math.max(contour, anneau, 2);
        const r = e.getBoundingClientRect();
        let rogne = '';
        for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
          const s = getComputedStyle(a);
          if (s.overflow !== 'visible' || s.overflowX !== 'visible' || s.overflowY !== 'visible') {
            const q = a.getBoundingClientRect();
            if (r.left - marge < q.left - 0.5 || r.right + marge > q.right + 0.5 || r.top - marge < q.top - 0.5 || r.bottom + marge > q.bottom + 0.5) { rogne = a.tagName.toLowerCase() + '.' + [...a.classList].slice(0, 2).join('.'); break; }
          }
        }
        return { nom, visible, rogne, cle: nom + Math.round(r.top) + Math.round(r.left) };
      });
      if (!r) continue;
      if (vus.has(r.cle)) break;
      vus.add(r.cle);
      if (!r.visible) pb.push('sans contour : ' + r.nom);
      else if (r.rogne) pb.push('contour rogné par ' + r.rogne + ' : ' + r.nom);
    }
    if (pb.length) { total += pb.length; console.log(n + ' (' + vus.size + ' éléments)\n  ' + [...new Set(pb)].join('\n  ')); }
  }
  await b.close();
  console.log(total ? total + ' problème(s) de focus' : 'focus visible et non rogné partout (' + pages.length + ' pages)');
})();
