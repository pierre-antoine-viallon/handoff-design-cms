// Serveur de test : sert la racine du dépôt sur http://127.0.0.1:8765/
// (aperçu du thème dans /drupal/apercu/, captures Figma dans /shots/figma/,
// référence Claude Design éventuelle là où source.reference la place).
// Usage : node tools/serveur.js
const http = require('http'), fs = require('fs'), path = require('path');
const RACINE = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
http.createServer((req, res) => {
  let url = decodeURIComponent(req.url.split('?')[0]);
  if (url.endsWith('/')) url += 'index.html';
  const p = path.join(RACINE, url);
  if (!p.startsWith(RACINE)) { res.writeHead(403); return res.end(); }
  fs.readFile(p, (err, buf) => {
    if (err) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(p).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(buf);
  });
}).listen(8765, '127.0.0.1', () => console.log('Serveur de test : http://127.0.0.1:8765/drupal/apercu/'));
