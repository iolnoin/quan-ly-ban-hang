import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname);
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

function sendError(res, statusCode, message, code) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: message, code }));
}

function resolveSafePath(rawUrl) {
  let pathname;
  try {
    const parsedUrl = new URL(rawUrl, `http://${HOST}:${PORT}`);
    pathname = decodeURIComponent(parsedUrl.pathname);
  } catch {
    return null;
  }

  if (pathname.includes('\0')) {
    return null;
  }

  const normalizedRel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const resolvedPath = path.resolve(ROOT_DIR, normalizedRel);
  const relative = path.relative(ROOT_DIR, resolvedPath);

  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }

  // Block direct exposure of server/package internals or hidden dotfiles
  const firstSegment = relative.split(path.sep)[0];
  if (firstSegment.startsWith('.') || relative === 'server.js') {
    return null;
  }

  return resolvedPath;
}

const server = http.createServer(async (req, res) => {
  try {
    if (!req.method || (req.method !== 'GET' && req.method !== 'HEAD')) {
      sendError(res, 405, 'Phương thức HTTP không được hỗ trợ.', 'METHOD_NOT_ALLOWED');
      return;
    }

    const safePath = resolveSafePath(req.url || '/');
    if (!safePath) {
      sendError(res, 403, 'Đường dẫn truy cập không hợp lệ.', 'FORBIDDEN');
      return;
    }

    let filePath = safePath;
    let stat;
    try {
      stat = await fs.stat(filePath);
    } catch {
      sendError(res, 404, 'Không tìm thấy tài nguyên yêu cầu.', 'NOT_FOUND');
      return;
    }

    if (stat.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      try {
        stat = await fs.stat(filePath);
      } catch {
        sendError(res, 404, 'Không tìm thấy tài nguyên yêu cầu.', 'NOT_FOUND');
        return;
      }
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const content = await fs.readFile(filePath);

    res.writeHead(200, {
      'Content-Type': contentType,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(content);
  } catch {
    sendError(res, 500, 'Lỗi máy chủ nội bộ khi xử lý yêu cầu.', 'INTERNAL_ERROR');
  }
});

export function startServer(port = PORT, host = HOST) {
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      process.stdout.write(`Server đang chạy tại http://${host}:${port}\n`);
      resolve(server);
    });
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}

export default server;
