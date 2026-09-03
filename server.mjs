import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const port = Number(process.env.PORT || 4173);
// Serve the small set of assets used by this static portfolio without a framework.
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp'
};

function resolveFile(pathname) {
  const parts = pathname.replace(/^\/+/, '').split('/').filter(Boolean);
  if (parts.length === 0) parts.push('index.html');

  // Public assets live outside the project root path used by the HTML document.
  const file = parts[0] === 'assets'
    ? resolve(root, 'public', ...parts)
    : resolve(root, ...parts);

  const rel = relative(root, file);
  // Reject traversal attempts after resolving the requested path to disk.
  if (!rel || rel.startsWith('..') || rel.split(sep).includes('..')) {
    throw new Error('Invalid path');
  }

  return file;
}

// Return files directly and keep missing or unsafe paths out of the server response.
createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    let file = resolveFile(pathname);
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    response.writeHead(200, {
      'Content-Type': mime[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    response.end(body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Not found');
  }
}).listen(port, '127.0.0.1', () => {
  console.log(`codewithmike is running at http://127.0.0.1:${port}`);
});
