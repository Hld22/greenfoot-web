// Static file server for local development: node tools/serve.mjs [port]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] || process.env.PORT || 8080);
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.pdf': 'application/pdf', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jar': 'application/java-archive', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

http.createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  let file = path.join(root, path.normalize(decodeURIComponent(url.pathname)));
  if (file !== root && !file.startsWith(root + path.sep)) return response.writeHead(403).end();
  if (fs.statSync(file, { throwIfNoEntry: false })?.isDirectory()) {
    if (!url.pathname.endsWith('/')) return response.writeHead(301, { location: url.pathname + '/' + url.search }).end();
    file = path.join(file, 'index.html');
  }
  fs.readFile(file, (error, data) => {
    if (error) return response.writeHead(404).end('Not found');
    response.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(data);
  });
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/app/ide/`));
