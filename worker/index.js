/**
 * Daily Brief — Cloudflare Worker 2-Way Sync Proxy
 *
 * Keeps your fine-grained GitHub PAT strictly inside Cloudflare Secrets
 * so your phone/laptop only needs a short passphrase.
 *
 * Secrets (set via Cloudflare Dashboard or `wrangler secret put`):
 *   - GITHUB_TOKEN : Fine-grained PAT scoped ONLY to your daily-brief repo (Contents: Read & write)
 *   - APP_PASSCODE : Your chosen passphrase for authenticating from the PWA
 *
 * Vars (in wrangler.toml or Cloudflare Dashboard):
 *   - GITHUB_REPO    : e.g. "myavarih/daily-brief"
 *   - GITHUB_BRANCH  : e.g. "main"
 *   - ALLOWED_ORIGIN : e.g. "https://myavarih.github.io"
 */

const GITHUB_API = 'https://api.github.com';

const ALLOWED_PATHS = new Set([
  'config/profile.json',
  'data/feedback.jsonl',
  'data/agent-inbox.jsonl',
]);

function getCorsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const configured = (env.ALLOWED_ORIGIN || 'https://myavarih.github.io').replace(/\/+$/, '');
  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
  const allowOrigin = origin === configured || isLocal ? origin : configured;

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(body, status, corsHeaders) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const ba = enc.encode(a || '');
  const bb = enc.encode(b || '');
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) {
    diff |= ba[i] ^ bb[i];
  }
  return diff === 0;
}

function toBase64Utf8(str) {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64Utf8(b64) {
  const clean = (b64 || '').replace(/\n/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function ghHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'daily-brief-cf-worker/1.0',
  };
}

function authorize(request, env) {
  const expected = (env.APP_PASSCODE || '').trim();
  if (!expected) return { ok: false, status: 500, error: 'APP_PASSCODE secret is not configured on Worker.' };
  const auth = request.headers.get('Authorization') || '';
  const match = auth.match(/^Bearer\s+(.+)$/i);
  const provided = match ? match[1].trim() : '';
  if (!provided || !timingSafeEqual(provided, expected)) {
    return { ok: false, status: 401, error: 'Invalid passphrase.' };
  }
  return { ok: true };
}

export default {
  async fetch(request, env) {
    const cors = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const authCheck = authorize(request, env);
    if (!authCheck.ok) {
      return jsonResponse({ error: authCheck.error }, authCheck.status, cors);
    }

    const token = (env.GITHUB_TOKEN || '').trim();
    const repo = (env.GITHUB_REPO || 'myavarih/daily-brief').trim();
    const branch = (env.GITHUB_BRANCH || 'main').trim();

    if (!token) {
      return jsonResponse({ error: 'GITHUB_TOKEN secret is not configured on Worker.' }, 500, cors);
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';

    try {
      // GET /health — verify Worker secrets + GitHub branch access
      if (request.method === 'GET' && pathname === '/health') {
        const res = await fetch(`${GITHUB_API}/repos/${repo}/branches/${encodeURIComponent(branch)}`, {
          headers: ghHeaders(token),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          return jsonResponse(
            { error: err.message || `GitHub API error (${res.status})` },
            res.status === 401 || res.status === 403 ? 502 : res.status,
            cors
          );
        }
        const data = await res.json();
        return jsonResponse(
          {
            ok: true,
            repo,
            branch: data.name,
            commitSha: data.commit?.sha?.slice(0, 7) || '',
          },
          200,
          cors
        );
      }

      // GET /file?path=... — read allowed file from GitHub
      if (request.method === 'GET' && pathname === '/file') {
        const filePath = (url.searchParams.get('path') || '').replace(/^\/+/, '');
        if (!ALLOWED_PATHS.has(filePath)) {
          return jsonResponse({ error: `Path "${filePath}" is not allowlisted.` }, 403, cors);
        }

        const res = await fetch(
          `${GITHUB_API}/repos/${repo}/contents/${filePath}?ref=${encodeURIComponent(branch)}`,
          { headers: ghHeaders(token) }
        );
        if (res.status === 404) {
          return jsonResponse({ content: null, sha: null }, 200, cors);
        }
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          return jsonResponse({ error: err.message || `GitHub read error (${res.status})` }, res.status, cors);
        }
        const data = await res.json();
        return jsonResponse(
          {
            content: data.content ? fromBase64Utf8(data.content) : '',
            sha: data.sha || null,
          },
          200,
          cors
        );
      }

      // PUT /file — commit updated content to allowed file on GitHub
      if (request.method === 'PUT' && pathname === '/file') {
        const payload = await request.json().catch(() => null);
        if (!payload || typeof payload.path !== 'string' || typeof payload.content !== 'string') {
          return jsonResponse({ error: 'Invalid JSON body; expected { path, content, message, sha? }.' }, 400, cors);
        }

        const filePath = payload.path.replace(/^\/+/, '');
        if (!ALLOWED_PATHS.has(filePath)) {
          return jsonResponse({ error: `Path "${filePath}" is not allowlisted.` }, 403, cors);
        }

        const body = {
          message: (payload.message || `chore(brief): update ${filePath}`).slice(0, 200),
          content: toBase64Utf8(payload.content),
          branch,
        };
        if (payload.sha) body.sha = payload.sha;

        const res = await fetch(`${GITHUB_API}/repos/${repo}/contents/${filePath}`, {
          method: 'PUT',
          headers: {
            ...ghHeaders(token),
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          return jsonResponse({ error: data.message || `GitHub write error (${res.status})` }, res.status, cors);
        }

        return jsonResponse({ ok: true, commitSha: data.commit?.sha?.slice(0, 7) || '' }, 200, cors);
      }

      return jsonResponse({ error: 'Not found. Use GET /health, GET /file?path=..., or PUT /file.' }, 404, cors);
    } catch (err) {
      return jsonResponse({ error: err.message || 'Unexpected Worker error' }, 500, cors);
    }
  },
};
