const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadEnv } = require('./lib/env');
const { getSecurityHeaders } = require('./lib/security');

loadEnv();

const PUBLIC_FILES = new Set(['/index.html', '/css/style.css', '/js/app.js']);
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

function createJanRajServer(options = {}) {
  const env = options.env || process.env;
  const isProd = env.NODE_ENV === 'production';

  return http.createServer((req, res) => {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const urlPath = parsedUrl.pathname;

    if (req.method === 'GET' && urlPath === '/api/health') {
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        ...getSecurityHeaders(isProd)
      });
      return res.end(JSON.stringify({ ok: true, mode: 'local' }));
    }

    if (urlPath.startsWith('/api/')) {
      res.writeHead(404, {
        'Content-Type': 'application/json; charset=utf-8',
        ...getSecurityHeaders(isProd)
      });
      return res.end(JSON.stringify({ error: 'API endpoint not found.' }));
    }

    const safePath = urlPath === '/' ? '/index.html' : urlPath;
    if (!PUBLIC_FILES.has(safePath)) {
      res.writeHead(404, { 'Content-Type': 'text/plain', ...getSecurityHeaders(isProd) });
      return res.end('Not found');
    }

    const rootDir = path.resolve(__dirname);
    const filePath = path.resolve(__dirname, '.' + safePath);
    if (!filePath.startsWith(rootDir + path.sep)) {
      res.writeHead(403, getSecurityHeaders(isProd));
      return res.end('Forbidden');
    }

    fs.readFile(filePath, (err, content) => {
      if (err) {
        res.writeHead(404, { 'Content-Type': 'text/plain', ...getSecurityHeaders(isProd) });
        return res.end('Not found');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        ...getSecurityHeaders(isProd)
      });
      res.end(content);
    });
  });
}

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  const server = createJanRajServer();
  server.listen(PORT, () => {
    console.log(`JanRaj server running on http://localhost:${PORT}`);
  });
}

module.exports = { createJanRajServer };
