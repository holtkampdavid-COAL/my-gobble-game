// The front page of the games site (davidsbrainrotgames.com): a tiny web server for the hub/ folder.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.HUB_PORT || 8780, HOST = process.env.HOST || '127.0.0.1';
const DIR = path.resolve(process.env.HUB_DIR || path.join(__dirname, '..', 'hub'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
http.createServer((req, res) => {
  let p = decodeURIComponent((req.url || '/').split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(DIR, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!file.startsWith(DIR + path.sep) || /\/\./.test(p)) { res.writeHead(404); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': p.endsWith('.html') ? 'no-cache' : 'public, max-age=3600' });
    res.end(data);
  });
}).listen(PORT, HOST, () => console.log(`[${new Date().toISOString()}] Games hub on http://${HOST}:${PORT}  dir=${DIR}`));
