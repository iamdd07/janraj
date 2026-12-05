const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=()',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains'
};

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304]);

function withSecurityHeaders(response) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(key, value);
  }
  const body = NULL_BODY_STATUSES.has(response.status) ? null : response.body;
  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function logRequest(method, path, status) {
  console.log(JSON.stringify({
    service: 'janraj',
    method,
    path,
    status
  }));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (request.method === 'GET' && pathname === '/api/health') {
      const res = new Response(JSON.stringify({ ok: true, mode: 'cloudflare-worker' }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...SECURITY_HEADERS
        }
      });
      logRequest(request.method, pathname, 200);
      return res;
    }

    if (pathname.startsWith('/api/')) {
      const res = new Response(JSON.stringify({ error: 'API endpoint not found.' }), {
        status: 404,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          ...SECURITY_HEADERS
        }
      });
      logRequest(request.method, pathname, 404);
      return res;
    }

    // Block hidden dotfiles such as /.env
    if (pathname.split('/').some(seg => seg.startsWith('.'))) {
      const res = new Response('Not found', {
        status: 404,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          ...SECURITY_HEADERS
        }
      });
      logRequest(request.method, pathname, 404);
      return res;
    }

    if (!env || !env.ASSETS) {
      const res = new Response('Static assets binding not configured.', {
        status: 500,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          ...SECURITY_HEADERS
        }
      });
      logRequest(request.method, pathname, 500);
      return res;
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const secured = withSecurityHeaders(assetResponse);
    logRequest(request.method, pathname, secured.status);
    return secured;
  }
};
