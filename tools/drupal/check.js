// Contrôle de l'aperçu Drupal : erreurs JavaScript, débordement horizontal
// (390 et 1440 px), liens internes cassés, identifiants en double et
// accessibilité (axe-core, règles WCAG A et AA).
// Largeurs : celles de handoff.config.json (390 et 1440 par défaut).
// Usage : node tools/drupal/check.js [url de base, défaut http://127.0.0.1:8765/drupal/apercu/]
// Attend le serveur de test (node tools/serveur.js).
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const cfg = require("../config");
const OUT = cfg.dossierApercu;
const BASE = process.argv[2] || cfg.base + "drupal/apercu/";
let pages = [];
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
(async () => {
  pages = fs.readdirSync(OUT).filter((f) => f.endsWith('.html')).map((f) => f.slice(0, -5));
  const b = await chromium.launch();
  let problemes = 0;
  for (const w of cfg.largeurs) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
    for (const n of pages) {
      const p = await ctx.newPage();
      const erreurs = [];
      p.on('pageerror', (e) => erreurs.push(e.message));
      p.on('console', (m) => { if (m.type() === 'error') erreurs.push(m.text()); });
      p.on('requestfailed', (r) => erreurs.push('échec ' + r.url()));
      p.on('response', (r) => { if (r.status() >= 400) erreurs.push(r.status() + ' ' + r.url()); });
      await p.goto(BASE + n + '.html', { waitUntil: 'networkidle' });
      const r = await p.evaluate(() => {
        const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
        const doubles = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
        const liens = [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')).filter((h) => /^[\w-]+\.html/.test(h));
        return { debord: document.documentElement.scrollWidth - innerWidth, doubles, liens };
      });
      const casses = [...new Set(r.liens.map((h) => h.split('#')[0]).filter((h) => !fs.existsSync(path.join(OUT, h))))];
      await p.addScriptTag({ content: AXE });
      const axe = await p.evaluate(async () => (await axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa'] })).violations.map((v) => v.id + ' (' + v.nodes.length + ') ' + v.nodes[0].target.join(' ')));
      const liste = [
        ...erreurs.map((e) => 'JS ' + e),
        ...(r.debord > 0 ? ['débordement ' + r.debord + ' px'] : []),
        ...r.doubles.map((d) => 'id en double ' + d),
        ...casses.map((c) => 'lien cassé ' + c),
        ...axe.map((a) => 'axe ' + a),
      ];
      if (liste.length) { problemes += liste.length; console.log(w + ' ' + n + '\n  ' + liste.join('\n  ')); }
      await p.close();
    }
    await ctx.close();
  }
  await b.close();
  console.log(problemes ? problemes + ' problème(s)' : 'aucun problème sur ' + pages.length + ' pages, à ' + cfg.largeurs.join(' et ') + ' px');
  process.exitCode = problemes ? 1 : 0;
})();
