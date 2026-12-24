// 手元で見るための小さなサーバー。 node preview.mjs  →  http://localhost:8049
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = +(process.argv[2] || 8049);
const type = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.csv': 'text/csv', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg' };
http.createServer(async (req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
  const file = path.join(root, path.normalize(name));
  const ext = path.extname(file);
  try {
    if (!file.startsWith(root + path.sep) || !type[ext]) throw new Error('対象外');
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': `${type[ext]}${ext === '.jpg' ? '' : '; charset=utf-8'}`, 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
