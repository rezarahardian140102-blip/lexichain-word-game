import { createReadStream, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./game/', import.meta.url)));
const portFlag = process.argv.indexOf('--port');
const port = portFlag >= 0 ? Number.parseInt(process.argv[portFlag + 1] ?? '8080', 10) : 8080;
const mime = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'], ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'], ['.png', 'image/png'], ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'],
]);

createServer((request, response) => {
  let decoded;
  try { decoded = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname); }
  catch { response.writeHead(400).end('Bad path'); return; }
  const relative = normalize(decoded.replace(/^\/+/, ''));
  let file = resolve(join(root, relative));
  if (file !== root && !file.startsWith(`${root}/`)) { response.writeHead(403).end('Forbidden'); return; }
  if (file === root) file = join(root, 'index.html');
  try {
    if (statSync(file).isDirectory()) file = join(file, 'index.html');
    const type = mime.get(extname(file).toLowerCase()) ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
}).listen(port, '127.0.0.1', () => process.stdout.write(`Lexichain is serving at http://localhost:${port}\n`));
